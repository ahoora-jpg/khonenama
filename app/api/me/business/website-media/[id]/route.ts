import { getWebsiteMediaOwner } from "@/lib/server/tenant-site-media-owner";
import { tenantPrivateImageResponse,tenantPrivateMediaLibrary } from "@/lib/server/tenant-site-media";
export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  return tenantPrivateImageResponse(request,(await params).id,getWebsiteMediaOwner);
}

export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){return tenantPrivateMediaLibrary(request,getWebsiteMediaOwner,(await params).id);}
