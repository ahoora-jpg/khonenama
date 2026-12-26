import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function load(file,require){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,require,console});return exports;}
const taxonomy=load('lib/business-taxonomy.ts');
const catalog=load('lib/service-catalog.ts',name=>name==='./business-taxonomy'?taxonomy:undefined);
test('Every service has a unique destination and canonical lookup',()=>{const urls=catalog.serviceCatalog.map(catalog.servicePath);assert.equal(new Set(urls).size,new Set(catalog.serviceCatalog.map(item=>item.name)).size);for(const item of catalog.serviceCatalog)assert.equal(catalog.findService(item.category,catalog.serviceSlug(item.name))?.name,item.name);for(const item of catalog.serviceCatalog) assert.equal(catalog.findService(item.category,encodeURIComponent(catalog.serviceSlug(item.name)))?.name,item.name);assert.equal(catalog.findService('curtain','%'),undefined);assert.equal(catalog.findService('curtain','unknown'),undefined);});
test('Service sitemap requires exact selection and published complete unpaused booths',async()=>{
 const sql=new DatabaseSync(':memory:');sql.exec(`CREATE TABLE businesses(id INTEGER,slug TEXT,name TEXT,description TEXT,city TEXT,status TEXT);CREATE TABLE categories(id INTEGER,slug TEXT);CREATE TABLE services(id INTEGER,name TEXT);CREATE TABLE business_categories(business_id INTEGER,category_id INTEGER);CREATE TABLE business_services(business_id INTEGER,service_id INTEGER);CREATE TABLE business_service_areas(business_id INTEGER);CREATE TABLE business_visibility_controls(business_id INTEGER PRIMARY KEY,owner_paused INTEGER,updated_at TEXT);INSERT INTO categories VALUES(1,'curtain');INSERT INTO services VALUES(1,'میل‌پرده'),(2,'گیره پرده');`);
 const db={prepare(query){let args=[];return{bind(...x){args=x;return this},async all(){return{results:sql.prepare(query).all(...args)}},async run(){return sql.prepare(query).run(...args)}}}};
 const m=load('lib/server/service-sitemap.ts',name=>name==='cloudflare:workers'?{env:{DB:db}}:catalog);
 function add(id,status='published',service=1){sql.prepare('INSERT INTO businesses VALUES(?,?,?,?,?,?)').run(id,'offline-'+id,'Offline fixture','A sufficiently complete offline fixture','Test city',status);sql.prepare('INSERT INTO business_categories VALUES(?,1)').run(id);sql.prepare('INSERT INTO business_services VALUES(?,?)').run(id,service);sql.prepare('INSERT INTO business_service_areas VALUES(?)').run(id);}
 add(1);add(2);add(3,'pending');add(4,'published',2);assert.equal((await m.listServiceSitemapEntries()).length,0);
 sql.exec("UPDATE businesses SET status='published' WHERE id=3");let entries=await m.listServiceSitemapEntries();assert.equal(entries.length,1);assert.ok(entries[0].url.endsWith(encodeURIComponent('میل-پرده')));
 // The service keeps its canonical category even when its owners also have an unrelated category.
 sql.exec("INSERT INTO categories VALUES(2,'wallpaper'); UPDATE business_categories SET category_id=2; INSERT INTO business_categories SELECT id,1 FROM businesses");
 entries=await m.listServiceSitemapEntries();assert.equal(entries.length,1);assert.ok(entries[0].url.includes('/services/curtain/'));
 sql.exec('INSERT INTO business_visibility_controls VALUES(3,1,NULL)');assert.equal((await m.listServiceSitemapEntries()).length,0);
 sql.exec('DELETE FROM business_visibility_controls; DELETE FROM business_service_areas WHERE business_id=3');assert.equal((await m.listServiceSitemapEntries()).length,0);sql.close();
});
test('Public listing uses an exact selected service rather than profile text matching',()=>{const src=fs.readFileSync('lib/server/public-businesses.ts','utf8');assert.ok(src.includes('ss.name = ?'));assert.ok(src.includes('binds.push(options.serviceName)'));});

test('All registration services have searchable destinations including minimalist curtains',()=>{for(const category of taxonomy.BUSINESS_CATEGORIES)for(const name of category.services)assert.ok(catalog.serviceCatalog.some(item=>item.category===category.slug&&item.name===name));assert.equal(catalog.serviceCatalog.find(item=>item.name==='پرده مینیمال').guide,'minimalist-curtain-guide');});


