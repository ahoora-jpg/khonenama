import { getWebsiteMediaOwner } from "@/lib/server/tenant-site-media-owner";
import { tenantPrivateUploadResponse,tenantPrivateMediaLibrary } from "@/lib/server/tenant-site-media";
export async function POST(request:Request){return tenantPrivateUploadResponse(request,getWebsiteMediaOwner);}

export async function GET(request:Request){return tenantPrivateMediaLibrary(request,getWebsiteMediaOwner);}
