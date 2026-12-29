import { env } from "cloudflare:workers";
import { normalizeStoredTenantSiteContent, isTenantSiteReady, tenantSiteView } from "@/lib/tenant-site-draft";
import { resolveTenantSitePublicationScope,consumeTenantTraffic } from "@/lib/server/tenant-site-publication";
import { renderTenantSiteHtml } from "@/lib/server/tenant-site-html";
import { tenantSitePilotResponse } from "@/lib/server/tenant-site-pilot-page";

export const dynamic = "force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{slug:string}>}){
  return tenantSitePilotResponse(request,{...(await params),locale:"fa"},{...(env as any),TENANT_WEBSITE_PUBLIC_RENDERING:["fixture","paid"].includes((env as any).TENANT_WEBSITE_WORKFLOW)?(env as any).TENANT_WEBSITE_PUBLIC_RENDERING:undefined},{
    resolve:async(db,input)=>{const scope=await resolveTenantSitePublicationScope(db,{...input,billingRequired:(env as any).TENANT_WEBSITE_WORKFLOW==="paid"},{normalize:normalizeStoredTenantSiteContent,isReady:isTenantSiteReady,view:tenantSiteView});return scope&&await consumeTenantTraffic(db,scope.businessId,input.now)?scope.view:null;},
    render:renderTenantSiteHtml,
  });
}
