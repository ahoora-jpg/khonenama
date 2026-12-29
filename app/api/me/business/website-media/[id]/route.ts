import { withTenantAction } from "@/lib/server/tenant-site-limits";
import { getWebsiteMediaOwner } from "@/lib/server/tenant-site-media-owner";
import { tenantPrivateImageResponse,tenantPrivateMediaLibrary } from "@/lib/server/tenant-site-media";
export const dynamic="force-dynamic";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  const id=(await params).id;return withTenantAction(request,getWebsiteMediaOwner,"media-read",owner=>tenantPrivateImageResponse(request,id,async()=>owner));
}

export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){const id=(await params).id;return withTenantAction(request,getWebsiteMediaOwner,"media-delete",owner=>tenantPrivateMediaLibrary(request,async()=>owner,id));}
