import { getWebsiteMediaOwner } from "@/lib/server/tenant-site-media-owner";
import { tenantPrivateUploadResponse } from "@/lib/server/tenant-site-media";
export async function POST(request:Request){return tenantPrivateUploadResponse(request,getWebsiteMediaOwner);}
