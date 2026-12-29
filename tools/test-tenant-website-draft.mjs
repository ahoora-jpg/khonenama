import test from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { ownerLifecycleResponse,operatorLifecycleResponse } from "../lib/server/tenant-site-lifecycle.ts";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { defaultSiteContent, emptyLocaleContent, normalizeTenantSiteContent, normalizeStoredTenantSiteContent, normalizeTenantSiteDraftInput, stampTenantCatalog, tenantSiteDraftInput, MAX_TENANT_CATALOG_ITEMS, tenantSiteThemes,tenantSiteTemplates,tenantSiteEffects, isTenantSiteReady, tenantSiteView } from "../lib/tenant-site-draft.ts";
import { readTenantSiteDraft, saveTenantSiteDraft,saveTenantSiteDraftVersion } from "../lib/server/tenant-site-draft.ts";
import { saveTenantPresence } from "../lib/server/tenant-presence.ts";
import { resolveTenantSitePublication,resolveTenantSitePublicationScope,consumeTenantTraffic } from "../lib/server/tenant-site-publication.ts";
import { renderTenantSiteHtml } from "../lib/server/tenant-site-html.ts";
import { validTenantImage,saveTenantImage,readTenantImage,ownsTenantGallery,tenantImageResponse,tenantPrivateImageResponse,tenantPrivateUploadResponse,tenantPrivateMediaLibrary,canonicalTenantImage,MAX_IMAGE_BYTES } from "../lib/server/tenant-site-media.ts";
import { tenantPublicImageResponse } from "../lib/server/tenant-site-public-media.ts";
import { tenantSitePilotResponse } from "../lib/server/tenant-site-pilot-page.ts";
import { prepareTenantSiteReview, confirmTenantSiteOwner, reviewTenantSiteProposal, withdrawTenantSiteProposal, revokeTenantSiteCandidate } from "../lib/server/tenant-site-review.ts";
function fixture() {
  const sqlite=new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys=ON; CREATE TABLE businesses(id INTEGER PRIMARY KEY,name TEXT,status TEXT); INSERT INTO businesses VALUES(1,'A','draft'),(2,'B','published'),(3,'C','suspended'),(4,'D','pending');");
  const db={prepare(sql){return {bind(...args){return {first:async()=>sqlite.prepare(sql).get(...args),all:async()=>({results:sqlite.prepare(sql).all(...args)}),run:async()=>sqlite.prepare(sql).run(...args)};},run:async()=>sqlite.prepare(sql).run()};}};
  return {db,sqlite};
}
const read=(db,id,fallback)=>readTenantSiteDraft(db,id,fallback,normalizeStoredTenantSiteContent);
const localized=(name,headline,description,services=[])=>({name,headline,description,services});
const fa=(name="کسب‌وکار الف")=>localized(name,"خدمات فارسی","معرفی فارسی",["نصب"]);
const en=(name="Business A")=>localized(name,"English services","English introduction",["Installation"]);
const content=(name="Business A")=>({defaultLocale:"fa",locales:{fa:fa(name+" FA")},theme:"warm",template:"local",effect:"normal",contactPhone:"09121234567",catalog:[],gallery:[]});
const migration=(sqlite,name)=>sqlite.exec(readFileSync(new URL("../db/migrations/"+name,import.meta.url),"utf8"));
test("Twelve fixed palettes, exact Persian-only content and rejection of other languages and control fields",()=>{
  assert.equal(tenantSiteThemes.length,12);
  const a=normalizeTenantSiteContent({...content(),contactPhone:"۰۹۱۲-۱۲۳۴۵۶۷",locales:{fa:localized("نام برند","","",["نصب","نصب","فروش"])}});
  assert.deepEqual(a.locales.fa.services,["نصب","فروش"]);
  assert.equal(a.contactPhone,"09121234567");
  for(const field of [{businessId:2},{status:"published"},{active:true},{owner_approved_at:"2026-01-01"},{theme:"url(javascript:1)"},{effect:"url(javascript:1)"},{contactPhone:"javascript:1"},{defaultLocale:"de"},{defaultLocale:"en"},{locales:{fa:fa(),en:en()}},{locales:{fa:null,en:en()}},{locales:{fa:{...fa(),services:Array(13).fill("a")}}},{locales:{fa:{...fa(),name:"x"}}},{locales:{fa:{...fa(),description:"a".repeat(1501)}}}]){
    assert.equal(normalizeTenantSiteContent({...content(),...field}),null);
    assert.equal(normalizeTenantSiteDraftInput({...content(),...field}),null);
  }
  assert.equal(normalizeTenantSiteDraftInput({...content(),locales:{fa:fa(),en:null}}),null);
  assert.deepEqual(normalizeStoredTenantSiteContent({...content(),locales:{fa:fa(),en:null}}).locales,{fa:fa()});
  assert.equal(tenantSiteView(content(),"en"),null);
  assert.equal(isTenantSiteReady(defaultSiteContent("نام برند")),false);
  assert.equal(isTenantSiteReady(content()),true);
  assert.equal(tenantSiteView(content(),"fa").dir,"rtl");
});
test("Legacy exact Persian shape reads as Persian only; no fabricated English copy",async()=>{
  const {db,sqlite}=fixture();
  const old={name:"غرفه الف",headline:"متن قدیمی",description:"معرفی",services:["نصب"],theme:"studio",contactPhone:""};
  migration(sqlite,"0028_tenant_website_drafts.sql");
  sqlite.prepare("INSERT INTO tenant_website_drafts VALUES(?,?,?)").run(1,JSON.stringify(old),"2026-12-01T10:00:00Z");
  const normalized=normalizeTenantSiteContent(old);
  assert.deepEqual(normalized,{defaultLocale:"fa",locales:{fa:{name:old.name,headline:old.headline,description:old.description,services:old.services}},theme:"studio",template:"local",effect:"normal",contactPhone:"",catalog:[],gallery:[]});
  assert.deepEqual((await read(db,1,defaultSiteContent("الف"))).content,normalized);
  assert.equal(sqlite.prepare("SELECT content_json FROM tenant_website_drafts WHERE business_id=1").get().content_json,JSON.stringify(old));
  sqlite.prepare("UPDATE tenant_website_drafts SET content_json='{}' WHERE business_id=1").run();
  await assert.rejects(read(db,1,defaultSiteContent("الف")),/INVALID_STORED_DRAFT/);
});
test("Separate Persian draft records, no booth or payment publication changes",async()=>{
  const {db,sqlite}=fixture();
  const a=defaultSiteContent("غرفه الف"),b=defaultSiteContent("غرفه ب");
  assert.deepEqual(await read(db,1,a),{content:a,updatedAt:null});
  assert.equal(sqlite.prepare("SELECT count(*) n FROM sqlite_master WHERE name='tenant_website_drafts'").get().n,0);
  await saveTenantSiteDraft(db,1,content("Tenant A"));
  assert.deepEqual(await read(db,2,b),{content:b,updatedAt:null});
  await saveTenantSiteDraft(db,2,{...content("Tenant B"),theme:"dark"});
  assert.equal((await read(db,1,a)).content.locales.fa.name,"Tenant A FA");
  assert.equal((await read(db,2,b)).content.locales.fa.name,"Tenant B FA");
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
const input={featureFlag:"enabled",protocol:"https:",hostname:"khonenama.ir",slug:"tenant-a",locale:"fa",now:new Date("2026-12-27T09:00:00Z")};
const resolve=(db,changes={})=>resolveTenantSitePublication(db,{...input,...changes},deps);
function grant(sqlite,id,slug,snapshot,owner="2026-12-01T00:00:00Z",operator="2026-12-02T00:00:00Z",expires="2027-01-01T00:00:00Z",revoked=null){
  sqlite.prepare("INSERT INTO tenant_website_publications VALUES(?,?,?,?,?,?,?,?,?)").run(id,slug,JSON.stringify(snapshot),owner,operator,expires,revoked,operator,"pilot_active");
}
test("Pilot is disabled even if a draft or entitlement exists; empty migration provisions nothing",async()=>{
  const {db,sqlite}=fixture();
  const noQuery={prepare(){throw Error("MUST_NOT_QUERY");}};
  for(const change of [{featureFlag:undefined},{featureFlag:"true"},{protocol:"http:"},{hostname:"other.example"},{slug:"tenant-a' OR 1=1"},{locale:"de"},{locale:"en"}]){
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
  assert.equal(a.localized.name,"Approved A FA");assert.equal(b.localized.name,"Approved B FA");
  assert.equal(a.dir,"rtl");assert.equal(b.dir,"rtl");
  const htmlA=renderTenantSiteHtml(a,"tenant-a"),htmlB=renderTenantSiteHtml(b,"tenant-b");
  assert.match(htmlA,/<html lang="fa" dir="rtl">/);assert.match(htmlB,/<html lang="fa" dir="rtl">/);
  assert.match(htmlA,/Approved A FA/);assert.doesNotMatch(htmlA,/Approved B|Private revised|English services/);
  assert.match(htmlB,/Approved B FA/);assert.doesNotMatch(htmlB,/Approved A|Private revised|English services/);
  assert.doesNotMatch(htmlA,/hreflang|\/sites\/tenant-a\/en/);assert.doesNotMatch(htmlB,/hreflang|\/sites\/tenant-b\/en/);
  assert.match(htmlA,/meta name="robots" content="noindex,nofollow"/);
});
test("Expiry, explicit opt-in, approval time, revocation, business suspension and unsupported locale fail closed",async()=>{
  const {db,sqlite}=fixture();migration(sqlite,"0029_tenant_website_publications.sql");
  await saveTenantPresence(db,1,"website");await saveTenantPresence(db,2,"both");await saveTenantPresence(db,3,"website");await saveTenantPresence(db,4,"website");
  grant(sqlite,1,"tenant-a",content());
  grant(sqlite,2,"tenant-b",content(),"2026-12-01T00:00:00Z","2026-12-02T00:00:00Z","2026-12-26T00:00:00Z");
  grant(sqlite,3,"tenant-c",content());grant(sqlite,4,"tenant-d",content());
  assert.equal(await resolve(db,{locale:"en"}),null);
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
  const c=normalizeTenantSiteContent({...base,locales:{fa:localized(payload,payload,payload,[payload])}});
  const html=renderTenantSiteHtml(tenantSiteView(c,"fa"),"tenant-a");
  assert.doesNotMatch(html,/<script|<img |<form|<iframe|javascript:|googletagmanager|google-analytics/);
  assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html,/&quot;quote&quot;/);assert.match(html,/href="tel:09121234567"/);
  assert.match(html,/meta name="viewport"/);
});
test("Private APIs scope ownership; pilot path is fail-closed and not in sitemap or deployment configuration",()=>{
  const readFile=path=>readFileSync(new URL(path,import.meta.url),"utf8");
  const route=readFile("../app/api/me/business/website-draft/route.ts");
  assert.match(route,/getWebsiteMediaOwner\(request\)/);
  const owner=readFile("../lib/server/tenant-site-media-owner.ts");
  assert.match(owner,/role=\x27owner\x27/);assert.match(owner,/mode==="booth"/);
  assert.match(route,/businessId=owned\.businessId/);
  assert.match(route,/saveTenantSiteDraftVersion\(owned\.db,businessId,content,previous\.updatedAt\)/);
  assert.match(route,/private, no-store/);
  assert.match(route,/length>64000/);
  assert.match(route,/normalizeTenantSiteDraftInput\(JSON.parse\(input\)\)/);
  assert.match(route,/stampTenantCatalog\(requested,previous.content,new Date\(\).toISOString\(\)\)/);
  const editor=readFile("../components/TenantSiteDraftEditor.tsx");
  assert.match(editor,/سایت هنوز منتشر نشده است/);
  assert.doesNotMatch(editor,/زبان پیش‌نمایش|زبان سایت|انگلیسی|toggleLanguage/);
  assert.doesNotMatch(readFile("../components/TenantSiteCatalogEditor.tsx"),/انگلیسی|English|toggleLanguage/);
  assert.doesNotMatch(editor,/\/api\/billing|\/api\/businesses\/.*\/quote/);
  const pilot=readFile("../app/sites/[slug]/fa/route.ts");
  assert.match(pilot,/tenantSitePilotResponse/);assert.throws(()=>readFile("../app/sites/[slug]/[locale]/route.ts"));assert.throws(()=>readFile("../app/sites/[slug]/en/route.ts"));
  const responseHandler=readFile("../lib/server/tenant-site-pilot-page.ts");
  assert.match(responseHandler,/TENANT_WEBSITE_PUBLIC_RENDERING/);
  assert.match(responseHandler,/private, no-store/);
  assert.match(responseHandler,/"X-Robots-Tag":"noindex, nofollow"/);
  assert.match(responseHandler,/Content-Language/);
  assert.doesNotMatch(pilot,/export async function (POST|PUT|DELETE|PATCH)/);
  assert.doesNotMatch(readFile("../wrangler.jsonc"),/TENANT_WEBSITE_PUBLIC_RENDERING/);
  assert.doesNotMatch(readFile("../app/sitemap.ts"),/\/sites\//);
});

test("Dry-run approval workflow binds the owner consent to complete exact tenant revision",async()=>{
  const scope={businessId:1,businessStatus:"draft",requestedMode:"website"};
  const actor={authenticated:true,role:"owner",businessId:1};
  const operator={authenticated:true,canReview:true};
  const now=new Date("2026-12-27T09:00:00Z");
  const draft={content:content("A Approved"),updatedAt:"2026-12-26T09:00:00.000Z"};
  const prepared=await prepareTenantSiteReview(actor,scope,draft,deps);
  assert.match(prepared.revision,/^[a-f0-9]{64}$/);
  assert.equal(await prepareTenantSiteReview({...actor,businessId:2},scope,draft,deps),null);
  assert.equal(await prepareTenantSiteReview({...actor,role:"manager"},scope,draft,deps),null);
  assert.equal(await prepareTenantSiteReview({...actor,authenticated:false},scope,draft,deps),null);
  assert.equal(await prepareTenantSiteReview(actor,{...scope,requestedMode:"booth"},draft,deps),null);
  assert.equal(await prepareTenantSiteReview(actor,{...scope,businessStatus:"suspended"},draft,deps),null);
  assert.equal(await prepareTenantSiteReview(actor,scope,{...draft,updatedAt:null},deps),null);
  assert.equal(await prepareTenantSiteReview(actor,scope,{...draft,content:defaultSiteContent("نام برند")},deps),null);
  assert.equal(await confirmTenantSiteOwner(actor,scope,draft,{confirmed:false,revision:prepared.revision},now,deps),null);
  assert.equal(await confirmTenantSiteOwner(actor,scope,{...draft,content:content("Private revised A")},{confirmed:true,revision:prepared.revision},now,deps),null);
  assert.equal(await confirmTenantSiteOwner(actor,scope,{...draft,updatedAt:"2026-12-26T09:00:01.000Z"},{confirmed:true,revision:prepared.revision},now,deps),null);
  const proposal=await confirmTenantSiteOwner(actor,scope,draft,{confirmed:true,revision:prepared.revision},now,deps);
  assert.equal(proposal.status,"pending");assert.equal(proposal.ownerApprovedAt,now.toISOString());
  const decision={kind:"approve",revision:proposal.revision,expires:new Date("2027-01-02T00:00:00Z"),slug:"tenant-a"};
  assert.equal(await reviewTenantSiteProposal({...operator,canReview:false},scope,proposal,decision,now,deps),null);
  assert.equal(await reviewTenantSiteProposal(operator,{...scope,businessId:2},proposal,decision,now,deps),null);
  assert.equal(await reviewTenantSiteProposal(operator,{...scope,requestedMode:"booth"},proposal,decision,now,deps),null);
  assert.equal(await reviewTenantSiteProposal(operator,scope,{...proposal,snapshotJson:JSON.stringify(content("Forgery"))},decision,now,deps),null);
  assert.equal(await reviewTenantSiteProposal(operator,scope,proposal,{...decision,revision:"wrong"},now,deps),null);
  assert.equal(await reviewTenantSiteProposal(operator,scope,proposal,{...decision,expires:now},now,deps),null);
  assert.equal(await reviewTenantSiteProposal(operator,scope,proposal,{...decision,slug:"../../other"},now,deps),null);
  const rejected=await reviewTenantSiteProposal(operator,scope,proposal,{revision:proposal.revision,kind:"reject"},now,deps);
  assert.equal(rejected.kind,"rejected");assert.equal("candidate" in rejected,false);
  assert.equal(await reviewTenantSiteProposal(operator,scope,rejected.proposal,decision,now,deps),null);
  assert.equal(withdrawTenantSiteProposal({...actor,businessId:2},scope,proposal,now),null);
  const withdrawn=withdrawTenantSiteProposal(actor,scope,proposal,now);
  assert.equal(withdrawn.status,"withdrawn");
  assert.equal(await reviewTenantSiteProposal(operator,scope,withdrawn,decision,now,deps),null);
  const approved=await reviewTenantSiteProposal(operator,scope,proposal,decision,now,deps);
  assert.equal(approved.kind,"candidate");assert.equal(approved.proposal.status,"approved");assert.equal(await reviewTenantSiteProposal(operator,scope,approved.proposal,decision,now,deps),null);assert.equal(approved.candidate.revision,prepared.revision);assert.equal(approved.candidate.snapshotJson,prepared.snapshotJson);
});
test("Two-tenant dry-run approval to renderer fixture: no access until owner and operator approved, revocation and expiry independent",async()=>{
  const {db,sqlite}=fixture();migration(sqlite,"0029_tenant_website_publications.sql");
  await saveTenantPresence(db,1,"website");await saveTenantPresence(db,2,"both");
  const ownerA={authenticated:true,role:"owner",businessId:1},ownerB={authenticated:true,role:"owner",businessId:2};
  const scopeA={businessId:1,businessStatus:"draft",requestedMode:"website"},scopeB={businessId:2,businessStatus:"published",requestedMode:"both"};
  const operator={authenticated:true,canReview:true};
  const ownerTime=new Date("2026-12-26T10:00:00Z"),opTime=new Date("2026-12-27T06:00:00Z");
  const draftA={content:content("Approved Tenant A"),updatedAt:"2026-12-26T08:00:00.000Z"};
  const draftB={content:content("Approved Tenant B"),updatedAt:"2026-12-26T09:00:00.000Z"};
  const revA=await prepareTenantSiteReview(ownerA,scopeA,draftA,deps);
  const revB=await prepareTenantSiteReview(ownerB,scopeB,draftB,deps);
  assert.notEqual(revA.revision,revB.revision);
  assert.equal(await confirmTenantSiteOwner(ownerB,scopeA,draftA,{confirmed:true,revision:revA.revision},ownerTime,deps),null);
  const proposalA=await confirmTenantSiteOwner(ownerA,scopeA,draftA,{confirmed:true,revision:revA.revision},ownerTime,deps);
  const proposalB=await confirmTenantSiteOwner(ownerB,scopeB,draftB,{confirmed:true,revision:revB.revision},ownerTime,deps);
  assert.equal(await resolve(db),null);assert.equal(await resolve(db,{slug:"tenant-b"}),null);
  const decisionA=await reviewTenantSiteProposal(operator,scopeA,proposalA,{kind:"approve",revision:proposalA.revision,slug:"tenant-a",expires:new Date("2026-12-29T00:00:00Z")},opTime,deps);
  const decisionB=await reviewTenantSiteProposal(operator,scopeB,proposalB,{kind:"approve",revision:proposalB.revision,slug:"tenant-b",expires:new Date("2026-12-28T00:00:00Z")},opTime,deps);
  assert.equal(decisionA.kind,"candidate");assert.equal(decisionB.kind,"candidate");
  assert.equal(sqlite.prepare("SELECT count(*) n FROM tenant_website_publications").get().n,0);
  // Only test fixture inserts candidates; no production writer or endpoint is defined.
  const insert=sqlite.prepare("INSERT INTO tenant_website_publications VALUES(?,?,?,?,?,?,?,?,?)");
  const provisionFixture=c=>insert.run(c.businessId,c.slug,c.snapshotJson,c.ownerApprovedAt,c.operatorApprovedAt,c.expiresAt,c.revokedAt,c.operatorApprovedAt,"pilot_active");
  provisionFixture(decisionA.candidate);
  assert.equal(await resolve(db,{slug:"tenant-b"}),null);
  provisionFixture(decisionB.candidate);
  assert.equal(await resolve(db,{featureFlag:undefined}),null);
  assert.equal((await resolve(db)).localized.name,"Approved Tenant A FA");
  assert.equal((await resolve(db,{slug:"tenant-b",locale:"fa"})).localized.name,"Approved Tenant B FA");
  await saveTenantSiteDraft(db,1,content("Unapproved revised A"));
  await saveTenantSiteDraft(db,2,content("Unapproved revised B"));
  assert.doesNotMatch(renderTenantSiteHtml(await resolve(db),"tenant-a"),/Unapproved revised|Approved Tenant B/);
  assert.doesNotMatch(renderTenantSiteHtml(await resolve(db,{slug:"tenant-b"}),"tenant-b"),/Unapproved revised|Approved Tenant A/);
  const later=new Date("2026-12-28T12:00:00Z");
  assert.ok(await resolve(db,{now:later}));assert.equal(await resolve(db,{slug:"tenant-b",now:later}),null);
  assert.equal(revokeTenantSiteCandidate(ownerB,scopeA,decisionA.candidate,later),null);
  const revoked=revokeTenantSiteCandidate(ownerA,scopeA,decisionA.candidate,later);
  assert.equal(revoked.revokedAt,later.toISOString());
  sqlite.prepare("UPDATE tenant_website_publications SET revoked_at=? WHERE business_id=?").run(revoked.revokedAt,revoked.businessId);
  assert.equal(await resolve(db,{now:later}),null);
  // B's independent row was not altered by A revocation: B can still resolve before its own expiry.
  assert.ok(await resolve(db,{slug:"tenant-b",now:new Date("2026-12-27T23:59:00Z")}));
  assert.equal(sqlite.prepare("SELECT revoked_at FROM tenant_website_publications WHERE business_id=2").get().revoked_at,null);
  assert.equal(await resolve(db,{slug:"tenant-b",now:later}),null);
});

test("End-to-end pilot response handler returns 404 before provisioning, on expiry or revocation; two tenants never mix",async()=>{
  const {db,sqlite}=fixture();
  migration(sqlite,"0029_tenant_website_publications.sql");
  await saveTenantPresence(db,1,"website");await saveTenantPresence(db,2,"both");
  const handlerDeps={resolve:(db,input)=>resolveTenantSitePublication(db,input,deps),render:renderTenantSiteHtml};
  const get=(slug,locale,when="2026-12-27T09:00:00Z",flag="enabled",host="khonenama.ir")=>tenantSitePilotResponse(new Request("https://"+host+"/sites/"+slug+"/"+locale),{slug,locale},{DB:db,TENANT_WEBSITE_PUBLIC_RENDERING:flag},handlerDeps,new Date(when));
  const assertUnavailable=async response=>{
    assert.equal(response.status,404);
    assert.equal(await response.text(),"یافت نشد");
    assert.match(response.headers.get("Cache-Control"),/no-store/);
    assert.equal(response.headers.get("X-Robots-Tag"),"noindex, nofollow");
  };
  await assertUnavailable(await get("tenant-a","fa"));
  await assertUnavailable(await get("tenant-b","fa"));
  const op={authenticated:true,canReview:true};
  const created=["2026-12-26T08:00:00.000Z","2026-12-26T09:00:00.000Z"];
  const insert=sqlite.prepare("INSERT INTO tenant_website_publications VALUES(?,?,?,?,?,?,?,?,?)");
  for(const [id,mode,status,slug,name,expires] of [[1,"website","draft","tenant-a","Approved Tenant A","2026-12-29T00:00:00Z"],[2,"both","published","tenant-b","Approved Tenant B","2026-12-28T00:00:00Z"]]){
    const scope={businessId:id,businessStatus:status,requestedMode:mode};
    const owner={authenticated:true,role:"owner",businessId:id},draft={content:content(name),updatedAt:created[id-1]};
    const prepared=await prepareTenantSiteReview(owner,scope,draft,deps);
    const proposal=await confirmTenantSiteOwner(owner,scope,draft,{confirmed:true,revision:prepared.revision},new Date("2026-12-26T10:00:00Z"),deps);
    const approved=await reviewTenantSiteProposal(op,scope,proposal,{kind:"approve",revision:proposal.revision,slug,expires:new Date(expires)},new Date("2026-12-27T06:00:00Z"),deps);
    // Test-only fixture, not a production approval write.
    const c=approved.candidate;insert.run(c.businessId,c.slug,c.snapshotJson,c.ownerApprovedAt,c.operatorApprovedAt,c.expiresAt,c.revokedAt,c.operatorApprovedAt,"pilot_active");
  }
  await assertUnavailable(await get("tenant-a","fa","2026-12-27T09:00:00Z","disabled"));
  await assertUnavailable(await get("tenant-a","fa","2026-12-27T09:00:00Z","enabled","example.com"));
  await assertUnavailable(await get("tenant-a","en"));await assertUnavailable(await get("tenant-b","en"));
  const a=await get("tenant-a","fa"),b=await get("tenant-b","fa");
  assert.equal(a.status,200);assert.equal(b.status,200);
  assert.equal(a.headers.get("Content-Language"),"fa");assert.equal(b.headers.get("Content-Language"),"fa");
  assert.match(a.headers.get("Cache-Control"),/no-store/);
  const aHtml=await a.text(),bHtml=await b.text();
  assert.match(aHtml,/<html lang="fa" dir="rtl">/);assert.match(bHtml,/<html lang="fa" dir="rtl">/);
  assert.match(aHtml,/Approved Tenant A FA/);assert.doesNotMatch(aHtml,/Approved Tenant B/);
  assert.match(bHtml,/Approved Tenant B FA/);assert.doesNotMatch(bHtml,/Approved Tenant A/);
  await assertUnavailable(await get("tenant-b","fa","2026-12-28T00:00:00Z"));
  sqlite.prepare("UPDATE tenant_website_publications SET revoked_at=? WHERE business_id=1").run("2026-12-27T09:05:00Z");
  await assertUnavailable(await get("tenant-a","fa","2026-12-27T09:06:00Z"));
  assert.equal((await get("tenant-b","fa","2026-12-27T09:06:00Z")).status,200);
});

const catalogInput=(title="مدل پرده",amount="۱۲۵۰۰۰")=>({id:"model-one",kind:"product",locales:{fa:{title,description:"نمونه",unit:"هر متر"}},price:{mode:"fixed",amount,currency:"TOMAN"}});
const quoteItem=()=>({id:"quote-one",kind:"service",locales:{fa:{title:"نصب پرده",description:"",unit:""}},price:{mode:"quote",amount:null,currency:null}});
test("Catalog draft accepts explicit Toman or quote only; rejects malformed prices, units, currencies and client dates",()=>{
  const base=content();
  const valid=normalizeTenantSiteDraftInput({...base,catalog:[catalogInput(),quoteItem()]});
  assert.equal(valid.catalog[0].price.amount,"125000");assert.equal(valid.catalog[1].price.mode,"quote");
  assert.equal(valid.catalog[0].priceUpdatedAt,null);assert.equal(valid.catalog[0].updatedAt,null);
  assert.equal(normalizeStoredTenantSiteContent(valid),null);
  const item=catalogInput();
  for(const forged of [
    {...item,updatedAt:"2026-12-01T00:00:00.000Z"},
    {...item,priceUpdatedAt:"2026-12-01T00:00:00.000Z"},
    {...item,price:{mode:"fixed",amount:"125000",currency:"IRR"}},
    {...item,price:{mode:"fixed",amount:"125000",currency:"USD"}},
    {...item,price:{mode:"fixed",amount:"",currency:"TOMAN"}},
    {...item,price:{mode:"fixed",amount:"-1",currency:"TOMAN"}},
    {...item,price:{mode:"fixed",amount:"0.1",currency:"TOMAN"}},
    {...item,price:{mode:"fixed",amount:100,currency:"TOMAN"}},
    {...item,price:{mode:"quote",amount:"100",currency:"TOMAN"}},
    {...item,locales:{fa:{...item.locales.fa,unit:""}}},
    {...item,id:"../../another"},
    {...item,mediaId:"someone-elses-media"},
  ])assert.equal(normalizeTenantSiteDraftInput({...base,catalog:[forged]}),null);
  assert.equal(normalizeTenantSiteDraftInput({...base,catalog:[item,item]}),null);
  assert.equal(normalizeTenantSiteDraftInput({...base,catalog:Array.from({length:MAX_TENANT_CATALOG_ITEMS+1},(_,i)=>({...item,id:"catalog-"+i}))}),null);
  assert.equal(normalizeTenantSiteDraftInput({...base,locales:{fa:fa(),en:en()},catalog:[item]}),null);
  const {catalog,gallery,template,effect,...legacy}=base;
  assert.equal(normalizeTenantSiteDraftInput(legacy),null);
  assert.deepEqual(normalizeStoredTenantSiteContent(legacy).catalog,[]);
});
test("Server records price and content dates separately; unchanged price, title edits, and quote conversion behave accurately",()=>{
  const firstTime="2026-12-25T10:00:00.000Z",secondTime="2026-12-26T10:00:00.000Z",thirdTime="2026-12-27T10:00:00.000Z";
  const request=normalizeTenantSiteDraftInput({...content(),catalog:[catalogInput(),quoteItem()]});
  const first=stampTenantCatalog(request,content(),firstTime);
  assert.equal(first.catalog[0].priceUpdatedAt,firstTime);assert.equal(first.catalog[0].updatedAt,firstTime);
  assert.equal(first.catalog[1].priceUpdatedAt,firstTime);
  assert.ok(normalizeStoredTenantSiteContent(first));assert.equal(isTenantSiteReady(first),true);
  assert.equal(normalizeStoredTenantSiteContent({...first,catalog:[{...first.catalog[0],priceUpdatedAt:"malformed"}]}),null);
  const unchanged=stampTenantCatalog(normalizeTenantSiteDraftInput(tenantSiteDraftInput(first)),first,secondTime);
  assert.deepEqual(unchanged,first);
  const renamed=normalizeTenantSiteDraftInput({...content(),catalog:[{...catalogInput("Different title"),locales:{fa:{...catalogInput().locales.fa,title:"Different title"}}},quoteItem()]});
  const second=stampTenantCatalog(renamed,first,secondTime);
  assert.equal(second.catalog[0].updatedAt,secondTime);assert.equal(second.catalog[0].priceUpdatedAt,firstTime);
  assert.equal(second.catalog[1].updatedAt,firstTime);
  const changed=normalizeTenantSiteDraftInput({...content(),catalog:[catalogInput("Different title","۱۳۵۰۰۰"),quoteItem()]});
  const third=stampTenantCatalog(changed,second,thirdTime);
  assert.equal(third.catalog[0].price.amount,"135000");assert.equal(third.catalog[0].priceUpdatedAt,thirdTime);
  const asQuote=normalizeTenantSiteDraftInput({...tenantSiteDraftInput(third),catalog:[{...tenantSiteDraftInput(third).catalog[0],price:{mode:"quote",amount:null,currency:null}},quoteItem()]});
  const quote=stampTenantCatalog(asQuote,third,"2026-12-28T10:00:00.000Z");
  assert.equal(quote.catalog[0].price.mode,"quote");assert.equal(quote.catalog[0].priceUpdatedAt,"2026-12-28T10:00:00.000Z");
  const faView=tenantSiteView(third,"fa"),enView=tenantSiteView(third,"en");
  assert.match(faView.catalog[0].priceLabel,/تومان/);assert.equal(enView,null);
  assert.equal(faView.catalog[1].priceLabel,"استعلام قیمت");assert.equal(faView.catalog.length,2);
});
test("Catalog stored inside each website draft; approved snapshot keeps exact prior price and date, never another tenant's entries",async()=>{
  const {db,sqlite}=fixture();migration(sqlite,"0029_tenant_website_publications.sql");
  await saveTenantPresence(db,1,"website");await saveTenantPresence(db,2,"both");
  const t1="2026-12-26T08:00:00.000Z",t2="2026-12-27T08:00:00.000Z";
  const initialA=stampTenantCatalog(normalizeTenantSiteDraftInput({...content("Site A"),catalog:[catalogInput("Tenant A Product","125000")]}),content(),t1);
  const initialB=stampTenantCatalog(normalizeTenantSiteDraftInput({...content("Site B"),catalog:[catalogInput("Tenant B Product","175000")]}),content(),t1);
  await saveTenantSiteDraft(db,1,initialA);await saveTenantSiteDraft(db,2,initialB);
  assert.equal((await read(db,1,content())).content.catalog[0].locales.fa.title,"Tenant A Product");
  assert.equal((await read(db,2,content())).content.catalog[0].locales.fa.title,"Tenant B Product");
  grant(sqlite,1,"tenant-a",initialA);grant(sqlite,2,"tenant-b",initialB);
  const newer=stampTenantCatalog(normalizeTenantSiteDraftInput({...content("Site A"),catalog:[catalogInput("Tenant A Product","999000")]}),initialA,t2);
  await saveTenantSiteDraft(db,1,newer);
  assert.equal((await read(db,2,content())).content.catalog[0].price.amount,"175000");
  const a=await resolve(db),b=await resolve(db,{slug:"tenant-b"});
  assert.equal(a.catalog[0].priceUpdatedAt,t1);assert.equal(b.catalog[0].priceUpdatedAt,t1);
  const aHtml=renderTenantSiteHtml(a,"tenant-a"),bHtml=renderTenantSiteHtml(b,"tenant-b");
  assert.match(aHtml,/۱۲۵٬۰۰۰ تومان/);assert.match(aHtml,/datetime="2026-12-26T08:00:00.000Z"/);
  assert.doesNotMatch(aHtml,/۹۹۹٬۰۰۰|Tenant B Product|۱۷۵٬۰۰۰/);
  assert.match(bHtml,/۱۷۵٬۰۰۰ تومان/);assert.doesNotMatch(bHtml,/Tenant A Product|۱۲۵٬۰۰۰|۹۹۹٬۰۰۰/);
  assert.deepEqual(sqlite.prepare("SELECT name,status FROM businesses WHERE id IN (1,2) ORDER BY id").all().map(row=>[row.name,row.status]),[["A","draft"],["B","published"]]);
});

function png(red=255){
  const crc=bytes=>{let v=0xffffffff;for(const byte of bytes){v^=byte;for(let i=0;i<8;i++)v=(v>>>1)^(v&1?0xedb88320:0);}return (v^0xffffffff)>>>0;};
  const chunk=(type,data)=>{const body=Buffer.concat([Buffer.from(type),data]),header=Buffer.alloc(4),tail=Buffer.alloc(4);header.writeUInt32BE(data.length);tail.writeUInt32BE(crc(body));return Buffer.concat([header,body,tail]);};
  const header=Buffer.alloc(13);header.writeUInt32BE(1);header.writeUInt32BE(1,4);header[8]=8;header[9]=2;
  return new Uint8Array(Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",header),chunk("IDAT",deflateSync(Buffer.from([0,red,0,0]))),chunk("IEND",Buffer.alloc(0))]));
}
test("Private immutable raster store validates MIME, size, content, alt and tenant membership references",async()=>{
  const {db,sqlite}=fixture();migration(sqlite,"0030_tenant_website_media.sql");
  const a=png(),b=png(200);
  assert.ok(validTenantImage(a,"image/png"));assert.equal(validTenantImage(a,"image/jpeg"),false);
  assert.equal(validTenantImage(new Uint8Array(MAX_IMAGE_BYTES+1),"image/png"),false);
  assert.equal(validTenantImage(new TextEncoder().encode("<svg onload='alert(1)'/>"),"image/svg+xml"),false);
  assert.equal(validTenantImage(a.subarray(0,a.length-1),"image/png"),false);
  const aId=await saveTenantImage(db,1,a,"image/png"),bId=await saveTenantImage(db,2,b,"image/png");
  assert.match(aId,/^[a-f0-9]{64}$/);assert.notEqual(aId,bId);
  assert.equal(await saveTenantImage(db,1,a,"image/png"),aId);
  assert.equal(await readTenantImage(db,2,aId),null);assert.equal(await readTenantImage(db,1,bId),null);
  assert.deepEqual((await readTenantImage(db,1,aId)).bytes,a);
  assert.equal(await ownsTenantGallery(db,1,[{id:bId,alt:"پرده ب"}]),false);
  assert.equal(await ownsTenantGallery(db,1,[{id:aId,alt:"پرده الف"}]),true);
  assert.throws(()=>sqlite.prepare("UPDATE tenant_website_media SET encoded='bad' WHERE business_id=1").run(),/immutable/);
  const good={...content(),gallery:[{id:aId,alt:"نمونه پرده"}]};
  assert.ok(normalizeTenantSiteDraftInput(good));
  for(const gallery of [[{id:aId,alt:""}],[{id:aId,alt:"<img>"}],[{id:"https://other.example/a",alt:"پرده"}],[{id:aId,alt:"پرده",url:"https://other.example/a"}],[{id:aId,alt:"پرده"},{id:aId,alt:"تکراری"}]])assert.equal(normalizeTenantSiteDraftInput({...good,gallery}),null);
  assert.equal(normalizeTenantSiteDraftInput({...good,gallery:Array.from({length:7},(_,i)=>({id:String(i).repeat(64),alt:"عکس"}))}),null);
  const {gallery,template,effect,...legacy}=good;
  assert.equal(normalizeTenantSiteDraftInput(legacy),null);
  assert.deepEqual(normalizeStoredTenantSiteContent(legacy).gallery,[]);
  const privateImage=tenantImageResponse(await readTenantImage(db,1,aId));
  assert.equal(privateImage.status,200);assert.equal(privateImage.headers.get("Content-Type"),"image/png");assert.match(privateImage.headers.get("Cache-Control"),/no-store/);
});
test("Public image response uses exact approved tenant snapshot, not draft, and honors expiry/revocation",async()=>{
  const {db,sqlite}=fixture();migration(sqlite,"0029_tenant_website_publications.sql");migration(sqlite,"0030_tenant_website_media.sql");
  await saveTenantPresence(db,1,"website");await saveTenantPresence(db,2,"both");
  const a=await saveTenantImage(db,1,png(240),"image/png"),b=await saveTenantImage(db,2,png(210),"image/png"),privateA=await saveTenantImage(db,1,png(180),"image/png");
  const first={...content("Approved A"),gallery:[{id:a,alt:"نمونه الف"}]},other={...content("Approved B"),gallery:[{id:b,alt:"نمونه ب"}]};
  const scopeResolver=(db,input)=>resolveTenantSitePublicationScope(db,input,deps);
  const get=(slug,id,when="2026-12-27T09:00:00Z",flag="enabled",host="khonenama.ir")=>tenantPublicImageResponse(new Request("https://"+host+"/sites/"+slug+"/fa/media/"+id),{slug,id},{DB:db,TENANT_WEBSITE_PUBLIC_RENDERING:flag},scopeResolver,new Date(when));
  await saveTenantSiteDraft(db,1,first);
  assert.equal((await get("tenant-a",a)).status,404);
  grant(sqlite,1,"tenant-a",first);grant(sqlite,2,"tenant-b",other);
  await saveTenantSiteDraft(db,1,{...first,gallery:[{id:privateA,alt:"جدید"}]});
  const response=await get("tenant-a",a);assert.equal(response.status,200);assert.deepEqual(new Uint8Array(await response.arrayBuffer()),png(240));
  assert.match(response.headers.get("Cache-Control"),/no-store/);
  for(const [slug,id] of [["tenant-a",privateA],["tenant-a",b],["tenant-b",a]])assert.equal((await get(slug,id)).status,404);
  assert.equal((await get("tenant-b",b)).status,200);
  assert.equal((await get("tenant-a",a,undefined,"disabled")).status,404);
  assert.equal((await get("tenant-a",a,undefined,"enabled","other.example")).status,404);
  assert.equal((await get("tenant-a",a,"2027-01-01T00:00:00Z")).status,404);
  const html=renderTenantSiteHtml(await resolve(db),"tenant-a");assert.match(html,new RegExp("/sites/tenant-a/fa/media/"+a));assert.doesNotMatch(html,new RegExp(privateA+"|"+b));
  sqlite.prepare("UPDATE tenant_website_publications SET revoked_at=? WHERE business_id=1").run("2026-12-27T09:01:00Z");
  assert.equal((await get("tenant-a",a)).status,404);assert.equal((await get("tenant-b",b)).status,200);
  sqlite.prepare("UPDATE tenant_website_publications SET revoked_at=NULL,snapshot_json=? WHERE business_id=1").run(JSON.stringify({...first,gallery:[{id:b,alt:"تصویر دیگر"}]}));
  assert.equal((await get("tenant-a",b)).status,404);assert.equal(await resolve(db),null);
  await saveTenantPresence(db,2,"booth");assert.equal((await get("tenant-b",b)).status,404);
});
test("Media entry points scope active owner and have no external URL, public write or production flag",()=>{
  const readFile=path=>readFileSync(new URL(path,import.meta.url),"utf8");
  const owner=readFile("../lib/server/tenant-site-media-owner.ts");
  assert.match(owner,/getOwnedBusiness\(request\)/);assert.match(owner,/role='owner'/);assert.match(owner,/status='active'/);
  const put=readFile("../app/api/me/business/website-draft/route.ts");
  assert.match(put,/ownsTenantGallery\(owned.db,businessId,requested.gallery\)/);assert.match(put,/OWNER_REQUIRED/);
  const privateRoute=readFile("../app/api/me/business/website-media/[id]/route.ts");assert.match(privateRoute,/getWebsiteMediaOwner/);
  assert.match(privateRoute,/withTenantAction\(request,getWebsiteMediaOwner,"media-read"/);assert.match(privateRoute,/tenantPrivateImageResponse\(request,id,async\(\)=>owner\)/);
  const publicRoute=readFile("../app/sites/[slug]/fa/media/[id]/route.ts");assert.doesNotMatch(publicRoute,/export async function (POST|PUT|DELETE|PATCH)/);
  assert.doesNotMatch(readFile("../components/TenantSiteGalleryEditor.tsx"),/imagekit|r2\.dev|https?:\/\//i);
});

test("Private route response allows only authenticated owner scope; no public draft bytes",async()=>{
  const {db,sqlite}=fixture();migration(sqlite,"0030_tenant_website_media.sql");
  const a=await saveTenantImage(db,1,png(240),"image/png"),b=await saveTenantImage(db,2,png(180),"image/png");
  // Substitute only the active owner/session resolver boundary; request IDs never determine tenant.
  const get=(id,owner)=>tenantPrivateImageResponse(new Request("https://khonenama.ir/api/me/business/website-media/"+id),id,async()=>owner?{db,businessId:owner}:null);
  assert.equal((await get(a,null)).status,404);assert.equal((await get(a,2)).status,404);assert.equal((await get(b,1)).status,404);
  assert.equal((await get(a,1)).status,200);assert.equal((await get(b,2)).status,200);
  assert.match((await get(a,1)).headers.get("Cache-Control"),/no-store/);
});

test("Private upload response authenticates before reading bytes, rejects malformed image and alt, stores only verified owner tenant",async()=>{
  const {db,sqlite}=fixture();migration(sqlite,"0030_tenant_website_media.sql");
  const post=(owner,bytes=png(),mime="image/png",alt="نمونه پرده")=>tenantPrivateUploadResponse(new Request("https://khonenama.ir/api/me/business/website-media",{method:"POST",headers:{"Content-Type":mime,"X-Image-Alt":encodeURIComponent(alt)},body:bytes}),async()=>owner?{db,businessId:owner}:null);
  assert.equal((await post(null)).status,403);assert.equal((await post(1,png(),"image/png","")).status,400);
  assert.equal((await post(1,png(),"image/svg+xml")).status,400);assert.equal((await post(1,new Uint8Array(MAX_IMAGE_BYTES+1))).status,413);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM tenant_website_media").get().n,0);
  const reply=await post(1);assert.equal(reply.status,200);const data=await reply.json();assert.equal(data.image.alt,"نمونه پرده");
  assert.ok(await readTenantImage(db,1,data.image.id));assert.equal(await readTenantImage(db,2,data.image.id),null);
});

test("Owner/operator HTTP lifecycle: verified revision, atomic pilot approval, tenant isolation and revoke",async()=>{
 const {db,sqlite}=fixture();sqlite.exec("ALTER TABLE businesses ADD COLUMN slug TEXT; UPDATE businesses SET slug='tenant-a' WHERE id=1; UPDATE businesses SET slug='tenant-b' WHERE id=2;");
 for(const m of ["0027_tenant_presence_requests.sql","0028_tenant_website_drafts.sql","0029_tenant_website_publications.sql","0031_tenant_website_lifecycle.sql","0032_tenant_address_reservation.sql"])migration(sqlite,m);
 await saveTenantPresence(db,1,"website");await saveTenantPresence(db,2,"both");
 await saveTenantSiteDraft(db,1,{...content("Owner A"),addressSlug:"tenant-a"});await saveTenantSiteDraft(db,2,{...content("Owner B"),addressSlug:"tenant-b"});
 const now=new Date(Date.now()+5000);
 const req=(body)=>new Request("https://khonenama.ir/api/test",body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:undefined);
 const owner=(id,body,flag="fixture")=>ownerLifecycleResponse(req(body),flag,async()=>id?{db,businessId:id}:null,now);
 const op=(body,authorized=true)=>operatorLifecycleResponse(req(body),"fixture",db,authorized,now);
 assert.equal((await owner(1,null,"off")).status,404);assert.equal((await owner(null)).status,403);
 const a=await (await owner(1)).json(),b=await (await owner(2)).json();
 assert.notEqual(a.revision,b.revision);assert.equal((await owner(2,{action:"submit",confirmed:true,revision:a.revision})).status,409);
 assert.equal((await owner(1,{action:"submit",confirmed:true,revision:a.revision})).status,200);
 assert.equal((await owner(1,{action:"submit",confirmed:true,revision:a.revision})).status,409);
 assert.equal((await op({action:"approve",businessId:1,revision:a.revision},false)).status,403);
 assert.equal(await resolve(db,{now}),null);
 assert.equal((await op({action:"approve",businessId:1,revision:a.revision})).status,200);
 assert.equal((await op({action:"approve",businessId:1,revision:a.revision})).status,409);
 assert.equal((await resolve(db,{now})).localized.name,"Owner A FA");
 assert.equal(await resolve(db,{slug:"tenant-b",now}),null);
 const status=await (await owner(1)).json();assert.equal(status.entitlement.status,"pilot_active");
 assert.ok(Date.parse(status.entitlement.expires_at)>Date.parse(status.entitlement.starts_at));
 const oldExpiry=status.entitlement.expires_at;
 await saveTenantSiteDraft(db,1,{...content("Updated A"),addressSlug:"tenant-a"});
 const next=await (await owner(1)).json();
 assert.equal((await owner(2,{action:"publish",confirmed:true,revision:next.revision})).status,409);
 assert.equal((await owner(1,{action:"publish",confirmed:true,revision:a.revision})).status,409);
 assert.equal((await owner(1,{action:"publish",confirmed:true,revision:next.revision})).status,200);
 assert.equal((await resolve(db,{now})).localized.name,"Updated A FA");
 assert.equal((await (await owner(1)).json()).entitlement.expires_at,oldExpiry);
 for(let i=0;i<60;i++)assert.equal(await consumeTenantTraffic(db,1,now),true);
 assert.equal(await consumeTenantTraffic(db,1,now),false);assert.equal(await consumeTenantTraffic(db,2,now),true);
 assert.equal(await consumeTenantTraffic(db,1,new Date(now.getTime()+60000)),true);
 assert.equal((await owner(1,{action:"revoke"})).status,200);assert.equal(await resolve(db,{now}),null);
 assert.equal((await owner(2,{action:"submit",confirmed:true,revision:b.revision})).status,200);
 assert.equal((await owner(2,{action:"withdraw",revision:b.revision})).status,200);
 assert.equal((await op({action:"approve",businessId:2,revision:b.revision})).status,409);
 assert.equal((await owner(2,{action:"submit",confirmed:true,revision:b.revision})).status,200);
 assert.equal((await op({action:"approve",businessId:2,revision:b.revision})).status,200);
 assert.ok(await resolve(db,{slug:"tenant-b",now}));
 await saveTenantPresence(db,2,"booth");await saveTenantPresence(db,2,"both");
 assert.equal(await resolve(db,{slug:"tenant-b",now}),null);
});

test("Nine Persian templates render different document structures and preserve selected template in snapshot",()=>{
 assert.equal(tenantSiteTemplates.length,9);
 const base={...content(),gallery:[{id:"a".repeat(64),alt:"تصویر نمونه"}],catalog:[{...catalogInput(),updatedAt:"2026-12-26T08:00:00.000Z",priceUpdatedAt:"2026-12-26T08:00:00.000Z"}]};
 const bodies=tenantSiteTemplates.map(({id})=>{
  const stored=normalizeStoredTenantSiteContent({...base,template:id});assert.equal(stored.template,id);
  const html=renderTenantSiteHtml(tenantSiteView(stored,"fa"),"tenant-a");
  assert.match(html,new RegExp('class="template-'+id+' effect-'));assert.match(html,/<html lang="fa" dir="rtl">/);
  assert.match(html,/max-width:680px/);assert.match(html,/grid-template-columns:1fr/);
  assert.match(html,/تصویر نمونه/);assert.match(html,/تومان/);
  return html.split("<main>")[1].split("</main>")[0];
 });
 assert.equal(new Set(bodies).size,9);
 assert.equal(normalizeTenantSiteDraftInput({...tenantSiteDraftInput(base),template:"<script>"}),null);
 const {template,effect,...old}=base;assert.equal(normalizeStoredTenantSiteContent(old).template,"local");assert.equal(normalizeTenantSiteDraftInput(tenantSiteDraftInput(old)),null);
 const preview=renderTenantSiteHtml(tenantSiteView({...base,template:"luxury"},"fa"),"",true,true);
 assert.match(preview,/تصویر نمایشی/);assert.doesNotMatch(preview,/src="\/sites\/|href="tel:/);
});

test("Complete sample content is only visible in the demo; template choices leave an empty owner draft",async()=>{
 const {tenantDemoContent,renderTenantDemoHtml}=await import("../lib/tenant-site-demos.ts");
 const brands=new Set(),photos=new Set(),navs=new Set();
 for(const {id,theme,effect} of tenantSiteTemplates){
   const sample=tenantDemoContent(id),demo=renderTenantDemoHtml(id);
   brands.add(sample.locales.fa.name);
   assert.equal(sample.catalog.length,3); assert.equal(sample.gallery.length,3); assert.equal(sample.locales.fa.services.length,4);
   assert.match(demo,/کسب‌وکار خیالی/); assert.match(demo,/تماس واقعی فعال نیست/);
   const images=[...demo.matchAll(/src="(\/images\/(?:editorial|tenant-demo-photos)\/[^" ]+)"/g)].map(m=>m[1]);assert.equal(images.length,3);for(const src of images){assert.ok(!photos.has(src),"duplicate demo image "+src);photos.add(src);}
   navs.add(demo.match(/<nav[^>]*>(.*?)<\/nav>/)?.[1]);
   assert.doesNotMatch(demo,/href="tel:|\/sites\/|sample-picture" role=/);
   const blank={...defaultSiteContent("نام برند واقعی"),template:id,theme,effect};
   assert.equal(blank.catalog.length,0); assert.equal(blank.gallery.length,0); assert.equal(blank.locales.fa.description,"");
   const stored=normalizeTenantSiteDraftInput(tenantSiteDraftInput(blank)); const html=renderTenantSiteHtml(tenantSiteView(stored,"fa"),"");
   assert.doesNotMatch(html,/کسب‌وکار خیالی|\/images\/editorial\/|تماس واقعی فعال نیست/); assert.ok(!html.includes(sample.locales.fa.name));
 }
 assert.equal(brands.size,9);assert.equal(photos.size,27);assert.equal(navs.size,9);assert.equal(new Set(tenantSiteTemplates.map(t=>t.theme)).size,9);
});


test("Three user-supplied exact color palettes are available and assigned to distinct Persian demos",async()=>{
 const {tenantDemoContent,renderTenantDemoHtml}=await import("../lib/tenant-site-demos.ts");
 const expected=[["curtain","flamingo","#FAC7E1","#004AFD","#A5467C"],["designer","sand-mocha","#F0E5DB","#474329","#FC75B4"],["flooring","egyptian","#03203D","#639CC5","#EB2F33"]];
 const luminance=hex=>{const values=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);return values[0]*0.2126+values[1]*0.7152+values[2]*0.0722;};
 const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
 for(const [template,id,ground,accent,secondary] of expected){
  const palette=tenantSiteThemes.find(p=>p.id===id);
  assert.deepEqual([palette.colors.background,palette.colors.accent,palette.colors.secondary],[ground,accent,secondary]);
  assert.ok(contrast(palette.colors.ink,palette.colors.background)>=4.5);
  assert.ok(contrast(palette.colors.ink,palette.colors.panel)>=4.5);
  assert.ok(contrast(palette.colors.accent,palette.colors.background)>=3);
  assert.ok(contrast(palette.colors.accent,palette.colors.panel)>=3);
  assert.equal(tenantDemoContent(template).theme,id);
  const html=renderTenantDemoHtml(template);
  for(const [name,value] of [["ground",ground],["accent",accent],["secondary",secondary]])assert.ok(html.includes("--"+name+":"+value));
  const roleCss={curtain:"background:linear-gradient(130deg,var(--ground) 0%,var(--ground) 24%,var(--secondary) 92%)",designer:".template-designer header{background:var(--accent);color:var(--ground)",flooring:".template-flooring #contact{background:var(--accent);color:var(--ground)"};
  assert.ok(html.includes(roleCss[template]),"Reference palette must render a substantial colored region");
  assert.doesNotMatch(html.replace(/<style>[\s\S]*?<\/style>/g,""),/#[0-9a-f]{6}\b/i,"Hex swatches must not appear in customer-facing content");
  const buttonColors=id==="flamingo"?["#FFFFFF",accent]:id==="sand-mocha"?[palette.colors.ink,secondary]:["#05080B",secondary];
  assert.ok(contrast(...buttonColors)>=4.5,"Filled CTA text must have readable contrast");
 }
 for(const id of ["warm","studio","dark","neutral","blush","fuchsia","matcha","terracotta","black"])assert.ok(tenantSiteThemes.some(p=>p.id===id));
});

test("All palettes and effects persist per tenant, render the selected CSS colors, and do not seed example content",async()=>{
 const {db}=fixture();const {renderTenantDemoHtml}=await import("../lib/tenant-site-demos.ts");
 for(const {id:template} of tenantSiteTemplates){for(const palette of tenantSiteThemes){for(const effect of tenantSiteEffects){
  const name="واقعی "+template;const owner={...defaultSiteContent(name),template,theme:palette.id,effect:effect.id};
  await saveTenantSiteDraft(db,1,normalizeTenantSiteDraftInput(tenantSiteDraftInput(owner)));
  const saved=(await read(db,1,defaultSiteContent("الف"))).content;
  assert.equal(saved.theme,palette.id);assert.equal(saved.template,template);assert.equal(saved.effect,effect.id);
  const html=renderTenantSiteHtml(tenantSiteView(saved,"fa"),"tenant-a",true);
  assert.ok(html.includes(`template-${template} effect-${effect.id}`));assert.ok(html.includes(palette.colors.background));assert.ok(html.includes(palette.colors.accent));
  assert.doesNotMatch(html,/کسب‌وکار خیالی|\/images\/editorial\/|<img /);
  assert.ok(renderTenantDemoHtml(template,palette.id,effect.id).includes(palette.colors.background));
  const other=(await read(db,2,defaultSiteContent("ب"))).content;assert.equal(other.theme,"warm");assert.equal(other.template,"local");assert.equal(other.effect,"normal");
 }}}
});
test("Subscription marketing routes have distinct intent and copy; no tenant routes or pricing commitments",async()=>{
 const {subscriptionWebsitePath,websiteIndustries,subscriptionWebsiteFaq}=await import("../lib/subscription-website-seo.ts");
 assert.equal(subscriptionWebsitePath,"/for-business/subscription-website");
 assert.equal(new Set(websiteIndustries.map(i=>i.slug)).size,websiteIndustries.length);
 assert.equal(new Set(websiteIndustries.map(i=>i.title)).size,websiteIndustries.length);
 for(const industry of websiteIndustries){assert.ok(industry.intro.length>100);assert.ok(industry.sections.every(s=>s.body.length>80));assert.equal(industry.faq.length,2);assert.ok(industry.templates.every(id=>tenantSiteTemplates.some(t=>t.id===id)));}
 assert.ok(subscriptionWebsiteFaq.some(i=>i.q.includes("سایت اشتراکی")&&i.a.includes("خیر")));
 assert.match(readFileSync(new URL("../app/sitemap.ts",import.meta.url),"utf8"),/websiteIndustries\.map/);
 assert.match(readFileSync(new URL("../components/Header.tsx",import.meta.url),"utf8"),/راهنمای سایت اشتراکی دکوراسیون/);
});

test("Customer-selected address, strict subdomain and safe named hyperlink",async()=>{
 const {tenantAddressSlug,tenantAddressUrl,tenantSlugFromHost,tenantLinkPayload}=await import("../lib/tenant-site-address.ts");
 assert.equal(tenantAddressUrl("arya"),"https://arya.khonenama.ir");
 for(const bad of ["a","www","PAYMENT","payment","sms","send","rsend","d42507bf5dd89186132f7fef47c7eb08","-a","a-","a.b","a/b","a".repeat(64),"xn--test","https://x.com","آریا"]){
  assert.equal(tenantAddressSlug(bad),false);assert.equal(normalizeTenantSiteDraftInput({...content(),addressSlug:bad}),null);
 }
 for(const bad of ["a.b.khonenama.ir","arya.khonenama.ir.evil.com","sms.khonenama.ir","khonenama.ir","evil.com"])assert.equal(tenantSlugFromHost(bad),null);
 assert.equal(tenantSlugFromHost("arya.khonenama.ir"),"arya");
 const payload=tenantLinkPayload('پرده <آریا> & "خوب"',"arya");
 assert.equal(payload.text,'پرده <آریا> & "خوب"\nhttps://arya.khonenama.ir');assert.equal(payload.html,'<a href="https://arya.khonenama.ir">پرده &lt;آریا&gt; &amp; &quot;خوب&quot;</a>');
 assert.equal(tenantLinkPayload("نمونه","javascript:alert(1)"),null);
 assert.equal(normalizeTenantSiteDraftInput({...content(),addressSlug:"arya"}).addressSlug,"arya");
});
test("Owner-approved exact address is reserved atomically; duplicate, foreign host, wrong paths and unapproved requests rejected",async()=>{
 const {routeTenantSubdomain}=await import("../lib/server/tenant-site-subdomain.ts");
 const {db,sqlite}=fixture();sqlite.exec("ALTER TABLE businesses ADD COLUMN slug TEXT;");
 for(const m of ["0027_tenant_presence_requests.sql","0028_tenant_website_drafts.sql","0029_tenant_website_publications.sql","0031_tenant_website_lifecycle.sql","0032_tenant_address_reservation.sql"])migration(sqlite,m);
 await saveTenantPresence(db,1,"website");await saveTenantPresence(db,2,"both");
 await saveTenantSiteDraft(db,1,{...content("A"),addressSlug:"arya"});await saveTenantSiteDraft(db,2,{...content("B"),addressSlug:"arya"});
 const time=new Date(),req=(body)=>new Request("https://khonenama.ir/api/test",body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:undefined);
 const owner=(id,body)=>ownerLifecycleResponse(req(body),"fixture",async()=>id?{db,businessId:id}:null,time);
 const op=(body)=>operatorLifecycleResponse(req(body),"fixture",db,true,time);
 const a=await (await owner(1)).json(),b=await (await owner(2)).json();
 const submission=(d)=>({action:"submit",confirmed:true,revision:d.revision});
 const [one,two]=await Promise.all([owner(1,submission(a)),owner(2,submission(b))]);
 assert.deepEqual([one.status,two.status].sort(),[200,409]);
 const winner=one.status===200?1:2,loser=winner===1?2:1,revision=winner===1?a.revision:b.revision;
 const env={DB:db,TENANT_WEBSITE_WORKFLOW:"fixture",TENANT_WEBSITE_PUBLIC_RENDERING:"enabled"};
 const get=(url,e=env)=>routeTenantSubdomain(new Request(url),e);
 assert.equal((await get("https://arya.khonenama.ir/")).status,404);
 assert.equal((await op({action:"approve",businessId:winner,revision})).status,200);
 assert.equal((await get("https://arya.khonenama.ir/",{DB:db})).status,404);
 assert.equal((await get("https://arya.khonenama.ir/admin")).status,404);
 assert.equal((await get("https://arya.other.khonenama.ir/")).status,404);
 assert.equal((await get("http://arya.khonenama.ir/")).status,404);
 assert.equal(await get("https://sms.khonenama.ir/"),null);
 assert.equal(await get("https://payment.khonenama.ir/"),null);
 const page=await get("https://arya.khonenama.ir/");
 assert.equal(page.status,200);assert.equal(page.headers.get("x-robots-tag"),"noindex, nofollow");
 assert.match(await page.text(),new RegExp(winner===1?"A FA":"B FA"));
 assert.equal((await owner(loser,submission(winner===1?b:a))).status,409);
 await saveTenantSiteDraft(db,winner,{...content("Changed"),addressSlug:"other-name"});
 const change=await (await owner(winner)).json();
 assert.equal((await owner(winner,submission(change))).status,409);
 assert.equal((await owner(winner,{action:"revoke"})).status,200);
 assert.equal((await get("https://arya.khonenama.ir/")).status,404);
});

test("Canonical image upload decodes all pixels and rejects non-raster payloads",async()=>{
 const original=png();
 const normalized=await canonicalTenantImage(original,"image/png");
 assert.ok(normalized);assert.ok(validTenantImage(normalized,"image/png"));
 assert.equal(await canonicalTenantImage(original,"image/jpeg"),null);
 assert.equal(await canonicalTenantImage(original.subarray(0,original.length-2),"image/png"),null);
 assert.equal(await canonicalTenantImage(new Uint8Array(MAX_IMAGE_BYTES+1),"image/png"),null);
});

test("Concurrent tabs cannot overwrite another owner draft revision",async()=>{
 const {db,sqlite}=fixture();migration(sqlite,"0028_tenant_website_drafts.sql");
 const first=await saveTenantSiteDraftVersion(db,1,defaultSiteContent("نام اول"),null);
 assert.ok(first);assert.equal(await saveTenantSiteDraftVersion(db,1,defaultSiteContent("نام دوم"),null),null);
 const next=await saveTenantSiteDraftVersion(db,1,defaultSiteContent("نام دوم"),first.updatedAt);
 assert.ok(next);assert.notEqual(first.updatedAt,next.updatedAt);
 assert.equal(await saveTenantSiteDraftVersion(db,1,defaultSiteContent("نام قدیمی"),first.updatedAt),null);
 assert.equal((await read(db,1,defaultSiteContent("نام"))).content.locales.fa.name,"نام دوم");
});

test("Separate website payment: explicit flag and tariff, exact approved reservation, verified callback, idempotent term and tenant isolation",async()=>{
 const {websiteBillingResponse,verifyWebsiteCheckout,activeWebsitePaidUntil}=await import("../lib/server/tenant-site-billing.ts");
 const {db,sqlite}=fixture();sqlite.exec("ALTER TABLE businesses ADD COLUMN slug TEXT; CREATE TABLE billing_receipts(provider TEXT, reference TEXT, PRIMARY KEY(provider,reference));");
 for(const m of ["0027_tenant_presence_requests.sql","0028_tenant_website_drafts.sql","0029_tenant_website_publications.sql","0031_tenant_website_lifecycle.sql","0032_tenant_address_reservation.sql","0033_tenant_website_billing.sql","0034_tenant_website_hardening.sql"])migration(sqlite,m);
 await saveTenantPresence(db,1,"website");await saveTenantPresence(db,2,"both");
 await saveTenantSiteDraft(db,1,{...content("Paid A"),addressSlug:"tenant-a"});
 const now=new Date(Date.now()+5000),settings={TENANT_WEBSITE_WORKFLOW:"paid",TENANT_WEBSITE_PAYMENTS:"enabled"};
 const request=(body)=>new Request("https://khonenama.ir/api/test",body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:undefined);
 const owner=(id,body)=>ownerLifecycleResponse(request(body),"paid",async()=>id?{db,businessId:id}:null,now);
 const op=(body)=>operatorLifecycleResponse(request(body),"paid",db,true,now);
 const rev=(await (await owner(1)).json()).revision;
 assert.equal((await owner(1,{action:"submit",confirmed:true,revision:rev})).status,200);
 assert.equal((await op({action:"approve",businessId:1,revision:rev})).status,200);
 assert.equal((await (await owner(1)).json()).entitlement.status,"awaiting_payment");
 assert.equal(await resolve(db,{now,billingRequired:true}),null);
 let requestCount=0,verifyCount=0,callback="",auth="";
 const provider={code:"zarinpal",request:async(input)=>{assert.equal(input.amountRial,1234500);requestCount++;callback=input.callbackUrl;auth="A"+String(requestCount).repeat(35);return{authority:auth,url:"https://www.zarinpal.com/pg/StartPay/"+auth};},verify:async(authority,amount)=>{assert.equal(authority,auth);assert.equal(amount,1234500);verifyCount++;return{verified:true,reference:String(9000+requestCount),code:"100"};}};
 const bill=(id,body,flags=settings)=>websiteBillingResponse(request(body),flags,provider,async()=>id?{db,businessId:id}:null,now);
 assert.equal((await bill(null)).status,403);
 assert.equal((await (await bill(1)).json()).quote.reason,"PRICE_NOT_CONFIGURED");
 assert.equal(sqlite.prepare("SELECT count(*) n FROM tenant_website_orders").get().n,0);
 sqlite.prepare("INSERT INTO tenant_website_offer VALUES(1,123450,30,1)").run();
 assert.equal((await (await bill(1,null,{})).json()).quote.reason,"PAYMENTS_DISABLED");
 const quote=(await (await bill(1)).json()).quote;
 assert.equal(quote.available,true);assert.equal(quote.slug,"tenant-a");
 const order={amountToman:quote.amountToman,durationDays:quote.durationDays,slug:quote.slug,revision:quote.revision,requestKey:crypto.randomUUID()};
 assert.equal((await bill(2,order)).status,409);
 assert.equal((await bill(1,{...order,amountToman:1})).status,409);assert.equal(requestCount,0);
 assert.equal((await bill(1,order)).status,201);assert.equal(requestCount,1);
 assert.equal((await bill(1,order)).status,200);assert.equal(requestCount,1);
 assert.equal((await bill(1,{...order,requestKey:crypto.randomUUID()})).status,409);
 const q=new URL(callback).searchParams,id=q.get("order"),token=q.get("token");
 assert.equal((await bill(2,{action:"reconcile",orderId:id})).status,404);
 assert.equal(await verifyWebsiteCheckout(db,id,"a".repeat(64),auth,provider,now),"invalid");assert.equal(verifyCount,0);
 assert.equal(await resolve(db,{now,billingRequired:true}),null);
 assert.equal(await verifyWebsiteCheckout(db,id,token,auth,provider,now),"paid");
 assert.equal(verifyCount,1);
 const until=await activeWebsitePaidUntil(db,1,now.toISOString());
 assert.equal(Date.parse(until),now.getTime()+30*86400000);
 assert.equal(await activeWebsitePaidUntil(db,2,now.toISOString()),null);
 assert.equal(await verifyWebsiteCheckout(db,id,token,auth,provider,now),"paid");assert.equal(verifyCount,1);
 assert.equal(await activeWebsitePaidUntil(db,1,now.toISOString()),until);
 assert.equal((await (await owner(1)).json()).entitlement.status,"paid_active");
 assert.equal((await resolve(db,{now,billingRequired:true})).localized.name,"Paid A FA");
 assert.equal(await resolve(db,{slug:"tenant-b",now,billingRequired:true}),null);
 await saveTenantSiteDraft(db,1,{...content("Paid edit"),addressSlug:"tenant-a"});
 const newer=(await (await owner(1)).json()).revision;
 assert.equal((await owner(1,{action:"publish",confirmed:true,revision:newer})).status,200);
 assert.equal((await resolve(db,{now,billingRequired:true})).localized.name,"Paid edit FA");
 assert.equal(await activeWebsitePaidUntil(db,1,now.toISOString()),until);
 assert.equal((await bill(1,{...order,requestKey:crypto.randomUUID()})).status,201);
 const q2=new URL(callback).searchParams;
 assert.equal(await verifyWebsiteCheckout(db,q2.get("order"),q2.get("token"),auth,provider,now),"paid");
 assert.equal(Date.parse(await activeWebsitePaidUntil(db,1,now.toISOString())),now.getTime()+60*86400000);
 assert.equal(await resolve(db,{now:new Date(now.getTime()+61*86400000),billingRequired:true}),null);
 const later=new Date(now.getTime()+61*86400000),lateBill=body=>websiteBillingResponse(request(body),settings,provider,async()=>({db,businessId:1}),later);
 const laterQuote=(await (await lateBill()).json()).quote;assert.equal(laterQuote.available,true);
 assert.equal((await lateBill({...order,requestKey:crypto.randomUUID()})).status,201);
 const q3=new URL(callback).searchParams;assert.equal(await verifyWebsiteCheckout(db,q3.get("order"),q3.get("token"),auth,provider,later),"paid");
 assert.equal(Date.parse(await activeWebsitePaidUntil(db,1,later.toISOString())),later.getTime()+30*86400000);
 assert.equal((await resolve(db,{now:later,billingRequired:true})).localized.name,"Paid edit FA");
 assert.equal((await ownerLifecycleResponse(request({action:"revoke"}),"paid",async()=>({db,businessId:1}),later)).status,200);
 assert.equal(await resolve(db,{now:later,billingRequired:true}),null);
});

test("Uploaded owner logo and product pictures never accept external or another tenant's references; unused bytes can be removed safely",async()=>{
 const {db,sqlite}=fixture();for(const m of ["0027_tenant_presence_requests.sql","0028_tenant_website_drafts.sql","0029_tenant_website_publications.sql","0030_tenant_website_media.sql","0031_tenant_website_lifecycle.sql"])migration(sqlite,m);
 const a=await saveTenantImage(db,1,png(110),"image/png"),b=await saveTenantImage(db,1,png(120),"image/png"),foreign=await saveTenantImage(db,2,png(130),"image/png");
 const site={...content(),logoId:a,catalog:[{...catalogInput("پرده"),imageId:a}],gallery:[{id:a,alt:"لوگو و محصول"}]};
 assert.ok(normalizeTenantSiteDraftInput(site));
 assert.equal(normalizeTenantSiteDraftInput({...site,logoId:foreign}),null);
 assert.equal(normalizeTenantSiteDraftInput({...site,catalog:[{...site.catalog[0],imageId:foreign}]}),null);
 assert.equal(normalizeTenantSiteDraftInput({...site,logoId:"https://other.invalid/image"}),null);
 const stamped=stampTenantCatalog(normalizeTenantSiteDraftInput(site),content(),new Date().toISOString());
 const draft=await saveTenantSiteDraftVersion(db,1,stamped,null);
 assert.ok(draft);assert.match(renderTenantSiteHtml(tenantSiteView(stamped,"fa"),"tenant-a"),/tenant-brand-logo.*\/sites\/tenant-a\/fa\/media\//);
 assert.match(renderTenantSiteHtml(tenantSiteView(stamped,"fa"),"tenant-a"),/catalog-picture/);
 const req=(id,method="DELETE")=>new Request("https://khonenama.ir/api/me/business/website-media/"+id,{method});
 const library=(owner,id,method)=>tenantPrivateMediaLibrary(req(id,method),async()=>owner?{db,businessId:owner}:null,id);
 assert.equal((await library(null,b)).status,403);
 assert.equal((await library(2,b)).status,409);
 assert.equal((await library(1,a)).status,409);
 assert.equal((await library(1,b)).status,200);
 assert.equal(await readTenantImage(db,1,b),null);assert.ok(await readTenantImage(db,2,foreign));
 assert.equal((await library(1,"","GET")).status,200);
 const erased={...site,gallery:[{id:b,alt:"پاک شده"}],logoId:b,catalog:[{...site.catalog[0],imageId:b}]};
 const missing=stampTenantCatalog(normalizeTenantSiteDraftInput(erased),stamped,new Date().toISOString());
 assert.equal(await saveTenantSiteDraftVersion(db,1,missing,draft.updatedAt),null);
});

test("Tenant owner limits are atomic per action and minute, cannot consume another tenant quota, and short-circuit costly work",async()=>{
 const {consumeTenantAction,withTenantAction}=await import("../lib/server/tenant-site-limits.ts");
 const {db,sqlite}=fixture();
 for(const m of ["0029_tenant_website_publications.sql","0027_tenant_presence_requests.sql","0031_tenant_website_lifecycle.sql","0033_tenant_website_billing.sql","0034_tenant_website_hardening.sql"])migration(sqlite,m);
 const now=new Date(Date.now()-120000);
 const all=await Promise.all(Array.from({length:10},()=>consumeTenantAction(db,1,"media-upload",now)));
 assert.equal(all.filter(Boolean).length,6);
 assert.equal(await consumeTenantAction(db,2,"media-upload",now),true);
 assert.equal(await consumeTenantAction(db,1,"draft-write",now),true);
 assert.equal(await consumeTenantAction(db,1,"media-upload",new Date(now.getTime()+60000)),true);
 assert.equal(await consumeTenantAction(db,1,"media-upload",now),false);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM tenant_website_action_limits").get().n,3);
 let executed=0;const owner=async()=>({db,businessId:1}),req=new Request("https://khonenama.ir/api/test",{method:"POST"}),handler=async()=>{executed++;return Response.json({ok:true});};
 for(let i=0;i<6;i++)assert.equal((await withTenantAction(req,owner,"media-upload",handler)).status,200);
 const limited=await withTenantAction(req,owner,"media-upload",handler);assert.equal(limited.status,429);assert.equal(limited.headers.get("retry-after"),"60");assert.equal(executed,6);
 assert.equal((await withTenantAction(req,async()=>null,"media-upload",handler)).status,403);assert.equal(executed,6);
});
test("Only provisional expired reservations without orders or entitlements release; review and owner content remain",async()=>{
 const {releaseStaleTenantReservation}=await import("../lib/server/tenant-site-reservation.ts");
 const {db,sqlite}=fixture();sqlite.exec("ALTER TABLE businesses ADD COLUMN slug TEXT");
 for(const m of ["0027_tenant_presence_requests.sql","0028_tenant_website_drafts.sql","0029_tenant_website_publications.sql","0031_tenant_website_lifecycle.sql","0032_tenant_address_reservation.sql","0033_tenant_website_billing.sql","0034_tenant_website_hardening.sql"])migration(sqlite,m);
 const old="2026-12-01T00:00:00.000Z",expires="2026-12-08T00:00:00.000Z",now=new Date("2026-12-29T08:00:10.000Z");
 await saveTenantPresence(db,1,"website");await saveTenantPresence(db,2,"website");await saveTenantSiteDraft(db,1,{...content("Private A"),addressSlug:"tenant-a"});await saveTenantSiteDraft(db,2,{...content("Private B"),addressSlug:"tenant-b"});
 const review=sqlite.prepare("INSERT INTO tenant_website_reviews(business_id,revision,snapshot_json,draft_updated_at,owner_approved_at,status,slug) VALUES(?,?,?,?,?,?,?)");
 review.run(1,"a".repeat(64),JSON.stringify(content("A")),old,old,"pending","tenant-a");
 await releaseStaleTenantReservation(db,2,"tenant-a","paid",now);
 assert.equal(sqlite.prepare("SELECT status FROM tenant_website_reviews WHERE business_id=1").get().status,"withdrawn");
 sqlite.exec("UPDATE tenant_website_reviews SET status='approved' WHERE business_id=1");grant(sqlite,1,"tenant-a",content("A"),old,old,expires);
 await releaseStaleTenantReservation(db,2,"tenant-a","paid",now);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM tenant_website_publications WHERE business_id=1").get().n,0);
 assert.equal(sqlite.prepare("SELECT status FROM tenant_website_reviews WHERE business_id=1").get().status,"withdrawn");
 assert.equal((await read(db,1,defaultSiteContent("نام"))).content.addressSlug,"tenant-a");
 review.run(2,"b".repeat(64),JSON.stringify(content("B")),old,old,"approved","tenant-b");grant(sqlite,2,"tenant-b",content("B"),old,old,expires);
 sqlite.prepare("INSERT INTO tenant_website_orders(id,business_id,slug,revision,request_key,amount_toman,duration_days,callback_hash,provider,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)").run("order-b",2,"tenant-b","b".repeat(64),"request-b",100,30,"hash","zarinpal","created",old);
 await releaseStaleTenantReservation(db,1,"tenant-b","paid",now);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM tenant_website_publications WHERE business_id=2").get().n,1);
 assert.equal(sqlite.prepare("SELECT count(*) n FROM tenant_website_orders").get().n,1);
 assert.equal((await read(db,2,defaultSiteContent("نام"))).content.addressSlug,"tenant-b");
});

test("Pending provider verification is coalesced without reflecting a false success or losing the retry",async()=>{
 const {verifyWebsiteCheckout,activeWebsitePaidUntil}=await import("../lib/server/tenant-site-billing.ts");
 const {db,sqlite}=fixture();sqlite.exec("CREATE TABLE billing_receipts(provider TEXT, reference TEXT, PRIMARY KEY(provider,reference));");
 for(const m of ["0027_tenant_presence_requests.sql","0029_tenant_website_publications.sql","0031_tenant_website_lifecycle.sql","0033_tenant_website_billing.sql","0034_tenant_website_hardening.sql"])migration(sqlite,m);
 const order=crypto.randomUUID(),token="a".repeat(64),authority="A"+"b".repeat(35),now=new Date(),hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,"0")).join("");
 sqlite.prepare("INSERT INTO tenant_website_orders(id,business_id,slug,revision,request_key,amount_toman,duration_days,callback_hash,provider,status,authority,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run(order,1,"tenant-a","a".repeat(64),crypto.randomUUID(),100,30,hash,"zarinpal","redirected",authority,now.toISOString());
 let calls=0;const provider={code:"zarinpal",verify:async()=>{calls++;return calls===1?{verified:false}:{verified:true,reference:"991123",code:"100"};}};
 assert.equal(await verifyWebsiteCheckout(db,order,token,authority,provider,now),"pending");
 assert.equal(await verifyWebsiteCheckout(db,order,token,authority,provider,new Date(now.getTime()+1000)),"pending");assert.equal(calls,1);
 assert.equal(await activeWebsitePaidUntil(db,1,now.toISOString()),null);
 const retry=new Date(now.getTime()+11000);
 assert.equal(await verifyWebsiteCheckout(db,order,token,authority,provider,retry),"paid");assert.equal(calls,2);
 assert.equal(Date.parse(await activeWebsitePaidUntil(db,1,retry.toISOString())),retry.getTime()+30*86400000);
});
