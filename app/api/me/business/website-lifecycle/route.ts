import { env } from "cloudflare:workers";
import { getWebsiteMediaOwner } from "@/lib/server/tenant-site-media-owner";
import { ownerLifecycleResponse } from "@/lib/server/tenant-site-lifecycle";
export async function GET(request:Request){return ownerLifecycleResponse(request,(env as any).TENANT_WEBSITE_WORKFLOW,getWebsiteMediaOwner);}
export async function POST(request:Request){return ownerLifecycleResponse(request,(env as any).TENANT_WEBSITE_WORKFLOW,getWebsiteMediaOwner);}
