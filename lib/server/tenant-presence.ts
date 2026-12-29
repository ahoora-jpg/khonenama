import type { TenantPresence, TenantPresenceSelection } from "../tenant-presence";
const noTable = (error: unknown) => /no such table.*business_presence_requests/i.test(String(error));
const validId = (id: number) => Number.isSafeInteger(id) && id > 0;
export async function readTenantPresence(db: any, businessId: number): Promise<TenantPresenceSelection> {
  if (!validId(businessId)) throw Error("INVALID_BUSINESS");
  try {
    const row = await db.prepare("SELECT requested_mode, updated_at FROM business_presence_requests WHERE business_id = ?").bind(businessId).first();
    if (row && ["booth", "website", "both"].includes(row.requested_mode)) return { mode: row.requested_mode, updatedAt: row.updated_at };
    return { mode: "booth", updatedAt: null };
  } catch (error) {
    if (noTable(error)) return { mode: "booth", updatedAt: null };
    throw error;
  }
}
export async function saveTenantPresence(db: any, businessId: number, mode: TenantPresence): Promise<TenantPresenceSelection> {
  if (!validId(businessId) || !["booth", "website", "both"].includes(mode)) throw Error("INVALID_REQUEST");
  await db.prepare("CREATE TABLE IF NOT EXISTS business_presence_requests (business_id INTEGER PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE, requested_mode TEXT NOT NULL CHECK(requested_mode IN ('booth','website','both')), updated_at TEXT NOT NULL)").run();
  const updatedAt = new Date().toISOString();
  await db.prepare("INSERT INTO business_presence_requests (business_id, requested_mode, updated_at) VALUES (?, ?, ?) ON CONFLICT(business_id) DO UPDATE SET requested_mode=excluded.requested_mode, updated_at=excluded.updated_at").bind(businessId, mode, updatedAt).run();
  return { mode, updatedAt };
}
export async function listTenantWebsiteRequests(db: any) {
  try {
    const result = await db.prepare("SELECT r.business_id, r.requested_mode, r.updated_at, b.name AS business_name, b.slug AS business_slug, b.city FROM business_presence_requests r JOIN businesses b ON b.id=r.business_id WHERE r.requested_mode IN ('website','both') AND b.status != 'suspended' ORDER BY r.updated_at DESC, r.business_id DESC LIMIT 100").all();
    return result.results || [];
  } catch (error) {
    if (noTable(error)) return [];
    throw error;
  }
}
