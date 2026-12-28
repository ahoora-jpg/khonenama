import {tenantSlugFromHost} from "../tenant-site-address.ts";
import type { TenantSiteView } from "../tenant-site-draft";
import type { TenantPilotInput } from "./tenant-site-publication";

const headers = {
  "Cache-Control":"private, no-store, max-age=0",
  "X-Robots-Tag":"noindex, nofollow",
  "Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; font-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  "X-Content-Type-Options":"nosniff",
  "Referrer-Policy":"no-referrer",
};
function unavailable(status=404){
  return new Response("یافت نشد", {status,headers:{...headers,"Content-Type":"text/plain; charset=utf-8"}});
}
type PilotSettings = { DB?:unknown; TENANT_WEBSITE_PUBLIC_RENDERING?:unknown };
type PilotDependencies = {
  resolve: (db:unknown,input:TenantPilotInput)=>Promise<TenantSiteView|null>;
  render: (view:TenantSiteView,slug:string)=>string;
};
/** Actual route response, isolated from the worker binding for SQLite end-to-end fixtures. */
export async function tenantSitePilotResponse(request:Request,params:{slug:string;locale:string},settings:PilotSettings,deps:PilotDependencies,now=new Date()):Promise<Response>{
  const {slug,locale}=params;
  const url=new URL(request.url);
  if(locale!=="fa"||!(url.hostname==="khonenama.ir"?url.pathname===`/sites/${slug}/fa`:tenantSlugFromHost(url.hostname)===slug&&url.pathname==="/"))return unavailable();
  try{
    const view=await deps.resolve(settings.DB,{
      featureFlag:settings.TENANT_WEBSITE_PUBLIC_RENDERING,protocol:url.protocol,hostname:url.hostname,slug,locale,now,
    });
    if(!view)return unavailable();
    return new Response(deps.render(view,slug),{headers:{...headers,"Content-Type":"text/html; charset=utf-8","Content-Language":view.locale}});
  }catch{return unavailable(503);}
}
