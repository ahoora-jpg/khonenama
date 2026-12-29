import {tenantAddressSlug} from "../tenant-site-address.ts";
import type { TenantSiteContent, TenantSiteDraft } from "../tenant-site-draft";

type ReviewDependencies = {
  normalize: (input:unknown)=>TenantSiteContent|null;
  isReady: (content:TenantSiteContent)=>boolean;
};
// These actor/scope objects must come from trusted server auth and current DB state
// in a future implementation, never directly from an HTTP request body.
export type ReviewScope = {businessId:number;businessStatus:string;requestedMode:string};
export type ReviewActor = {authenticated:boolean;role:"owner"|"manager";businessId:number};
export type OperatorActor = {authenticated:boolean;canReview:boolean};
type ReviewSnapshot = Readonly<{businessId:number;draftUpdatedAt:string;revision:string;snapshotJson:string}>;
export type OwnerApprovedProposal = Readonly<ReviewSnapshot & {ownerApprovedAt:string;status:"pending"}>;
export type ResolvedReviewProposal = Readonly<Omit<OwnerApprovedProposal,"status"> & {status:"approved"|"rejected"|"withdrawn";reviewedAt:string}>;
export type TenantPublicationCandidate = Readonly<ReviewSnapshot & {
  slug:string;ownerApprovedAt:string;operatorApprovedAt:string;expiresAt:string;revokedAt:string|null;
}>;
const isDate=(value:unknown):value is Date=>value instanceof Date && Number.isFinite(value.getTime());
const isTimestamp=(value:unknown):value is string=>typeof value==="string"&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
const eligible=(scope:ReviewScope)=>Number.isSafeInteger(scope.businessId) && scope.businessId>0 &&
  ["draft","published"].includes(scope.businessStatus) && ["website","both"].includes(scope.requestedMode);
const ownerMatches=(actor:ReviewActor,scope:ReviewScope)=>actor.authenticated===true && actor.role==="owner" && actor.businessId===scope.businessId;
const slugValid=(slug:unknown):slug is string=>tenantAddressSlug(slug);
const hash=async(input:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(input))),b=>b.toString(16).padStart(2,"0")).join("");
async function snapshot(scope:ReviewScope,draft:TenantSiteDraft,deps:ReviewDependencies):Promise<ReviewSnapshot|null>{
  if(!eligible(scope)||!isTimestamp(draft.updatedAt))return null;
  const content=deps.normalize(draft.content);
  if(!content||!deps.isReady(content))return null;
  const snapshotJson=JSON.stringify(content);
  const revision=await hash(JSON.stringify({version:1,businessId:scope.businessId,draftUpdatedAt:draft.updatedAt,snapshotJson}));
  return {businessId:scope.businessId,draftUpdatedAt:draft.updatedAt,revision,snapshotJson};
}
/**
 * Dry-run review planning only. These helpers prepare independently approved
 * snapshot candidates; they never persist, activate a website, grant a role,
 * create a slug/domain, charge or call any external service. The pilot-only lifecycle uses these planners behind a separate disabled flag.
 */
export async function prepareTenantSiteReview(actor:ReviewActor,scope:ReviewScope,draft:TenantSiteDraft,deps:ReviewDependencies):Promise<ReviewSnapshot|null>{
  return ownerMatches(actor,scope)?snapshot(scope,draft,deps):null;
}
export async function confirmTenantSiteOwner(actor:ReviewActor,scope:ReviewScope,draft:TenantSiteDraft,confirmation:{confirmed:boolean;revision:string},now:Date,deps:ReviewDependencies):Promise<OwnerApprovedProposal|null>{
  if(confirmation.confirmed!==true || !isDate(now))return null;
  const prepared=await prepareTenantSiteReview(actor,scope,draft,deps);
  if(!prepared||prepared.revision!==confirmation.revision||Date.parse(prepared.draftUpdatedAt)>now.getTime())return null;
  return {...prepared,ownerApprovedAt:now.toISOString(),status:"pending"};
}
export async function reviewTenantSiteProposal(actor:OperatorActor,scope:ReviewScope,proposal:OwnerApprovedProposal|ResolvedReviewProposal,decision:{revision:string;kind:"approve"|"reject";slug?:string;expires?:Date},now:Date,deps:ReviewDependencies):Promise<{kind:"rejected";proposal:ResolvedReviewProposal}|{kind:"candidate";proposal:ResolvedReviewProposal;candidate:TenantPublicationCandidate}|null>{
  if(actor.authenticated!==true||actor.canReview!==true||!eligible(scope)||!isDate(now)||
    proposal.status!=="pending"||proposal.businessId!==scope.businessId||proposal.revision!==decision.revision||
    !isTimestamp(proposal.ownerApprovedAt)||Date.parse(proposal.ownerApprovedAt)>now.getTime()||
    !isTimestamp(proposal.draftUpdatedAt)||Date.parse(proposal.draftUpdatedAt)>Date.parse(proposal.ownerApprovedAt))return null;
  let prepared:ReviewSnapshot|null;
  try {
    prepared=await snapshot(scope,{content:JSON.parse(proposal.snapshotJson),updatedAt:proposal.draftUpdatedAt},deps);
  } catch{return null;}
  if(!prepared||prepared.revision!==proposal.revision||prepared.snapshotJson!==proposal.snapshotJson)return null;
  if(decision.kind==="reject")return {kind:"rejected",proposal:{...proposal,status:"rejected",reviewedAt:now.toISOString()}};
  if(decision.kind!=="approve"||!slugValid(decision.slug)||(JSON.parse(prepared.snapshotJson).addressSlug!==undefined&&JSON.parse(prepared.snapshotJson).addressSlug!==decision.slug)||!isDate(decision.expires)||decision.expires.getTime()<=now.getTime())return null;
  return {kind:"candidate",proposal:{...proposal,status:"approved",reviewedAt:now.toISOString()},candidate:{...prepared,slug:decision.slug,ownerApprovedAt:proposal.ownerApprovedAt,operatorApprovedAt:now.toISOString(),expiresAt:decision.expires.toISOString(),revokedAt:null}};
}
export function withdrawTenantSiteProposal(actor:ReviewActor,scope:ReviewScope,proposal:OwnerApprovedProposal|ResolvedReviewProposal,now:Date):ResolvedReviewProposal|null{
  if(!ownerMatches(actor,scope)||proposal.businessId!==scope.businessId||proposal.status!=="pending"||!isDate(now)||!isTimestamp(proposal.ownerApprovedAt)||now.getTime()<Date.parse(proposal.ownerApprovedAt))return null;
  return {...proposal,status:"withdrawn",reviewedAt:now.toISOString()};
}
export function revokeTenantSiteCandidate(actor:ReviewActor|OperatorActor,scope:ReviewScope,candidate:TenantPublicationCandidate,now:Date):TenantPublicationCandidate|null{
  const permitted="businessId" in actor ? ownerMatches(actor,scope) : actor.authenticated===true&&actor.canReview===true;
  if(!permitted||candidate.businessId!==scope.businessId||!isDate(now)||!isTimestamp(candidate.operatorApprovedAt)||now.getTime()<Date.parse(candidate.operatorApprovedAt))return null;
  return {...candidate,revokedAt:candidate.revokedAt||now.toISOString()};
}
