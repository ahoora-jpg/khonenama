import { env } from "cloudflare:workers";
import { withTenantAction } from "@/lib/server/tenant-site-limits";
import { getWebsiteMediaOwner } from "@/lib/server/tenant-site-media-owner";
import { ownerLifecycleResponse } from "@/lib/server/tenant-site-lifecycle";
export async function GET(request:Request){return ownerLifecycleResponse(request,(env as any).TENANT_WEBSITE_WORKFLOW,getWebsiteMediaOwner);}
export async function POST(request:Request){const flag=(env as any).TENANT_WEBSITE_WORKFLOW;if(!["fixture","paid"].includes(flag))return ownerLifecycleResponse(request,flag,getWebsiteMediaOwner);return withTenantAction(request,getWebsiteMediaOwner,"lifecycle-write",owner=>ownerLifecycleResponse(request,flag,async()=>owner));}
