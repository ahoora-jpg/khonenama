import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { defaultSiteContent, emptyLocaleContent, normalizeTenantSiteContent, tenantSiteThemes, isTenantSiteReady, tenantSiteView } from "../lib/tenant-site-draft.ts";
import { readTenantSiteDraft, saveTenantSiteDraft } from "../lib/server/tenant-site-draft.ts";
import { saveTenantPresence } from "../lib/server/tenant-presence.ts";
import { resolveTenantSitePublication } from "../lib/server/tenant-site-publication.ts";
import { renderTenantSiteHtml } from "../lib/server/tenant-site-html.ts";
function fixture() {
  const sqlite=new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON; CREATE TABLE businesses(id INTEGER PRIMARY KEY,name TEXT,status TEXT); INSERT INTO businesses VALUES(1,'A','draft'),(2,'B','published'),(3,'C','suspended'),(4,'D','pending');");
  const db={prepare(sql){return {bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args),all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>sqlite.prepare(sql).run(...args)};},run:async()=>sqlite.prepare(sql).run()};}};
  return {db,sqlite};
}
const read=(db,id,fallback)=>readTenantSiteDraft(db,id,fallback,normalizeTenantSiteContent);
const localized=(name,headline,description,services=[])=>({name,headline,description,services});
const fa=(name="کسب‌وکار الف")=>localized(name,"خدمات فارسی","معرفی فارسی",["نصب"]);
const en=(name="Business A")=>localized(name,"English services","English introduction",["Installation"]);
const content=(name="Business A")=>({defaultLocale:"fa",locales:{fa:fa(name+" FA"),en:en(name+" EN")},theme:"warm",contactPhone:"09121234567"});
const migration=(sqlite,name)=>sqlite.exec(readFileSync(new URL("../db/migrations/"+name,import.meta.url),"utf8"));
test("Three fixed palettes and exact bilingual content; no false fallback or control fields",()=>{
  assert.equal(tenantSiteThemes.length,3);
  const a=normalizeTenantSiteContent({...content(),contactPhone:"۰۹۱۲-۱۲۳۴۵۶۷",locales:{fa:localized("نام برند","","",["نصب","نصب","فروش"]),en:en()}});
  assert.deepEqual(a.locales.fa.services,["نصب","فروش"]);
  assert.deepEqual(a.locales.en.services,["Installation"]);
  assert.equal(a.contactPhone,"09121234567");
  for(const field of [{businessId:2},{status:"published"},{active:true},{owner_approved_at:"2026-01-01"},{theme:"url(javascript:1)"},{contactPhone:"javascript:1"},{defaultLocale:"de"},{locales:{fa:fa(),en:null,de:en()}},{locales:{fa:null,en:en()}},{locales:{fa:fa(),en:{...en(),services:Array(13).fill("a")}}},{locales:{fa:fa(),en:{...en(),name:"x"}}},{locales:{fa:fa(),en:{...en(),description:"a".repeat(1501)}}}]){
    assert.equal(normalizeTenantSiteContent({...content(),...field}),null);
  }
  assert.equal(normalizeTenantSiteContent({...content(),defaultLocale:"en",locales:{fa:null,en:en()}}).defaultLocale,"en");
  assert.equal(tenantSiteView({...content(),locales:{fa:fa(),en:null}},"en"),null);
  assert.equal(isTenantSiteReady(defaultSiteContent("نام برند")),false);
  assert.equal(isTenantSiteReady(content()),true);
  assert.equal(tenantSiteView(content(),"fa").dir,"rtl");
  assert.equal(tenantSiteView(content(),"en").dir,"ltr");
});
test("Legacy exact Persian shape reads as Persian only; no fabricated English copy",async()=>{
  const {db,sqlite}=fixture();
  const old={name:"غرفه الف",headline:"متن قدیمی",description:"معرفی",services:["نصب"],theme:"studio",contactPhone:""};
  migration(sqlite,"0028_tenant_website_drafts.sql");
  sqlite.prepare("INSERT INTO tenant_website_drafts VALUES(?,?,?)").run(1,JSON.stringify(old),"2026-12-01T10:00:00Z");
  const normalized=normalizeTenantSiteContent(old);
  assert.deepEqual(normalized,{defaultLocale:"fa",locales:{fa:{name:old.name,headline:old.headline,description:old.description,services:old.services},en:null},theme:"studio",contactPhone:""});
  assert.deepEqual((await read(db,1,defaultSiteContent("الف"))).content,normalized);
  assert.equal(sqlite.prepare("SELECT content_json FROM tenant_website_drafts WHERE business_id=1").get().content_json,JSON.stringify(old));
  sqlite.prepare("UPDATE tenant_website_drafts SET content_json='{}' WHERE business_id=1").run();
  await assert.rejects(read(db,1,defaultSiteContent("الف")),/INVALID_STORED_DRAFT/);
});
test("Separate bilingual draft records, no booth or payment publication changes",async()=>{
  const {db,sqlite}=fixture();
  const a=defaultSiteContent("غرفه الف"),b=defaultSiteContent("غرفه ب");
  assert.deepEqual(await read(db,1,a),{content:a,updatedAt:null});
  assert.equal(sqlite.prepare("SELECT count(*) n FROM sqlite_master WHERE name='tenant_website_drafts'").get().n,0);
  await saveTenantSiteDraft(db,1,content("Tenant A"));
  assert.deepEqual(await read(db,2,b),{content:b,updatedAt:null});
  await saveTenantSiteDraft(db,2,{...content("Tenant B"),defaultLocale:"en",theme:"dark"});
  assert.equal((await read(db,1,a)).content.locales.en.name,"Tenant A EN");
  assert.equal((await read(db,2,b)).content.locales.en.name,"Tenant B EN");
  assert.deepEqual(sqlite.prepare("SELECT name,status FROM businesses WHERE id IN (1,2) ORDER BY id").all().map(row=>[row.name,row.status]),[["A","draft"],["B","published"]]);
});
test("Draft migration and deletion scope one tenant only",async()=>{
  const {db,sqlite}=fixture();
  migration(sqlite,"0028_tenant_website_drafts.sql");
  await saveTenantSiteDraft(db,1,defaultSiteContent("الف"));await saveTenantSiteDraft(db,2,defaultSiteContent("دوم"));
  sqlite.exec("DELETE FROM businesses WHERE id=1");
  assert.equal((await read(db,1,defaultSiteContent("الف"))).updatedAt,null);
  assert.ok((await read(db,2,defaultSiteContent("دوم"))).updatedAt);
});
const deps={normalize:normalizeTenantSiteContent,isReady:isTenantSiteReady,view:tenantSiteView};
const input={featureFlag:"enabled",protocol:"https:",hostname:"khonenama.ir",slug:"tenant-a",locale:"en",now:new Date("2026-12-27T09:00:00Z")};
const resolve=(db,changes={})=>resolveTenantSitePublication(db,{...input,...changes},deps);
function grant(sqlite,id,slug,snapshot,owner="2026-12-01T00:00:00Z",operator="2026-12-02T00:00:00Z",expires="2027-01-01T00:00:00Z",revoked=null){
  sqlite.prepare("INSERT INTO tenant_website_publications VALUES(?,?,?,?,?,?,?)").run(id,slug,JSON.stringify(snapshot),owner,operator,expires,revoked);
}
test("Pilot is disabled even if a draft or entitlement exists; empty migration provisions nothing",async()=>{
  const {db,sqlite}=fixture();
  const noQuery={prepare(){throw Error("MUST_NOT_QUERY");}};
  for(const change of [{featureFlag:undefined},{featureFlag:"true"},{protocol:"http:"},{hostname:"other.example"},{slug:"tenant-a' OR 1=1"},{locale:"de"}]){
    assert.equal(await resolve(noQuery,change),null);
  }
  await saveTenantPresence(db,1,"website");await saveTenantSiteDraft(db,1,content());
  assert.equal(await resolve(db),null);
  migration(sqlite,"0029_tenant_website_publications.sql");
  assert.equal(sqlite.prepare("SELECT count(*) n FROM tenant_website_publications").get().n,0);
  assert.equal(await resolve(db),null);
  grant(sqlite,1,"tenant-a",content());
  assert.equal(await resolve(db,{featureFlag:undefined}),null);
});
test("Approved snapshot contains only its own business and language; later draft edits cannot leak",async()=>{
  const {db,sqlite}=fixture();
  migration(sqlite,"0029_tenant_website_publications.sql");
  await saveTenantPresence(db,1,"website");await saveTenantPresence(db,2,"both");
  grant(sqlite,1,"tenant-a",content("Approved A"));grant(sqlite,2,"tenant-b",content("Approved B"));
  await saveTenantSiteDraft(db,1,content("Private revised A"));await saveTenantSiteDraft(db,2,content("Private revised B"));
  const a=await resolve(db),b=await resolve(db,{slug:"tenant-b",locale:"fa"});
  assert.equal(a.localized.name,"Approved A EN");assert.equal(b.localized.name,"Approved B FA");
  assert.equal(a.dir,"ltr");assert.equal(b.dir,"rtl");
  const htmlA=renderTenantSiteHtml(a,"tenant-a"),htmlB=renderTenantSiteHtml(b,"tenant-b");
  assert.match(htmlA,/<html lang="en" dir="ltr">/);assert.match(htmlB,/<html lang="fa" dir="rtl">/);
  assert.match(htmlA,/Approved A EN/);assert.doesNotMatch(htmlA,/Approved B|Private revised|خدمات فارسی/);
  assert.match(htmlB,/Approved B FA/);assert.doesNotMatch(htmlB,/Approved A|Private revised|English services/);
  assert.match(htmlA,/href="\/sites\/tenant-a\/fa"/);assert.match(htmlB,/href="\/sites\/tenant-b\/en"/);
  assert.match(htmlA,/meta name="robots" content="noindex,nofollow"/);
});
test("Expiry, explicit opt-in, approval time, revocation, business suspension and unsupported locale fail closed",async()=>{
  const {db,sqlite}=fixture();migration(sqlite,"0029_tenant_website_publications.sql");
  await saveTenantPresence(db,1,"website");await saveTenantPresence(db,2,"both");await saveTenantPresence(db,3,"website");await saveTenantPresence(db,4,"website");
  grant(sqlite,1,"tenant-a",{...content(),locales:{fa:fa(),en:null}});
  grant(sqlite,2,"tenant-b",content(),"2026-12-01T00:00:00Z","2026-12-02T00:00:00Z","2026-12-26T00:00:00Z");
  grant(sqlite,3,"tenant-c",content());grant(sqlite,4,"tenant-d",content());
  assert.equal(await resolve(db),null);
  assert.ok(await resolve(db,{locale:"fa"}));
  assert.equal(await resolve(db,{slug:"tenant-b"}),null);
  assert.equal(await resolve(db,{slug:"tenant-c"}),null);
  assert.equal(await resolve(db,{slug:"tenant-d"}),null);
  await saveTenantPresence(db,1,"booth");assert.equal(await resolve(db,{locale:"fa"}),null);
  await saveTenantPresence(db,1,"website");
  sqlite.prepare("UPDATE tenant_website_publications SET revoked_at=? WHERE business_id=1").run("2026-12-04T00:00:00Z");
  assert.equal(await resolve(db,{locale:"fa"}),null);
  sqlite.prepare("UPDATE tenant_website_publications SET revoked_at=NULL,operator_approved_at=? WHERE business_id=1").run("2026-12-28T00:00:00Z");
  assert.equal(await resolve(db,{locale:"fa"}),null);
  sqlite.prepare("UPDATE tenant_website_publications SET operator_approved_at=?,snapshot_json=? WHERE business_id=1").run("2026-12-02T00:00:00Z",JSON.stringify(defaultSiteContent("نام برند")));
  assert.equal(await resolve(db,{locale:"fa"}),null);
  sqlite.prepare("UPDATE tenant_website_publications SET snapshot_json='not-json' WHERE business_id=1").run();
  assert.equal(await resolve(db,{locale:"fa"}),null);
});
test("Standalone document escapes tenant-authored HTML and has no tracking, forms or unsafe URLs",()=>{
  const base=content();
  const payload="<script>alert(1)</script><img src=x onerror=alert(1)> & \"quote\"";
  const c=normalizeTenantSiteContent({...base,locales:{fa:fa(),en:localized(payload,payload,payload,[payload])}});
  const html=renderTenantSiteHtml(tenantSiteView(c,"en"),"tenant-a");
  assert.doesNotMatch(html,/<script|<img |<form|<iframe|javascript:|googletagmanager|google-analytics/);
  assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html,/&quot;quote&quot;/);assert.match(html,/href="tel:09121234567"/);
  assert.match(html,/meta name="viewport"/);
});
test("Private APIs scope ownership; pilot path is fail-closed and not in sitemap or deployment configuration",()=>{
  const readFile=path=>readFileSync(new URL(path,import.meta.url),"utf8");
  const route=readFile("../app/api/me/business/website-draft/route.ts");
  assert.match(route,/getOwnedBusiness\(request\)/);
  assert.equal((route.match(/mode === "booth"/g)||[]).length,2);
  assert.match(route,/businessId=Number\(owned\.business\.id\)/);
  assert.match(route,/saveTenantSiteDraft\(owned\.db,businessId,content\)/);
  assert.match(route,/private, no-store/);
  assert.match(route,/length>32768/);
  const editor=readFile("../components/TenantSiteDraftEditor.tsx");
  assert.match(editor,/سایت هنوز منتشر نشده است/);
  assert.match(editor,/زبان پیش‌نمایش/);
  assert.match(editor,/متن آن زبان هنگام ذخیره از پیش‌نویس حذف/);
  assert.doesNotMatch(editor,/\/api\/billing|\/api\/businesses\/.*\/quote/);
  const pilot=readFile("../app/sites/[slug]/[locale]/route.ts");
  assert.match(pilot,/TENANT_WEBSITE_PUBLIC_RENDERING/);
  assert.match(pilot,/private, no-store/);
  assert.match(pilot,/"X-Robots-Tag":"noindex, nofollow"/);
  assert.match(pilot,/Content-Language/);
  assert.doesNotMatch(pilot,/export async function (POST|PUT|DELETE|PATCH)/);
  assert.doesNotMatch(readFile("../wrangler.jsonc"),/TENANT_WEBSITE_PUBLIC_RENDERING/);
  assert.doesNotMatch(readFile("../app/sitemap.ts"),/\/sites\//);
});
