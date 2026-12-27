import { env } from "cloudflare:workers";
import { isAdminRequest } from "@/lib/server/admin-session";
import { listTenantWebsiteRequests } from "@/lib/server/tenant-presence";
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!(await isAdminRequest(request))) return Response.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401, headers });
  return Response.json({ ok: true, requests: await listTenantWebsiteRequests((env as any).DB) }, { headers });
}
