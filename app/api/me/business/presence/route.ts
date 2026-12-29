import { getOwnedBusiness } from "@/lib/server/business-media";
import { isTenantPresence } from "@/lib/tenant-presence";
import { readTenantPresence, saveTenantPresence } from "@/lib/server/tenant-presence";
const headers = { "Cache-Control": "private, no-store" };
function reply(body: unknown, status = 200) { return Response.json(body, { status, headers }); }

export async function GET(request: Request) {
  const owned = await getOwnedBusiness(request);
  if (!owned) return reply({ ok: false, error: "UNAUTHENTICATED" }, 401);
  return reply({ ok: true, selection: await readTenantPresence(owned.db, Number(owned.business.id)) });
}
export async function PUT(request: Request) {
  const owned = await getOwnedBusiness(request);
  if (!owned) return reply({ ok: false, error: "UNAUTHENTICATED" }, 401);
  const member=await owned.db.prepare("SELECT 1 AS allowed FROM business_members WHERE user_id=? AND business_id=? AND role='owner' AND status='active' LIMIT 1").bind(owned.session.user_id,owned.business.id).first();
  if(!member?.allowed)return reply({ok:false,error:"OWNER_REQUIRED"},403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({ ok: false, error: "INVALID_REQUEST" }, 400);
  const reader = request.body?.getReader();
  if (!reader) return reply({ ok: false, error: "INVALID_REQUEST" }, 400);
  let length = 0;
  let input = "";
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 512) { await reader.cancel(); return reply({ ok: false, error: "TOO_LARGE" }, 413); }
      input += decoder.decode(value, { stream: true });
    }
    input += decoder.decode();
    const body = JSON.parse(input);
    if (!body || typeof body !== "object" || Object.keys(body).length !== 1 || !isTenantPresence(body.mode)) return reply({ ok: false, error: "INVALID_REQUEST" }, 400);
    // The booth/tenant ID can only come from the authenticated membership.
    const selection = await saveTenantPresence(owned.db, Number(owned.business.id), body.mode);
    return reply({ ok: true, selection });
  } catch (error) {
    if (error instanceof SyntaxError) return reply({ ok: false, error: "INVALID_REQUEST" }, 400);
    return reply({ ok: false, error: "SAVE_FAILED" }, 500);
  }
}
