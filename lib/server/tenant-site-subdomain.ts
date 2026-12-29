import {tenantSlugFromHost} from "../tenant-site-address.ts";
import {normalizeStoredTenantSiteContent,isTenantSiteReady,tenantSiteView} from "../tenant-site-draft.ts";
import {resolveTenantSitePublicationScope,consumeTenantTraffic} from "./tenant-site-publication.ts";
import {tenantSitePilotResponse} from "./tenant-site-pilot-page.ts";
import {tenantPublicImageResponse} from "./tenant-site-public-media.ts";
import {renderTenantSiteHtml} from "./tenant-site-html.ts";
const headers={"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow","X-Content-Type-Options":"nosniff"};
/** Strict isolated host dispatch. Never forward a tenant host to the main app. No DNS config changes. */
export async function routeTenantSubdomain(request:Request,env:any):Promise<Response|null>{
  const url=new URL(request.url);
  if(!url.hostname.endsWith(".khonenama.ir")||["www.khonenama.ir","sms.khonenama.ir","www.sms.khonenama.ir","payment.khonenama.ir","rsend.khonenama.ir","send.khonenama.ir","d42507bf5dd89186132f7fef47c7eb08.khonenama.ir"].includes(url.hostname))return null;
  const unavailable=()=>new Response("یافت نشد",{status:404,headers});
  const slug=tenantSlugFromHost(url.hostname);
  if(!slug||url.protocol!=="https:"||url.port||request.method!=="GET"||!["fixture","paid"].includes(env.TENANT_WEBSITE_WORKFLOW)||env.TENANT_WEBSITE_PUBLIC_RENDERING!=="enabled")return unavailable();
  const resolve=async(db:any,input:any)=>{const scope=await resolveTenantSitePublicationScope(db,{...input,billingRequired:env.TENANT_WEBSITE_WORKFLOW==="paid"},{normalize:normalizeStoredTenantSiteContent,isReady:isTenantSiteReady,view:tenantSiteView});return scope&&await consumeTenantTraffic(db,scope.businessId,input.now)?scope:null;};
  if(url.pathname==="/")return tenantSitePilotResponse(request,{slug,locale:"fa"},env,{resolve:async(db,input)=>(await resolve(db,input))?.view??null,render:(view,selected)=>renderTenantSiteHtml(view,selected,false,false,[],true)});
  if(url.pathname==="/fonts/digi-hamishe.woff2"&&env.ASSETS){
    const scope=await resolve(env.DB,{featureFlag:env.TENANT_WEBSITE_PUBLIC_RENDERING,protocol:url.protocol,hostname:url.hostname,slug,locale:"fa",now:new Date()});if(!scope)return unavailable();
    const resource=await env.ASSETS.fetch(new Request("https://khonenama.ir/fonts/digi-hamishe.woff2"));
    if(!resource.ok||!resource.body)return unavailable();
    return new Response(resource.body,{headers:{"Content-Type":"font/woff2","X-Content-Type-Options":"nosniff","Cache-Control":"public,max-age=86400","Cross-Origin-Resource-Policy":"same-origin"}});
  }
  const id=/^\/media\/([a-f0-9]{64})$/.exec(url.pathname)?.[1];
  if(id)return tenantPublicImageResponse(request,{slug,id},env,resolve);
  return unavailable();
}
