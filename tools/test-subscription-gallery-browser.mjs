import assert from "node:assert/strict";
import {mkdtemp,writeFile,readFile,rm} from "node:fs/promises";
import {join,resolve} from "node:path";
import {createServer} from "node:http";
import {spawn,spawnSync} from "node:child_process";
import {build} from "vite";
import react from "@vitejs/plugin-react";
const root=process.cwd(),tmp=await mkdtemp(join(root,".public-gallery-test-"));
const chrome=process.env.CHROME_BIN||["google-chrome","chromium","chromium-browser"].find(bin=>spawnSync("which",[bin]).status===0);
assert.ok(chrome,"Real Chromium required");
let server;
const requests=[];
try{
 await writeFile(join(tmp,"index.html"),'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"><main style="width:min(100%,1040px);margin:auto"><div id="root"></div><pre id="result">pending</pre></main><script type="module" src="/main.tsx"></script></body></html>');
 await writeFile(join(tmp,"main.tsx"),`
import React from "react";
import {createRoot} from "react-dom/client";
import Gallery from "@/components/SubscriptionDemoGallery";
import {tenantSiteTemplates,tenantSiteThemes,tenantSiteEffects} from "@/lib/tenant-site-draft";
createRoot(document.getElementById("root")!).render(<Gallery/>);
const wait=(ms=100)=>new Promise(r=>setTimeout(r,ms));
function check(ok:boolean,label:string){if(!ok)throw Error(label);}
async function until(predicate:()=>boolean,label:string){for(let i=0;i<100;i++){if(predicate())return;await wait();}throw Error("timeout "+label);}
const button=(label:string)=>[...document.querySelectorAll("button")].find(b=>b.textContent?.trim()===label)!;
const frame=()=>document.querySelector<HTMLIFrameElement>("iframe")!;
(async()=>{try{
 await until(()=>document.querySelectorAll("article").length===9,"9 gallery cards");
 await until(()=>[...document.images].length===9&&[...document.images].every(img=>img.complete&&img.naturalWidth>0),"9 decoded covers");
 check(document.querySelector("#template-gallery")!==null,"gallery anchor");
 check(!document.querySelector("form,input,textarea"),"no form or account inputs");
 let records=[];
 for(const [index,option] of tenantSiteTemplates.entries()){
  document.querySelectorAll<HTMLButtonElement>('article button[aria-label^="مشاهده کامل نمونه"]')[index].click();
  await until(()=>frame()?.contentDocument?.body?.classList.contains("template-"+option.id)===true,option.id);
  check(frame().getAttribute("sandbox")==="allow-same-origin","no iframe scripts or forms");
  check(frame().contentDocument!.querySelectorAll("script,form").length===0,"static preview");
  const links=[...frame().contentDocument!.querySelectorAll<HTMLAnchorElement>("a")];
  check(links.length>0&&links.every(link=>!link.hasAttribute("href")&&link.getAttribute("aria-disabled")==="true"),option.id+" inert sample navigation");
  const parentUrl=location.href;
  for(const link of links)link.click();
  await wait();
  check(location.href===parentUrl&&frame().contentDocument!.URL==="about:srcdoc"&&frame().contentDocument!.body.classList.contains("template-"+option.id),option.id+" stays in sample after clicking links");
  for(const mode of ["موبایل","دسکتاپ"]){
   button(mode).click();await wait();
   const doc=frame().contentDocument!,width=doc.documentElement.clientWidth;
   await until(()=>[...doc.images].length===3&&[...doc.images].every(img=>img.complete&&img.naturalWidth>0),option.id+" three decoded photos");
   check(doc.documentElement.scrollWidth<=width+3,option.id+" internal overflow");
   check(doc.documentElement.lang==="fa"&&doc.documentElement.dir==="rtl",option.id+" Persian RTL");
   check(!/#[0-9a-f]{6}\\b/i.test(doc.body.innerText)&&! /#[0-9a-f]{6}\\b/i.test(document.body.innerText),option.id+" visible color code");
   records.push(option.id+":"+mode+":"+width);
  }
  for(const effect of tenantSiteEffects){button(effect.label).click();await until(()=>frame().contentDocument?.body?.classList.contains("effect-"+effect.id)===true,option.id+" effect "+effect.id);}
 }
 for(const palette of tenantSiteThemes){button(palette.label).click();await until(()=>frame().contentDocument?.querySelector("style")?.textContent?.includes("--ground:"+palette.colors.background)===true,"palette "+palette.id);}
 button("بستن نمونه").click();await until(()=>!document.querySelector("iframe"),"close");
 check(document.documentElement.scrollWidth<=document.documentElement.clientWidth+3,"outer viewport overflow");
 document.getElementById("result")!.textContent="PASS "+records.join(" | ");
}catch(e){document.getElementById("result")!.textContent="FAIL "+String(e);}})();
`);
 await build({root:tmp,configFile:false,plugins:[react()],resolve:{alias:{"@":root}},build:{outDir:join(tmp,"dist"),emptyOutDir:true},logLevel:"error"});
 server=createServer(async(req,res)=>{try{requests.push(req.method);const pathname=new URL(req.url||"/","http://localhost").pathname;const path=pathname.startsWith("/images/")||pathname.startsWith("/fonts/")?join(root,"public",pathname):join(tmp,"dist",pathname==="/" ? "/index.html":pathname);const data=await readFile(path);res.setHeader("Content-Type",path.endsWith(".js")?"text/javascript":path.endsWith(".css")?"text/css":path.endsWith(".webp")?"image/webp":path.endsWith(".woff2")?"font/woff2":"text/html");res.end(data);}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const url="http://127.0.0.1:"+server.address().port;
 for(const viewport of ["1280,1000","390,900"]){
  const result=await new Promise((resolve,reject)=>{const child=spawn(chrome,["--headless","--no-sandbox","--disable-gpu","--disable-background-networking","--disable-dev-shm-usage","--window-size="+viewport,"--virtual-time-budget=70000","--dump-dom",url]);let out="",err="";const timer=setTimeout(()=>{child.kill("SIGKILL");reject(Error("browser timeout"));},100000);child.stdout.on("data",d=>out+=d);child.stderr.on("data",d=>err+=d);child.on("error",reject);child.on("exit",code=>{clearTimeout(timer);code===0?resolve(out):reject(Error(err));});});
  const summary=result.match(/<pre id="result">([^<]*)<\/pre>/)?.[1]||"missing";console.log(viewport,summary);assert.match(summary,/^PASS /);
 }
 assert.ok(requests.every(method=>method==="GET"||method==="HEAD"),"No writes in public gallery");
}finally{if(server) server.close();await rm(tmp,{recursive:true,force:true});}
