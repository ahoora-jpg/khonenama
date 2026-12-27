import { env } from "cloudflare:workers";
import { normalizeStoredTenantSiteContent,isTenantSiteReady,tenantSiteView } from "@/lib/tenant-site-draft";
import { resolveTenantSitePublicationScope } from "@/lib/server/tenant-site-publication";
import { tenantPublicImageResponse } from "@/lib/server/tenant-site-public-media";
export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{slug:string;id:string}>}){
  return tenantPublicImageResponse(request,await params,env as any,(db,input)=>resolveTenantSitePublicationScope(db,input,{normalize:normalizeStoredTenantSiteContent,isReady:isTenantSiteReady,view:tenantSiteView}));
}
