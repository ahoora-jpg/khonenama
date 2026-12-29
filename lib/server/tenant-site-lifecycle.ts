import {releaseStaleTenantReservation} from "./tenant-site-reservation.ts";
import {activeWebsitePaidUntil} from "./tenant-site-billing.ts";
import {tenantAddressSlug} from "../tenant-site-address.ts";
import { defaultSiteContent, normalizeStoredTenantSiteContent,isTenantSiteReady } from "../tenant-site-draft.ts";
import { readTenantSiteDraft } from "./tenant-site-draft.ts";
import { readTenantPresence } from "./tenant-presence.ts";
import { ownsTenantGallery } from "./tenant-site-media.ts";
import { prepareTenantSiteReview,confirmTenantSiteOwner,reviewTenantSiteProposal, type OwnerApprovedProposal } from "./tenant-site-review.ts";
const deps={normalize:normalizeStoredTenantSiteContent,isReady:isTenantSiteReady};
type Owner={db:any;businessId:number};
const changed=(r:any)=>Number(r?.meta?.changes??r?.changes)===1;
const flags=(flag:unknown)=>flag==="fixture"||flag==="paid";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
async function context(db:any,id:number){
  const row=await db.prepare("SELECT id,name,status,slug FROM businesses WHERE id=?").bind(id).first();
  const presence=await readTenantPresence(db,id);
  if(!row||!["draft","published"].includes(row.status)||presence.mode==="booth")return null;
  return {row,scope:{businessId:id,businessStatus:row.status,requestedMode:presence.mode}};
}
async function current(db:any,id:number,now:Date){
  const row=await db.prepare("SELECT revision,status,owner_approved_at,reviewed_at FROM tenant_website_reviews WHERE business_id=?").bind(id).first();
  return row?.status==="pending"&&Date.parse(row.owner_approved_at)<=now.getTime()-7*86400000?{...row,status:"expired"}:row;
}
async function entitlement(db:any,id:number,now:Date,flag:unknown){
  const row=await db.prepare("SELECT slug,starts_at,expires_at,entitlement_status,revoked_at FROM tenant_website_publications WHERE business_id=?").bind(id).first();
  if(!row)return null;
  const paid=flag==="paid"?await activeWebsitePaidUntil(db,id,now.toISOString()):null;
  const paidHistory=flag==="paid"?await db.prepare("SELECT paid_until FROM tenant_website_entitlements WHERE business_id=?").bind(id).first():null;
  return {...row,renewable:Boolean(paidHistory&&!row.revoked_at&&row.entitlement_status==="pilot_active"),status:row.revoked_at||row.entitlement_status==="revoked"?"revoked":Date.parse(row.expires_at)<=now.getTime()?"expired":Date.parse(row.starts_at)>now.getTime()?"scheduled":flag==="paid"?(paid?"paid_active":"awaiting_payment"):"pilot_active"};
}
async function readBody(request:Request){
  if(!request.headers.get("content-type")?.startsWith("application/json"))return null;
  const reader=request.body?.getReader();if(!reader)return null;
  let total=0;const decoder=new TextDecoder();let raw="";
  for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>2048){await reader.cancel();return null;}raw+=decoder.decode(value,{stream:true});}
  raw+=decoder.decode();try{return JSON.parse(raw);}catch{return null;}
}
/** Actual private owner path; no client tenant id, no activation flag in production. */
export async function ownerLifecycleResponse(request:Request,flag:unknown,resolveOwner:(request:Request)=>Promise<Owner|null>,now=new Date()):Promise<Response>{
  if(!flags(flag))return reply({ok:false,error:"PILOT_DISABLED"},404);
  try{
    const owner=await resolveOwner(request);if(!owner)return reply({ok:false,error:"OWNER_REQUIRED"},403);
    const {db,businessId:id}=owner,ctx=await context(db,id);if(!ctx)return reply({ok:false,error:"UNAVAILABLE"},403);
    const actor={authenticated:true,role:"owner" as const,businessId:id};
    const draft=await readTenantSiteDraft(db,id,defaultSiteContent(ctx.row.name),deps.normalize);
    const selected=draft.content.addressSlug;
    const ready=tenantAddressSlug(selected)?await prepareTenantSiteReview(actor,ctx.scope,draft,deps):null;
    if(request.method==="GET")return reply({ok:true,revision:ready?.revision??null,review:await current(db,id,now),entitlement:await entitlement(db,id,now,flag)});
    const body=await readBody(request);if(!body||typeof body.action!=="string")return reply({ok:false,error:"INVALID_REQUEST"},400);
    if(body.action==="submit"){
      if(Object.keys(body).sort().join(",")!=="action,confirmed,revision"||!await ownsTenantGallery(db,id,draft.content.gallery))return reply({ok:false,error:"INVALID_CONTENT"},400);
      if(!tenantAddressSlug(selected))return reply({ok:false,error:"ADDRESS_REQUIRED"},400);
      const proposal=await confirmTenantSiteOwner(actor,ctx.scope,draft,body,now,deps);
      if(!proposal)return reply({ok:false,error:"STALE_REVISION"},409);
      await releaseStaleTenantReservation(db,id,selected,flag,now);
      const result=await db.prepare("INSERT INTO tenant_website_reviews(business_id,revision,snapshot_json,draft_updated_at,owner_approved_at,status,slug) SELECT ?,?,?,?,?, 'pending',? WHERE EXISTS(SELECT 1 FROM tenant_website_drafts WHERE business_id=? AND updated_at=?) AND NOT EXISTS(SELECT 1 FROM tenant_website_reviews WHERE slug=? AND business_id!=? AND status='pending') AND NOT EXISTS(SELECT 1 FROM tenant_website_publications WHERE (slug=? AND business_id!=?) OR (business_id=? AND slug!=?)) ON CONFLICT(business_id) DO UPDATE SET revision=excluded.revision,snapshot_json=excluded.snapshot_json,draft_updated_at=excluded.draft_updated_at,owner_approved_at=excluded.owner_approved_at,status='pending',reviewed_at=NULL,starts_at=NULL,expires_at=NULL,slug=excluded.slug WHERE tenant_website_reviews.status!='pending'").bind(id,proposal.revision,proposal.snapshotJson,proposal.draftUpdatedAt,proposal.ownerApprovedAt,selected,id,proposal.draftUpdatedAt,selected,id,selected,id,id,selected).run();
      if(!changed(result))return reply({ok:false,error:"ADDRESS_UNAVAILABLE_OR_STALE"},409);
    }else if(body.action==="publish"){
      if(Object.keys(body).sort().join(",")!=="action,confirmed,revision"||!await ownsTenantGallery(db,id,draft.content.gallery)||!tenantAddressSlug(selected))return reply({ok:false,error:"INVALID_CONTENT"},400);
      const proposal=await confirmTenantSiteOwner(actor,ctx.scope,draft,body,now,deps);
      if(!proposal)return reply({ok:false,error:"STALE_REVISION"},409);
      if(flag==="paid"&&!await activeWebsitePaidUntil(db,id,now.toISOString()))return reply({ok:false,error:"PAYMENT_REQUIRED"},409);
      // The active, originally operator-approved website can be edited by its owner.
      // No new entitlement is created, and an update never renews/extends the expiry.
      const instant=now.toISOString();
      const raw=await db.prepare("SELECT content_json FROM tenant_website_drafts WHERE business_id=? AND updated_at=?").bind(id,proposal.draftUpdatedAt).first();
      if(typeof raw?.content_json!=="string"||JSON.stringify(normalizeStoredTenantSiteContent(JSON.parse(raw.content_json)))!==proposal.snapshotJson)return reply({ok:false,error:"STALE_REVISION"},409);
      const result=await db.prepare("UPDATE tenant_website_publications SET snapshot_json=?,owner_approved_at=? WHERE business_id=? AND slug=? AND entitlement_status='pilot_active' AND revoked_at IS NULL AND julianday(starts_at)<=julianday(?) AND julianday(expires_at)>julianday(?) AND EXISTS(SELECT 1 FROM tenant_website_drafts WHERE business_id=? AND updated_at=? AND content_json=?) AND NOT EXISTS(SELECT 1 FROM tenant_website_reviews WHERE business_id=? AND status='pending') AND EXISTS(SELECT 1 FROM businesses b JOIN business_presence_requests r ON r.business_id=b.id WHERE b.id=? AND b.status IN ('draft','published') AND r.requested_mode IN ('website','both'))").bind(proposal.snapshotJson,instant,id,selected,instant,instant,id,proposal.draftUpdatedAt,raw.content_json,id,id).run();
      if(!changed(result))return reply({ok:false,error:"ENTITLEMENT_OR_REVISION_UNAVAILABLE"},409);
    }else if(body.action==="withdraw"&&Object.keys(body).sort().join(",")==="action,revision"){
      if(!changed(await db.prepare("UPDATE tenant_website_reviews SET status='withdrawn',reviewed_at=? WHERE business_id=? AND revision=? AND status='pending'").bind(now.toISOString(),id,body.revision).run()))return reply({ok:false,error:"STALE"},409);
    }else if(body.action==="revoke"&&Object.keys(body).join(",")==="action"){
      if(!changed(await db.prepare("UPDATE tenant_website_publications SET revoked_at=?,entitlement_status='revoked' WHERE business_id=? AND revoked_at IS NULL").bind(now.toISOString(),id).run()))return reply({ok:false,error:"UNAVAILABLE"},409);
    }else return reply({ok:false,error:"INVALID_REQUEST"},400);
    return reply({ok:true,revision:ready?.revision??null,review:await current(db,id,now),entitlement:await entitlement(db,id,now,flag)});
  }catch{return reply({ok:false,error:"PILOT_UNAVAILABLE"},503);}
}
export async function operatorLifecycleResponse(request:Request,flag:unknown,db:any,authorized:boolean,now=new Date()):Promise<Response>{
  if(!flags(flag))return reply({ok:false,error:"PILOT_DISABLED"},404);
  if(!authorized)return reply({ok:false,error:"UNAUTHORIZED"},403);
  try{
    if(request.method==="GET"){
      const rows=await db.prepare("SELECT r.business_id,r.revision,r.status,r.snapshot_json,b.name FROM tenant_website_reviews r JOIN businesses b ON b.id=r.business_id WHERE r.status='pending' AND julianday(r.owner_approved_at)>julianday(?,'-7 days') ORDER BY r.owner_approved_at LIMIT 50").bind(now.toISOString()).all();
      return reply({ok:true,requests:rows.results||[],workflow:flag});
    }
    const body=await readBody(request),id=body?.businessId;
    if(!Number.isSafeInteger(id)||id<1||!["approve","reject"].includes(body?.action)||Object.keys(body).sort().join(",")!=="action,businessId,revision")return reply({ok:false,error:"INVALID_REQUEST"},400);
    const ctx=await context(db,id);if(!ctx)return reply({ok:false,error:"UNAVAILABLE"},409);
    const r=await db.prepare("SELECT * FROM tenant_website_reviews WHERE business_id=? AND status='pending' AND julianday(owner_approved_at)>julianday(?,'-7 days')").bind(id,now.toISOString()).first();
    if(!r)return reply({ok:false,error:"STALE"},409);
    const proposal:OwnerApprovedProposal={businessId:id,revision:r.revision,snapshotJson:r.snapshot_json,draftUpdatedAt:r.draft_updated_at,ownerApprovedAt:r.owner_approved_at,status:"pending"};
    const slug=r.slug;
    if(body.action==="approve"&&(!tenantAddressSlug(slug)||JSON.parse(r.snapshot_json).addressSlug!==slug))return reply({ok:false,error:"INVALID_ADDRESS"},409);
    const paidUntil=flag==="paid"?await activeWebsitePaidUntil(db,id,now.toISOString()):null;
    const expires=paidUntil?new Date(paidUntil):new Date(now.getTime()+7*86400000);
    const decision=await reviewTenantSiteProposal({authenticated:true,canReview:true},ctx.scope,proposal,{kind:body.action,revision:body.revision,slug,expires},now,deps);
    if(!decision)return reply({ok:false,error:"STALE"},409);
    if(decision.kind==="candidate"&&!await ownsTenantGallery(db,id,JSON.parse(decision.candidate.snapshotJson).gallery))return reply({ok:false,error:"INVALID_GALLERY"},409);
    const result=await db.prepare("UPDATE tenant_website_reviews SET status=?,reviewed_at=?,starts_at=?,expires_at=?,slug=? WHERE business_id=? AND revision=? AND status='pending' AND julianday(owner_approved_at)>julianday(?,'-7 days') AND EXISTS(SELECT 1 FROM businesses b JOIN business_presence_requests p ON p.business_id=b.id WHERE b.id=? AND b.status IN ('draft','published') AND p.requested_mode IN ('website','both'))").bind(decision.proposal.status,now.toISOString(),decision.kind==="candidate"?now.toISOString():null,decision.kind==="candidate"?expires.toISOString():null,decision.kind==="candidate"?slug:null,id,body.revision,now.toISOString(),id).run();
    return changed(result)?reply({ok:true}):reply({ok:false,error:"STALE"},409);
  }catch{return reply({ok:false,error:"PILOT_UNAVAILABLE"},503);}
}