test('Canonical directory links ignore unknown services and collapse duplicate aliases',()=>{
 const links=catalog.selectedServiceLinks('wallpaper',['گیره پرده','میل‌پرده','میل‌پرده','unknown service'],12);
 assert.deepEqual(JSON.parse(JSON.stringify(links.map(x=>x.name))),['گیره پرده','میل‌پرده']);
 for(const link of links)assert.equal(link.href,catalog.servicePath(catalog.serviceCatalog.find(x=>x.name===link.name)));
 for(const category of taxonomy.BUSINESS_CATEGORIES)for(const link of catalog.selectedServiceLinks(category.slug,category.services,12)){
  const [,,categorySlug,slug]=link.href.split('/');
  assert.equal(catalog.servicePath(catalog.findService(categorySlug,slug)),link.href);
 }
 assert.equal(catalog.selectedServiceLinks('curtain',['گیره پرده','میل‌پرده'],1).length,1);
});
test('Directory metadata describes the rendered verified dataset without offers or fake ratings',()=>{
 const {buildServiceDirectorySeo}=load('lib/service-discovery-seo.ts',name=>name==='./service-catalog'?catalog:undefined);
 const entry=catalog.serviceCatalog.find(item=>item.name==='میل‌پرده');
 const businesses=[{slug:'real-a',name:'A'},{slug:'real-b',name:'B'},{slug:'real-c',name:'C'}];
 for(const below of [[],businesses.slice(0,2)]){const seo=buildServiceDirectorySeo(entry,'پرده',below);assert.equal(seo.indexable,false);assert.equal(seo.directory,null);assert.equal(seo.breadcrumb.itemListElement[2].item,seo.pageUrl);}
 const seo=buildServiceDirectorySeo(entry,'پرده',businesses);
 assert.equal(seo.indexable,true);assert.equal(seo.directory['@type'],'CollectionPage');
 assert.equal(seo.directory.mainEntity.numberOfItems,businesses.length);
 assert.deepEqual(JSON.parse(JSON.stringify(seo.directory.mainEntity.itemListElement.map(x=>x.url))),businesses.map(b=>'https://khonenama.ir/business/'+b.slug));
 assert.doesNotMatch(JSON.stringify(seo.directory),/Offer|AggregateRating|LocalBusiness/);
 assert.equal(seo.path,catalog.servicePath(entry));
});
test('Booth local links target only pre-existing indexable route and matching actual city',()=>{
 const m=load('lib/national-discovery.ts');
 assert.equal(m.nationalDiscoveryForBusiness(' اصفهان ','carpet').href,'/discover/isfahan/carpet');
 assert.equal(m.nationalDiscoveryForBusiness('قم','carpet'),null);
 assert.equal(m.nationalDiscoveryForBusiness('تهران','wallpaper'),null);
 assert.equal(m.nationalDiscoveryForBusiness('اصفهان',null),null);
});

test('Three grounded local-category editorial routes have unique decision guidance, canonical city links and explicit dates',()=>{
 const m=load('lib/national-discovery.ts');
 const routes=[['tehran','تهران','flooring'],['qom','قم','interior-design'],['mashhad','مشهد','interior-design']];
 const intros=new Set(), notes=new Set();
 for(const [city,cityName,category] of routes){
  const route=m.NATIONAL_DISCOVERY_INDEXABLE_ROUTES.find(x=>x.citySlug===city && x.categorySlug===category);
  assert.ok(route);
  assert.equal(route.modifiedAt,'2026-12-27');
  assert.equal(m.nationalDiscoveryForBusiness(cityName,category).href,m.nationalDiscoveryPath(city,category));
  const editorial=m.getNationalLocalEditorial(city,category);
  assert.ok(editorial.intro.includes(cityName));
  assert.equal(editorial.checklist.length,3);
  assert.ok(editorial.checklist.every(x=>x.length>70));
  assert.equal(editorial.guideSlugs.length,3);
  intros.add(editorial.intro);
  for(const item of editorial.checklist)notes.add(item);
 }
 assert.equal(intros.size,3);
 assert.equal(notes.size,9);
 assert.equal(m.getNationalLocalEditorial('qom','flooring'),null);
 assert.equal(m.isIndexableNationalDiscoveryRoute('qom','flooring'),false);
 assert.equal(m.isIndexableNationalDiscoveryRoute('tehran','wallpaper'),false);
 const page=fs.readFileSync('app/discover/[city]/[category]/page.tsx','utf8');
 assert.ok(page.includes('localEditorial.checklist.map'));
 assert.ok(page.includes('localEditorial.guideSlugs.map'));
 assert.ok(fs.readFileSync('app/sitemap.ts','utf8').includes('page.modifiedAt ?? nationalDiscoveryPublicationDate'));
});
