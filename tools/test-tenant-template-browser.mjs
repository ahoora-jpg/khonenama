import assert from "node:assert/strict";
import {mkdtemp,writeFile,readFile,rm,mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {createServer} from "node:http";
import {spawn,spawnSync} from "node:child_process";
import {build} from "vite";
import react from "@vitejs/plugin-react";
const root=process.cwd(),tmp=await mkdtemp(join(root,".template-test-"));
const artifacts=resolve("template-preview-artifacts");
const chrome=process.env.CHROME_BIN||["google-chrome","chromium","chromium-browser"].find(bin=>spawnSync("which",[bin]).status===0);
assert.ok(chrome,"A real Chromium browser is required for viewport QA");
let server;
try {
 await writeFile(join(tmp,"index.html"),'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body><div id="root"></div><pre id="result">pending</pre><script type="module" src="/main.tsx"></script></body></html>');
 await writeFile(join(tmp,"main.tsx"),`
import React,{useState} from "react";
import {createRoot} from "react-dom/client";
import Picker from "@/components/TenantSiteTemplatePicker";
import Editor from "@/components/TenantSiteDraftEditor";
import {defaultSiteContent,tenantSiteTemplates,tenantSiteThemes,tenantSiteEffects} from "@/lib/tenant-site-draft";
function Fixture(){const [content,setContent]=useState({...defaultSiteContent("فروشگاه نمونه آزمون"),locales:{fa:{name:"فروشگاه نمونه آزمون",headline:"محتوای اختصاصی آزمایشی",description:"داده ساختگی",services:["نصب"]}}});return <Picker content={content} disabled={false} onChange={(template,theme,effect)=>setContent(old=>({...old,template,theme,effect}))}/>;}

const ownerMode=new URL(location.href).searchParams.has("editor");
let draft={content:defaultSiteContent("فروشگاه آزمایشی"),updatedAt:null as string|null};
let editorStage="initial";let revision="",active=false,pending=false,forceConflict=false,uploads=0,publishes=0;
const mediaId="a".repeat(64),now="2026-12-29T08:00:00.000Z";
const lifecycle=()=>({ok:true,revision:revision||null,review:pending?{revision,status:"pending"}:active?{revision,status:"approved"}:null,entitlement:active?{slug:"tenant-test",starts_at:now,expires_at:"2027-01-29T08:00:00.000Z",status:"paid_active"}:null});
const originalFetch=window.fetch.bind(window);
if(ownerMode)window.fetch=async (input,opts)=>{
 const url=typeof input==="string"?input:"";
 const method=opts?.method??"GET";
 if(url==="/api/me/business/website-draft"){
   if(method==="GET")return Response.json({ok:true,draft});
   if(forceConflict||new Headers(opts?.headers).get("If-Match")!==(draft.updatedAt??"new"))return Response.json({ok:false,error:"STALE_DRAFT"},{status:409});
   const content=JSON.parse(String(opts?.body));const counter=revision?2:1;
   draft={content:{...content,catalog:content.catalog.map(item=>({...item,updatedAt:now,priceUpdatedAt:now}))},updatedAt:"2026-12-29T08:00:0"+counter+".000Z"};revision=String(counter).repeat(64);
   return Response.json({ok:true,draft});
 }
 if(url==="/api/me/business/website-media"){
   if(method==="GET")return Response.json({ok:true,images:uploads?[{id:mediaId}]:[]});
   const image=opts?.body as Blob,bytes=new Uint8Array(await image.arrayBuffer());
   if(image.type!=="image/png"||bytes[0]!==137||bytes[1]!==80)return Response.json({ok:false},{status:400});
   uploads++;return Response.json({ok:true,image:{id:mediaId,alt:decodeURIComponent(new Headers(opts?.headers).get("X-Image-Alt")||"")}});
 }
 if(url==="/api/me/business/website-billing")return Response.json({ok:true,quote:{available:false},latest:null});
 if(url==="/api/me/business/website-lifecycle"){
   if(method==="GET")return Response.json(lifecycle());
   const body=JSON.parse(String(opts?.body));if(!body.confirmed||body.revision!==revision)return Response.json({ok:false},{status:409});
   if(body.action==="submit")pending=true;else if(body.action==="publish"&&active)publishes++;else return Response.json({ok:false},{status:409});
   return Response.json(lifecycle());
 }
 return originalFetch(input,opts);
};
createRoot(document.getElementById("root")!).render(ownerMode?<Editor/>:<Fixture/>);
const wait=(ms=200)=>new Promise(r=>setTimeout(r,ms));
function check(ok:boolean,label:string){if(!ok)throw Error(label);}
async function until(predicate:()=>boolean){for(let i=0;i<(ownerMode?150:50);i++){if(predicate())return;await wait(100);}throw Error("timeout waiting for preview at "+editorStage+"; "+document.body.innerText.slice(-450));}
function button(label:string){return [...document.querySelectorAll("button")].find(b=>b.textContent?.trim()===label)!;}

async function testOwnerEditor(){
 const field=(label:string)=>[...document.querySelectorAll("label")].find(el=>el.textContent?.trim().startsWith(label))?.querySelector("input,textarea,select") as HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement;
 function fill(label:string,value:string){
   const el=field(label);check(Boolean(el),"field missing: "+label);
   const proto=el.tagName==="SELECT"?HTMLSelectElement.prototype:el.tagName==="TEXTAREA"?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
   Object.getOwnPropertyDescriptor(proto,"value")!.set!.call(el,value);
   el.dispatchEvent(new Event(el.tagName==="SELECT"?"change":"input",{bubbles:true}));
 }
 editorStage="step 1";await until(()=>Boolean(field("نام برند")));
 for(const [label,value] of [["نام برند","پرده آزمایشی"],["عنوان اصلی","پرده جدید قابل مدیریت"],["معرفی","این محتوای آزمایشی مالک است"],["خدمات","نصب"],["نشانی اختصاصی پیشنهادی","tenant-test"]]){fill(label,value);await wait();}
 const canvas=document.createElement("canvas");canvas.width=12;canvas.height=12;const ctx=canvas.getContext("2d")!;ctx.fillStyle="#113355";ctx.fillRect(0,0,12,12);
 const blob=await new Promise<Blob>(resolve=>canvas.toBlob(value=>resolve(value!),"image/png"));
 const transfer=new DataTransfer();transfer.items.add(new File([blob],"fixture.png",{type:"image/png"}));
 const file=field("انتخاب تصویر") as HTMLInputElement;file.files=transfer.files;file.dispatchEvent(new Event("change",{bubbles:true}));
 fill("توضیح کوتاه تصویر","عکس خودم");await wait();button("افزودن تصویر خصوصی").click();editorStage="step 2";await until(()=>uploads===1&&Boolean(field("لوگوی کسب‌وکار")?.querySelector('option[value="'+mediaId+'"]')));
 fill("لوگوی کسب‌وکار",mediaId);await wait();
 button("افزودن محصول یا خدمت").click();editorStage="step 3";await until(()=>Boolean(field("نام محصول یا خدمت")));
 fill("نام محصول یا خدمت","مدل پرده نمونه");await wait();fill("نحوه اعلام قیمت","fixed");editorStage="step 4";await until(()=>Boolean(field("مبلغ هر واحد")));
 fill("مبلغ هر واحد","150000");fill("واحد قیمت","هر متر");fill("تصویر محصول یا خدمت",mediaId);await wait();
 check(!button("ذخیره پیش‌نویس سایت").disabled,"valid owner data not saveable");
 button("ذخیره پیش‌نویس سایت").click();editorStage="step 5";await until(()=>draft.content.logoId===mediaId&&draft.content.catalog[0]?.imageId===mediaId);
 editorStage="step 6";await until(()=>document.body.innerText.includes("پیش‌نویس خصوصی ذخیره شد"));
 const ownerFrame=document.querySelector<HTMLIFrameElement>('iframe[title="نمای خصوصی سایت با طرح، رنگ و افکت انتخاب‌شده"]')!;
 editorStage="step 7";await until(()=>Boolean(ownerFrame.contentDocument?.querySelector(".tenant-brand-logo"))&&Boolean(ownerFrame.contentDocument?.querySelector(".catalog-picture")));
 check(ownerFrame.contentDocument!.body.innerText.includes("مدل پرده نمونه"),"catalog missing");
 const checkbox=()=>[...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find(el=>el.parentElement?.textContent?.includes("نسخه ذخیره‌شده"))!;
 editorStage="step 8";await until(()=>Boolean(checkbox()));checkbox().click();editorStage="step 9";await until(()=>!button("درخواست بررسی سایت").disabled);button("درخواست بررسی سایت").click();editorStage="step 10";await until(()=>pending&&Boolean(button("پس گرفتن درخواست"))&&!button("تازه‌سازی وضعیت").disabled);
 active=true;pending=false;button("تازه‌سازی وضعیت").click();editorStage="step 11";await until(()=>Boolean(button("انتشار تغییرات سایت")));
 fill("عنوان اصلی","عنوان تازه مالک");await wait();check(button("انتشار تغییرات سایت").disabled,"unsaved changes allowed publish");
 button("ذخیره پیش‌نویس سایت").click();editorStage="step 12";await until(()=>draft.content.locales.fa.headline==="عنوان تازه مالک");editorStage="step 13";await until(()=>!document.body.innerText.includes("ابتدا تغییرات پیش‌نویس را ذخیره کنید"));await wait(300);
 checkbox().click();editorStage="step 14";await until(()=>!button("انتشار تغییرات سایت").disabled);button("انتشار تغییرات سایت").click();editorStage="step 15";await until(()=>publishes===1);
 forceConflict=true;fill("عنوان اصلی","نسخه متعارض");await wait();button("ذخیره پیش‌نویس سایت").click();editorStage="step 16";await until(()=>document.body.innerText.includes("پنجره دیگری تغییر کرده"));
 check(draft.content.locales.fa.headline==="عنوان تازه مالک","conflict overwrote saved content");
 document.getElementById("result")!.textContent="PASS owner editor: image conversion, logo, product photo and price, save, revision, review, update, conflict";
}
(async()=>{try{
 if(ownerMode){await testOwnerEditor();return;}
 await until(()=>document.querySelectorAll("article").length===tenantSiteTemplates.length);
 let records=[];
 const frame=()=>document.querySelector<HTMLIFrameElement>('iframe[title="پیش‌نمایش خصوصی قالب"]')!;
 const initial=document.querySelector('article button[aria-pressed="true"]');
 document.querySelectorAll('article button[aria-label^="مشاهده کامل نمونه"]')[0].click();
 await until(()=>frame().contentDocument?.body?.classList.contains("template-curtain")===true);
 check(initial?.getAttribute("aria-pressed")==="true","cover preview changed owner selection");
 for(const [index,option] of tenantSiteTemplates.entries()){
   document.querySelectorAll("article button[aria-pressed]")[index].click();button("نمونه طراحی").click();
   await until(()=>frame().contentDocument?.body?.classList.contains("template-"+option.id)===true);
   for(const mode of ["موبایل","دسکتاپ"]){
    button(mode).click();await wait();
    const iframe=frame(),doc=iframe.contentDocument!,width=doc.documentElement.clientWidth,scroll=doc.documentElement.scrollWidth;
    const expected=mode==="موبایل"?360:900;
    check(iframe.clientWidth===expected&&width<=expected&&width>=expected-25,option.id+" viewport "+width+" outer "+iframe.clientWidth);
    check(scroll<=width+3,option.id+" "+mode+" overflow "+scroll+"/"+width);
    check(doc.querySelectorAll("img").length===3&&[...doc.images].every(img=>["/images/editorial/","/images/tenant-demo-photos/"].some(prefix=>img.getAttribute("src")?.startsWith(prefix))),"real demo images");
    check(doc.documentElement.lang==="fa"&&doc.documentElement.dir==="rtl",option.id+" rtl");
    check(!/#[0-9a-f]{6}\\b/i.test(doc.body.innerText),option.id+" customer preview contains visible hex");
    check(!/#[0-9a-f]{6}\\b/i.test(document.body.innerText),option.id+" picker contains visible hex");
    const styles=(selector:string)=>doc.defaultView!.getComputedStyle(doc.querySelector(selector)!);
    if(option.id==="curtain"){check(styles("#about").backgroundImage.includes("linear-gradient")&&styles("#about .call").backgroundColor==="rgb(0, 74, 253)","flamingo hierarchy");}
    if(option.id==="designer"){check(styles("header").backgroundColor==="rgb(71, 67, 41)"&&styles("#about .call").backgroundColor==="rgb(252, 117, 180)","sand/mocha hierarchy");}
    if(option.id==="flooring"){check(styles("#about h1").color==="rgb(235, 47, 51)"&&styles("#contact").backgroundColor==="rgb(99, 156, 197)"&&styles("#about .call").backgroundColor==="rgb(235, 47, 51)","Egyptian hierarchy");}

    check(document.querySelectorAll('article button[aria-pressed="true"]').length===1,option.id+" selected");
    records.push(option.id+":"+mode+":"+width+"/"+scroll);
   }
 }
 // Every layout accepts all four independent effects; premium layouts also accept every palette and keep demo preview separate from owner data.
 for(const {id} of tenantSiteTemplates){
  const index=tenantSiteTemplates.findIndex(t=>t.id===id);document.querySelectorAll("article button[aria-pressed]")[index].click();button("نمونه طراحی").click();
  await until(()=>frame().contentDocument?.body?.classList.contains("template-"+id)===true&&frame().contentDocument?.querySelector(".demo-note")!==null);
  for(const palette of (["glass","mosaic","glow"].includes(id)?tenantSiteThemes:[tenantSiteThemes.at(-1)!])){button(palette.label).click();await until(()=>frame().contentDocument?.body?.classList.contains("template-"+id)===true&&frame().contentDocument?.querySelector("style")?.textContent?.includes("--ground:"+palette.colors.background)===true);}
  for(const effect of tenantSiteEffects){button(effect.label).click();await until(()=>frame().contentDocument?.body?.classList.contains("template-"+id)===true&&frame().contentDocument?.body?.classList.contains("effect-"+effect.id)===true);}
 }
 button("دریافت این طرح، رنگ و افکت بدون محتوای نمونه").click();await until(()=>frame().contentDocument?.body?.textContent?.includes("محتوای اختصاصی آزمایشی")===true);check(frame().contentDocument!.querySelector("style")!.textContent!.includes("--ground:"+tenantSiteThemes.at(-1)!.colors.background),"palette selection not applied");check(frame().contentDocument!.body.classList.contains("effect-glow"),"effect not applied");
 button("اطلاعات خودم").click();await until(()=>frame().contentDocument?.body?.textContent?.includes("محتوای اختصاصی آزمایشی")===true);
 check(!frame().contentDocument!.body.textContent!.includes("کسب‌وکار خیالی")&&frame().contentDocument!.querySelectorAll("img").length===0,"sample leaked into tenant content");
 button("نمونه طراحی").click();document.querySelectorAll("article button[aria-pressed]")[2].click();button("نمونه طراحی").click();button(new URL(location.href).searchParams.get("view")==="desktop"?"دسکتاپ":"موبایل").click();
 await until(()=>frame().contentDocument?.body?.classList.contains("template-designer")===true);
 if(new URL(location.href).searchParams.has("view"))frame().scrollIntoView({block:"center"});
 document.getElementById("result")!.textContent="PASS "+records.join(" | ");
}catch(e){document.getElementById("result")!.textContent="FAIL "+String(e);}})();
`);
 await build({root:tmp,configFile:false,plugins:[react()],resolve:{alias:{"@":root}},build:{outDir:join(tmp,"dist"),emptyOutDir:true},logLevel:"error"});
 server=createServer(async(req,res)=>{try{const pathname=new URL(req.url||"/","http://localhost").pathname;const path=pathname.startsWith("/images/")||pathname.startsWith("/fonts/")?join(root,"public",pathname):join(tmp,"dist",pathname==="/"?"/index.html":pathname);const data=await readFile(path);res.setHeader("Content-Type",path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":path.endsWith(".webp")?"image/webp":path.endsWith(".woff2")?"font/woff2":"text/html");res.end(data);}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const url="http://127.0.0.1:"+server.address().port;
 const args=["--headless","--no-sandbox","--disable-gpu","--disable-background-networking","--disable-dev-shm-usage","--window-size=1280,1000","--virtual-time-budget=45000"];
 const run=(extra,target=url)=>new Promise((resolve,reject)=>{const child=spawn(chrome,[...args,...extra,target]);let out="",err="";const timer=setTimeout(()=>{child.kill("SIGKILL");reject(Error("browser timeout"));},60000);child.stdout.on("data",d=>out+=d);child.stderr.on("data",d=>err+=d);child.on("error",reject);child.on("exit",code=>{clearTimeout(timer);code===0?resolve(out):reject(Error(err));});});
 const dom=await run(["--dump-dom"]);
 const result=dom.match(/<pre id="result">([^<]*)<\/pre>/)?.[1]||"missing";
 console.log(result);assert.match(result,/^PASS /);
 // File decoding/canvas conversion uses native Chromium tasks, so unlike
 // CSS viewport fixtures, this workflow uses real time rather than accelerated virtual time.
 async function runOwner(){
  const target=new URL("/?editor=1",url).href,profile=join(tmp,"owner-profile");
  const child=spawn(chrome,[...args.filter(x=>!x.startsWith("--virtual-time-budget")),"--remote-debugging-port=0","--no-first-run","--user-data-dir="+profile,target]);
  let ws;
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  try{
   const endpoint=await new Promise((resolve,reject)=>{
    let err="";const timer=setTimeout(()=>reject(Error("owner browser startup timeout: "+err.slice(-400))),15000);
    child.stderr.on("data",chunk=>{err+=chunk;const match=err.match(/DevTools listening on ws:\/\/(127\.0\.0\.1:[0-9]+)/);if(match){clearTimeout(timer);resolve("http://"+match[1]);}});
    child.on("error",error=>{clearTimeout(timer);reject(error);});
    child.on("exit",code=>{clearTimeout(timer);reject(Error("owner browser exited "+code));});
   });
   let page;for(let i=0;i<30&&!page;i++){try{page=(await (await fetch(endpoint+"/json/list")).json()).find(p=>p.type==="page"&&p.url===target);}catch{}if(!page)await delay(200);}
   assert.ok(page?.webSocketDebuggerUrl,"owner fixture browser page missing");
   ws=new WebSocket(page.webSocketDebuggerUrl);
   await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("owner WebSocket timeout")),5000);ws.addEventListener("open",()=>{clearTimeout(timer);resolve();},{once:true});ws.addEventListener("error",()=>{clearTimeout(timer);reject(Error("owner WebSocket error"));},{once:true});});
   let serial=0;
   async function readResult(){
    const id=++serial;
    return new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>{ws.removeEventListener("message",receive);reject(Error("owner browser evaluation timeout"));},5000);
     function receive(event){const value=JSON.parse(String(event.data));if(value.id!==id)return;clearTimeout(timer);ws.removeEventListener("message",receive);resolve(value.result?.result?.value??"pending");}
     ws.addEventListener("message",receive);ws.send(JSON.stringify({id,method:"Runtime.evaluate",params:{expression:'document.getElementById("result")?.textContent || "pending"',returnByValue:true}}));
    });
   }
   for(let i=0;i<100;i++){const result=await readResult();if(result!=="pending")return result;await delay(300);}
   return "FAIL owner real-time scenario timed out";
  }finally{ws?.close();child.kill("SIGKILL");await new Promise(r=>{if(child.exitCode!==null||child.signalCode!==null)r();else child.once("exit",r);});}
 }
 const ownerResult=await runOwner();console.log(ownerResult);assert.match(ownerResult,/^PASS owner editor/);
 await mkdir(artifacts,{recursive:true});
 await run(["--screenshot="+join(artifacts,"template-selection-demo.png")]);
 await run(["--screenshot="+join(artifacts,"template-mobile-demo.png")],url+"?view=mobile");
 await run(["--screenshot="+join(artifacts,"template-desktop-demo.png")],url+"?view=desktop");
}finally{if(server)server.close();await rm(tmp,{recursive:true,force:true});}
