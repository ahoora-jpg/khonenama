import { env } from "cloudflare:workers";
import { normalizeStoredTenantSiteContent, isTenantSiteReady, tenantSiteView } from "@/lib/tenant-site-draft";
import { resolveTenantSitePublication } from "@/lib/server/tenant-site-publication";
import { renderTenantSiteHtml } from "@/lib/server/tenant-site-html";
import { tenantSitePilotResponse } from "@/lib/server/tenant-site-pilot-page";

export const dynamic = "force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{slug:string;locale:string}>}){
  return tenantSitePilotResponse(request,await params,env as any,{
    resolve:(db,input)=>resolveTenantSitePublication(db,input,{normalize:normalizeStoredTenantSiteContent,isReady:isTenantSiteReady,view:tenantSiteView}),
    render:renderTenantSiteHtml,
  });
}
