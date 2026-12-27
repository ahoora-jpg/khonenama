import { env } from "cloudflare:workers";
import { isAdminRequest } from "@/lib/server/admin-session";
import { operatorLifecycleResponse } from "@/lib/server/tenant-site-lifecycle";
async function handle(request:Request){const settings=env as any;return operatorLifecycleResponse(request,settings.TENANT_WEBSITE_WORKFLOW,settings.DB,await isAdminRequest(request));}
export const GET=handle;
export const POST=handle;
