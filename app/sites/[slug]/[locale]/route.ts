import { env } from "cloudflare:workers";
import { normalizeTenantSiteContent, isTenantSiteReady, tenantSiteView } from "@/lib/tenant-site-draft";
import { resolveTenantSitePublication } from "@/lib/server/tenant-site-publication";
import { renderTenantSiteHtml } from "@/lib/server/tenant-site-html";

export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control":"private, no-store, max-age=0",
  "X-Robots-Tag":"noindex, nofollow",
  "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  "X-Content-Type-Options":"nosniff",
  "Referrer-Policy":"no-referrer",
};
function unavailable(status=404){
  return new Response("Not found", {status,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
}
export async function GET(request:Request,{params}:{params:Promise<{slug:string;locale:string}>}){
  const settings=env as any;
  const {slug,locale}=await params;
  const url=new URL(request.url);
  try{
    const view=await resolveTenantSitePublication(settings.DB,{
      featureFlag:settings.TENANT_WEBSITE_PUBLIC_RENDERING,protocol:url.protocol,hostname:url.hostname,slug,locale,now:new Date(),
    },{normalize:normalizeTenantSiteContent,isReady:isTenantSiteReady,view:tenantSiteView});
    if(!view)return unavailable();
    return new Response(renderTenantSiteHtml(view,slug),{headers:{...headers,"Content-Type":"text/html; charset=utf-8","Content-Language":view.locale}});
  }catch{return unavailable(503);}
}
