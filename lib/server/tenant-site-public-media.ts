import {tenantSlugFromHost} from "../tenant-site-address.ts";
import type { TenantSiteView } from "../tenant-site-draft";
import type { TenantPilotInput } from "./tenant-site-publication";
import { readTenantImage, tenantImageResponse } from "./tenant-site-media.ts";
type Settings={DB?:unknown;TENANT_WEBSITE_PUBLIC_RENDERING?:unknown};
type ScopeResolver=(db:unknown,input:TenantPilotInput)=>Promise<{businessId:number;view:TenantSiteView}|null>;
export async function tenantPublicImageResponse(request:Request,params:{slug:string;id:string},settings:Settings,resolve:ScopeResolver,now=new Date()):Promise<Response>{
  const {slug,id}=params,url=new URL(request.url);
  if(!/^[a-f0-9]{64}$/.test(id)||!(url.hostname==="khonenama.ir"?url.pathname===`/sites/${slug}/fa/media/${id}`:tenantSlugFromHost(url.hostname)===slug&&url.pathname===`/media/${id}`))return tenantImageResponse(null);
  try{
    const scope=await resolve(settings.DB,{featureFlag:settings.TENANT_WEBSITE_PUBLIC_RENDERING,protocol:url.protocol,hostname:url.hostname,slug,locale:"fa",now});
    if(!scope||!scope.view.gallery.some(image=>image.id===id))return tenantImageResponse(null);
    return tenantImageResponse(await readTenantImage(settings.DB,scope.businessId,id));
  }catch{return tenantImageResponse(null);}
}
