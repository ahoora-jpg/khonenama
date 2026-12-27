import { ownsTenantGallery } from "./tenant-site-media.ts";
import type { TenantSiteContent, TenantSiteLocale, TenantSiteView } from "../tenant-site-draft";
const noTable=(error:unknown)=>/no such table.*(tenant_website_publications|business_presence_requests)/i.test(String(error));
type PublicationDependencies = {
  normalize: (input:unknown)=>TenantSiteContent|null;
  isReady: (content:TenantSiteContent)=>boolean;
  view: (content:TenantSiteContent,locale:TenantSiteLocale)=>TenantSiteView|null;
};
export type TenantPilotInput = {
  featureFlag:unknown; protocol:string; hostname:string;
  slug:unknown; locale:unknown; now:Date;
};
/**
 * Read-only pilot path. Tenant-owned edits, booth visibility, subscription prices
 * and requests cannot grant publication. It needs a deployment-side flag and a
 * separately approved, unexpired content snapshot. No provisioning code exists.
 */
export async function resolveTenantSitePublicationScope(db:any,input:TenantPilotInput,deps:PublicationDependencies):Promise<{businessId:number;view:TenantSiteView}|null>{
  const {featureFlag,protocol,hostname,slug,locale,now}=input;
  if(featureFlag!=="enabled" || protocol!=="https:" || hostname!=="khonenama.ir" || !db ||
    typeof slug!=="string" || !/^[a-z0-9][a-z0-9-]{0,78}[a-z0-9]$/.test(slug) ||
    locale!=="fa" || !Number.isFinite(now.getTime()))return null;
  let row:any;
  const instant=now.toISOString();
  try {
    row=await db.prepare(
      "SELECT p.business_id,p.snapshot_json FROM tenant_website_publications p "+
      "JOIN businesses b ON b.id=p.business_id "+
      "JOIN business_presence_requests r ON r.business_id=p.business_id "+
      "WHERE p.slug=? AND b.status IN ('draft','published') "+
      "AND r.requested_mode IN ('website','both') AND p.revoked_at IS NULL "+
      "AND julianday(p.owner_approved_at)<=julianday(?) "+
      "AND julianday(p.operator_approved_at)<=julianday(?) "+
      "AND julianday(p.expires_at)>julianday(?) LIMIT 1"
    ).bind(slug,instant,instant,instant).first();
  } catch(error) {
    if(noTable(error))return null;
    throw error;
  }
  if(typeof row?.snapshot_json!=="string")return null;
  try {
    const content=deps.normalize(JSON.parse(row.snapshot_json));
    const businessId=Number(row.business_id);
    if(!content||!deps.isReady(content)||!await ownsTenantGallery(db,businessId,content.gallery))return null;
    const view=deps.view(content,locale);
    return view?{businessId,view}:null;
  } catch {return null;}
}

export async function resolveTenantSitePublication(db:any,input:TenantPilotInput,deps:PublicationDependencies):Promise<TenantSiteView|null>{return (await resolveTenantSitePublicationScope(db,input,deps))?.view??null;}
