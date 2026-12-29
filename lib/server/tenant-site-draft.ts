import type { TenantSiteContent, TenantSiteDraft } from "../tenant-site-draft";
const noTable = (error: unknown) => /no such table.*tenant_website_drafts/i.test(String(error));
const validId = (id: number) => Number.isSafeInteger(id) && id > 0;
export async function readTenantSiteDraft(db: any, businessId: number, fallback: TenantSiteContent, normalize: (input:unknown)=>TenantSiteContent|null): Promise<TenantSiteDraft> {
  if (!validId(businessId)) throw Error("INVALID_BUSINESS");
  try {
    const row = await db.prepare("SELECT content_json, updated_at FROM tenant_website_drafts WHERE business_id=?").bind(businessId).first();
    if (!row) return { content: fallback, updatedAt: null };
    const content=normalize(JSON.parse(row.content_json));
    if (!content) throw Error("INVALID_STORED_DRAFT");
    return { content, updatedAt: row.updated_at };
  } catch (error) {
    if (noTable(error)) return { content: fallback, updatedAt: null };
    throw error;
  }
}
export async function saveTenantSiteDraft(db: any, businessId: number, content: TenantSiteContent): Promise<TenantSiteDraft> {
  if (!validId(businessId)) throw Error("INVALID_BUSINESS");
  await db.prepare("CREATE TABLE IF NOT EXISTS tenant_website_drafts (business_id INTEGER PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE, content_json TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  const updatedAt=new Date().toISOString();
  await db.prepare("INSERT INTO tenant_website_drafts(business_id,content_json,updated_at) VALUES(?,?,?) ON CONFLICT(business_id) DO UPDATE SET content_json=excluded.content_json,updated_at=excluded.updated_at").bind(businessId,JSON.stringify(content),updatedAt).run();
  return { content, updatedAt };
}

/** Browser saves use an optimistic revision. Never silently overwrite another tab. */
export async function saveTenantSiteDraftVersion(db:any,businessId:number,content:TenantSiteContent,expected:string|null):Promise<TenantSiteDraft|null>{
  if(!validId(businessId))throw Error("INVALID_BUSINESS");
  const updatedAt=new Date(Math.max(Date.now(),expected?Date.parse(expected)+1:0)).toISOString();
  const raw=JSON.stringify(content);
  const mediaGuard="NOT EXISTS(SELECT 1 FROM json_each(?,'$.gallery') j WHERE NOT EXISTS(SELECT 1 FROM tenant_website_media m WHERE m.business_id=? AND m.id=json_extract(j.value,'$.id')))";
  const statement=content.gallery.length?(expected===null
    ? db.prepare("INSERT OR IGNORE INTO tenant_website_drafts(business_id,content_json,updated_at) SELECT ?,?,? WHERE "+mediaGuard).bind(businessId,raw,updatedAt,raw,businessId)
    : db.prepare("UPDATE tenant_website_drafts SET content_json=?,updated_at=? WHERE business_id=? AND updated_at=? AND "+mediaGuard).bind(raw,updatedAt,businessId,expected,raw,businessId)):(expected===null
    ? db.prepare("INSERT OR IGNORE INTO tenant_website_drafts(business_id,content_json,updated_at) VALUES(?,?,?)").bind(businessId,raw,updatedAt)
    : db.prepare("UPDATE tenant_website_drafts SET content_json=?,updated_at=? WHERE business_id=? AND updated_at=?").bind(raw,updatedAt,businessId,expected));
  const result=await statement.run();
  return Number(result?.meta?.changes??result?.changes)===1?{content,updatedAt}:null;
}
