import { getWebsiteMediaOwner } from "@/lib/server/tenant-site-media-owner";
import { tenantPrivateImageResponse } from "@/lib/server/tenant-site-media";
export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  return tenantPrivateImageResponse(request,(await params).id,getWebsiteMediaOwner);
}
