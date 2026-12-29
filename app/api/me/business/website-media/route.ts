import { withTenantAction } from "@/lib/server/tenant-site-limits";
import { getWebsiteMediaOwner } from "@/lib/server/tenant-site-media-owner";
import { tenantPrivateUploadResponse,tenantPrivateMediaLibrary } from "@/lib/server/tenant-site-media";
export async function POST(request:Request){return withTenantAction(request,getWebsiteMediaOwner,"media-upload",owner=>tenantPrivateUploadResponse(request,async()=>owner));}

export async function GET(request:Request){return tenantPrivateMediaLibrary(request,getWebsiteMediaOwner);}
