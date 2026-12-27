import { getWebsiteMediaOwner } from "@/lib/server/tenant-site-media-owner";
import { readTenantImage,tenantImageResponse } from "@/lib/server/tenant-site-media";
export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  try{
    const owned=await getWebsiteMediaOwner(request);
    return tenantImageResponse(owned?await readTenantImage(owned.db,owned.businessId,(await params).id):null);
  }catch{return tenantImageResponse(null);}
}
