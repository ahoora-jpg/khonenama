import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { readTenantPresence, saveTenantPresence, listTenantWebsiteRequests } from "../lib/server/tenant-presence.ts";
import { isTenantPresence, tenantPresenceOptions } from "../lib/tenant-presence.ts";

function fixture() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON; CREATE TABLE businesses (id INTEGER PRIMARY KEY, name TEXT, slug TEXT, city TEXT, status TEXT); INSERT INTO businesses VALUES (1,'A','a','Karaj','published'),(2,'B','b','Tehran','draft'),(3,'C','c','Shiraz','suspended');");
  const db = { prepare(sql) {
    return { bind(...args) { return { first: async () => sqlite.prepare(sql).get(...args), all: async () => ({results:sqlite.prepare(sql).all(...args)}), run: async () => sqlite.prepare(sql).run(...args) }; }, run: async () => sqlite.prepare(sql).run(), all: async () => ({results:sqlite.prepare(sql).all()}) };
  }};
  return {db,sqlite};
}
test("Three choices only; default is booth without writing a record", async () => {
  const {db,sqlite}=fixture();
  assert.deepEqual(tenantPresenceOptions.map(x=>x.code),["booth","website","both"]);
  for (const val of [null, 1, [], {}, "premium", "all", "WEBSITE"]) assert.equal(isTenantPresence(val),false);
  assert.deepEqual(await readTenantPresence(db,1),{mode:"booth",updatedAt:null});
  assert.deepEqual(await listTenantWebsiteRequests(db),[]);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM sqlite_master WHERE name='business_presence_requests'").get().n,0);
});
test("Separate tenants, no change to publication, website only can be requested while draft", async () => {
  const {db,sqlite}=fixture();
  await saveTenantPresence(db,1,"both");
  await saveTenantPresence(db,2,"website");
  assert.equal((await readTenantPresence(db,1)).mode,"both");
  assert.equal((await readTenantPresence(db,2)).mode,"website");
  assert.deepEqual(sqlite.prepare("SELECT status FROM businesses ORDER BY id").all().map(row=>row.status),["published","draft","suspended"]);
  await saveTenantPresence(db,1,"booth");
  assert.equal((await readTenantPresence(db,2)).mode,"website");
  assert.equal((await listTenantWebsiteRequests(db)).length,1);
  assert.equal((await listTenantWebsiteRequests(db))[0].business_id,2);
});
test("Invalid IDs and forged plans refused; suspended request not listed", async () => {
  const {db}=fixture();
  await assert.rejects(saveTenantPresence(db,0,"website"),/INVALID_REQUEST/);
  await assert.rejects(saveTenantPresence(db,1,"premium"),/INVALID_REQUEST/);
  await assert.rejects(saveTenantPresence(db,99,"website"),/FOREIGN KEY/i);
  await saveTenantPresence(db,3,"website");
  assert.deepEqual(await listTenantWebsiteRequests(db),[]);
});
test("Additive migration matches runtime table and cascade is tenant-scoped", async () => {
  const {db,sqlite}=fixture();
  sqlite.exec(readFileSync(new URL("../db/migrations/0027_tenant_presence_requests.sql",import.meta.url),"utf8"));
  await saveTenantPresence(db,1,"website");
  await saveTenantPresence(db,2,"both");
  sqlite.exec("DELETE FROM businesses WHERE id=1");
  assert.equal((await readTenantPresence(db,1)).mode,"booth");
  assert.equal((await readTenantPresence(db,2)).mode,"both");
});
test("Routes derive owner identity at server and keep admin response private", () => {
  const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
  const owner=read("../app/api/me/business/presence/route.ts");
  const admin=read("../app/api/admin/tenant-presence/route.ts");
  assert.match(owner,/getOwnedBusiness\(request\)/);
  assert.match(owner,/saveTenantPresence\(owned\.db, Number\(owned\.business\.id\), body\.mode\)/);
  assert.match(owner,/Object\.keys\(body\)\.length !== 1/);
  assert.match(owner,/length > 512/);
  assert.match(admin,/if \(!\(await isAdminRequest\(request\)\)\)/);
  assert.match(admin,/private, no-store/);
  const panel=read("../components/BusinessPresenceRequest.tsx");
  assert.match(panel,/بدون تعهد خرید/);
  assert.match(panel,/سایت هنوز فعال نشده است/);
});

test("New applicants can request a website without auto-publishing a booth", () => {
  const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
  const registration=read("../app/api/businesses/register/route.ts");
  const wizard=read("../components/BusinessOnboardingWizard.tsx");
  assert.match(registration,/const presenceMode = body\?\.presenceMode === undefined \? "booth" : body\.presenceMode/);
  assert.match(registration,/presenceMode !== "website" && categories\.length && selectedServices\.length \? "published" : "draft"/);
  assert.match(registration,/saveTenantPresence\(db, createdBusinessId, presenceMode\)/);
  assert.match(wizard,/saved\?\.presenceMode === "website"/);
  assert.match(wizard,/هیچ غرفه‌ای در فهرست عمومی منتشر نشده است/);
});

test("Registration and dashboard share two simple choices with explicit optional booth", () => {
  const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
  const picker=read("../components/TenantPresencePicker.tsx");
  assert.match(picker,/tenantPresenceOptions\.slice\(0, 2\)/);
  assert.match(picker,/checked=\{mode === "both"\}/);
  assert.match(picker,/event\.target\.checked \? "both" : "website"/);
  assert.match(picker,/بدون تعهد خرید/);
  assert.match(read("../components/BusinessOnboardingWizard.tsx"),/presenceMode: "booth"/);
  assert.match(read("../components/BusinessOnboardingWizard.tsx"),/<TenantPresencePicker/);
  assert.match(read("../components/BusinessPresenceRequest.tsx"),/<TenantPresencePicker/);
});

test("Subscription explanation is contextual and distinguishes planned capabilities from checkout",()=>{
 const picker=readFileSync(new URL("../components/TenantPresencePicker.tsx",import.meta.url),"utf8");
 assert.match(picker,/wantsWebsite && <div>/);
 assert.match(picker,/سایت خودت را داشته باش/);
 assert.match(picker,/به‌جای پرداخت هزینه طراحی سایت از صفر، اشتراک می‌پردازی/);
 assert.match(picker,/لازم نیست برای هر تغییر به طراح سایت پول بدهی/);
 assert.match(picker,/با سایت اشتراکی، سایت اینترنتی خودت را داری/);
 assert.doesNotMatch(picker,/ویترین/);
 assert.match(picker,/کارهای فنی و نگهداری با ماست/);
 assert.match(picker,/واتساپ، اینستاگرام و کارت ویزیت/);
 assert.match(picker,/این امکانات قرار است در سرویس ارائه شوند/);
});
