import { getWebsiteMediaOwner } from "@/lib/server/tenant-site-media-owner";
import { normalizeTenantGallery } from "@/lib/tenant-site-draft";
import { readImageRequest,saveTenantImage } from "@/lib/server/tenant-site-media";
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request){
  const owned=await getWebsiteMediaOwner(request);
  if(!owned)return reply({ok:false,error:"UNAVAILABLE"},403);
  try{
    const alt=decodeURIComponent(request.headers.get("X-Image-Alt")||"");
    const valid=normalizeTenantGallery([{id:"a".repeat(64),alt}]);
    if(!valid)return reply({ok:false,error:"INVALID_ALT"},400);
    const bytes=await readImageRequest(request);
    if(!bytes)return reply({ok:false,error:"TOO_LARGE"},413);
    const id=await saveTenantImage(owned.db,owned.businessId,bytes,request.headers.get("Content-Type")||"");
    if(!id)return reply({ok:false,error:"INVALID_IMAGE_OR_LIMIT"},400);
    return reply({ok:true,image:{id,alt:valid[0].alt}});
  }catch{return reply({ok:false,error:"UPLOAD_FAILED"},400);}
}
