import {activeWebsitePaidUntil} from "./tenant-site-billing.ts";
import {tenantAddressSlug,tenantSlugFromHost} from "../tenant-site-address.ts";
import { ownsTenantGallery } from "./tenant-site-media.ts";
import type { TenantSiteContent, TenantSiteLocale, TenantSiteView } from "../tenant-site-draft";
const noTable=(error:unknown)=>/no such table.*(tenant_website_publications|business_presence_requests|tenant_website_traffic)/i.test(String(error));
type PublicationDependencies = {
  normalize: (input:unknown)=>TenantSiteContent|null;
  isReady: (content:TenantSiteContent)=>boolean;
  view: (content:TenantSiteContent,locale:TenantSiteLocale)=>TenantSiteView|null;
};
export type TenantPilotInput = {
  featureFlag:unknown; protocol:string; hostname:string;
  slug:unknown; locale:unknown; now:Date; billingRequired?:boolean;
};
/**
 * Read-only pilot path. Tenant-owned edits, booth visibility, subscription prices
 * and requests cannot grant publication. It needs a deployment-side flag and a
 * separately approved, unexpired content snapshot. No provisioning code exists.
 */
export async function resolveTenantSitePublicationScope(db:any,input:TenantPilotInput,deps:PublicationDependencies):Promise<{businessId:number;view:TenantSiteView}|null>{
  const {featureFlag,protocol,hostname,slug,locale,now}=input;
  if(featureFlag!=="enabled" || protocol!=="https:" || (hostname!=="khonenama.ir"&&tenantSlugFromHost(hostname)!==slug) || !db ||
    !tenantAddressSlug(slug) ||
    locale!=="fa" || !Number.isFinite(now.getTime()))return null;
  let row:any;
  const instant=now.toISOString();
  try {
    row=await db.prepare(
      "SELECT p.business_id,p.snapshot_json FROM tenant_website_publications p "+
      "JOIN businesses b ON b.id=p.business_id "+
      "JOIN business_presence_requests r ON r.business_id=p.business_id "+
      "WHERE p.slug=? AND b.status IN ('draft','published') "+
      "AND r.requested_mode IN ('website','both') AND p.revoked_at IS NULL AND p.entitlement_status='pilot_active' AND julianday(p.starts_at)<=julianday(?) "+
      "AND julianday(p.owner_approved_at)<=julianday(?) "+
      "AND julianday(p.operator_approved_at)<=julianday(?) "+
      "AND julianday(p.expires_at)>julianday(?) LIMIT 1"
    ).bind(slug,instant,instant,instant,instant).first();
  } catch(error) {
    if(noTable(error))return null;
    throw error;
  }
  if(typeof row?.snapshot_json!=="string")return null;
  try {
    const content=deps.normalize(JSON.parse(row.snapshot_json));
    const businessId=Number(row.business_id);
    if(input.billingRequired===true&&!await activeWebsitePaidUntil(db,businessId,instant))return null;
    if(!content||(hostname!=="khonenama.ir"&&content.addressSlug!==slug)||!deps.isReady(content)||!await ownsTenantGallery(db,businessId,content.gallery))return null;
    const view=deps.view(content,locale);
    return view?{businessId,view}:null;
  } catch {return null;}
}

export async function resolveTenantSitePublication(db:any,input:TenantPilotInput,deps:PublicationDependencies):Promise<TenantSiteView|null>{return (await resolveTenantSitePublicationScope(db,input,deps))?.view??null;}

/** Atomic fixed-window counter, shared quota then per-tenant. Never stores IP or creates rows for unknown slugs. */
export async function consumeTenantTraffic(db:any,businessId:number,now:Date):Promise<boolean>{
  if(!Number.isSafeInteger(businessId)||businessId<=0||!Number.isFinite(now.getTime()))return false;
  const minute=Math.floor(now.getTime()/60000);
  for(const [scope,limit] of [[0,600],[businessId,60]]){
    const result=await db.prepare("INSERT INTO tenant_website_traffic(scope,minute,requests) VALUES(?,?,1) ON CONFLICT(scope) DO UPDATE SET minute=excluded.minute,requests=CASE WHEN tenant_website_traffic.minute=excluded.minute THEN tenant_website_traffic.requests+1 ELSE 1 END WHERE tenant_website_traffic.minute<excluded.minute OR (tenant_website_traffic.minute=excluded.minute AND tenant_website_traffic.requests<?)").bind(scope,minute,limit).run();
    if(Number(result?.meta?.changes??result?.changes)!==1)return false;
  }
  return true;
}
