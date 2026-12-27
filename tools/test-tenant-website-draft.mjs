import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { defaultSiteContent, normalizeTenantSiteContent, tenantSiteThemes } from "../lib/tenant-site-draft.ts";
import { readTenantSiteDraft, saveTenantSiteDraft } from "../lib/server/tenant-site-draft.ts";
function fixture() {
  const sqlite=new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON; CREATE TABLE businesses(id INTEGER PRIMARY KEY,name TEXT,status TEXT); INSERT INTO businesses VALUES(1,'A','draft'),(2,'B','published');");
  const db={prepare(sql){return {bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args),run:async()=>sqlite.prepare(sql).run(...args)};},run:async()=>sqlite.prepare(sql).run()};}};
  return {db,sqlite};
}
test("Three fixed palettes, only site-specific fields accepted and phone normalized",()=>{
  assert.equal(tenantSiteThemes.length,3);
  const a=normalizeTenantSiteContent({...defaultSiteContent("نام برند"),services:["نصب","نصب","فروش"],contactPhone:"۰۹۱۲-۱۲۳۴۵۶۷"});
  assert.deepEqual(a.services,["نصب","فروش"]);
  assert.equal(a.contactPhone,"09121234567");
  for(const field of [{businessId:2},{status:"published"},{active:true},{theme:"url(javascript:1)"},{contactPhone:"javascript:1"},{services:Array(13).fill("a")},{name:"x"},{description:"a".repeat(1501)}]){
    assert.equal(normalizeTenantSiteContent({...defaultSiteContent("نمونه"),...field}),null);
  }
});
test("Separate draft storage; no booth or payment publication changes",async()=>{
  const {db,sqlite}=fixture();
  const a=defaultSiteContent("غرفه الف"),b=defaultSiteContent("غرفه ب");
  assert.deepEqual(await readTenantSiteDraft(db,1,a),{content:a,updatedAt:null});
  assert.equal(sqlite.prepare("SELECT count(*) n FROM sqlite_master WHERE name='tenant_website_drafts'").get().n,0);
  await saveTenantSiteDraft(db,1,{...a,headline:"الف",contactPhone:"09121234567"});
  assert.deepEqual(await readTenantSiteDraft(db,2,b),{content:b,updatedAt:null});
  await saveTenantSiteDraft(db,2,{...b,headline:"ب",theme:"dark"});
  assert.equal((await readTenantSiteDraft(db,1,a)).content.headline,"الف");
  assert.equal((await readTenantSiteDraft(db,2,b)).content.headline,"ب");
  assert.deepEqual(sqlite.prepare("SELECT name,status FROM businesses ORDER BY id").all().map(row=>[row.name,row.status]),[["A","draft"],["B","published"]]);
});
test("Migration and deleting one tenant do not affect the other",async()=>{
  const {db,sqlite}=fixture();
  sqlite.exec(readFileSync(new URL("../db/migrations/0028_tenant_website_drafts.sql",import.meta.url),"utf8"));
  await saveTenantSiteDraft(db,1,defaultSiteContent("الف"));await saveTenantSiteDraft(db,2,defaultSiteContent("ب"));
  sqlite.exec("DELETE FROM businesses WHERE id=1");
  assert.equal((await readTenantSiteDraft(db,1,defaultSiteContent("الف"))).updatedAt,null);
  assert.ok((await readTenantSiteDraft(db,2,defaultSiteContent("ب"))).updatedAt);
});
test("Private APIs scope ownership and require explicit website request, no public or payment action",()=>{
  const route=readFileSync(new URL("../app/api/me/business/website-draft/route.ts",import.meta.url),"utf8");
  assert.match(route,/getOwnedBusiness\(request\)/);
  assert.equal((route.match(/mode === "booth"/g)||[]).length,2);
  assert.match(route,/businessId=Number\(owned\.business\.id\)/);
  assert.match(route,/saveTenantSiteDraft\(owned\.db,businessId,content\)/);
  assert.match(route,/private, no-store/);
  assert.match(route,/length>16000/);
  const editor=readFileSync(new URL("../components/TenantSiteDraftEditor.tsx",import.meta.url),"utf8");
  assert.match(editor,/سایت هنوز منتشر نشده است/);
  assert.doesNotMatch(editor,/\/api\/billing|\/api\/businesses\/.*\/quote/);
});
