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
import {defaultSiteContent,tenantSiteTemplates,tenantSiteThemes,tenantSiteEffects} from "@/lib/tenant-site-draft";
function Fixture(){const [content,setContent]=useState({...defaultSiteContent("فروشگاه نمونه آزمون"),locales:{fa:{name:"فروشگاه نمونه آزمون",headline:"محتوای اختصاصی آزمایشی",description:"داده ساختگی",services:["نصب"]}}});return <Picker content={content} disabled={false} onChange={(template,theme,effect)=>setContent(old=>({...old,template,theme,effect}))}/>;}
createRoot(document.getElementById("root")!).render(<Fixture/>);
const wait=(ms=200)=>new Promise(r=>setTimeout(r,ms));
function check(ok:boolean,label:string){if(!ok)throw Error(label);}
async function until(predicate:()=>boolean){for(let i=0;i<50;i++){if(predicate())return;await wait(100);}throw Error("timeout waiting for preview");}
function button(label:string){return [...document.querySelectorAll("button")].find(b=>b.textContent?.trim()===label)!;}
(async()=>{try{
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
 await mkdir(artifacts,{recursive:true});
 await run(["--screenshot="+join(artifacts,"template-selection-demo.png")]);
 await run(["--screenshot="+join(artifacts,"template-mobile-demo.png")],url+"?view=mobile");
 await run(["--screenshot="+join(artifacts,"template-desktop-demo.png")],url+"?view=desktop");
}finally{if(server)server.close();await rm(tmp,{recursive:true,force:true});}
