"use client";
import {useState} from "react";
import {tenantSiteTemplates,tenantSiteView,type TenantSiteContent,type TenantSiteTemplate} from "@/lib/tenant-site-draft";
import {renderTenantSiteHtml} from "@/lib/server/tenant-site-html";
import {renderTenantDemoHtml,tenantDemoCover} from "@/lib/tenant-site-demos";
export default function TenantSiteTemplatePicker({content,onChange,disabled}:{content:TenantSiteContent;onChange:(template:TenantSiteTemplate)=>void;disabled:boolean}){
 const [mode,setMode]=useState<"mobile"|"desktop">("mobile"),[demo,setDemo]=useState(true),[demoTemplate,setDemoTemplate]=useState<TenantSiteTemplate>(content.template);
 const view=tenantSiteView(content,"fa");
 return <fieldset disabled={disabled}><legend>قالب سایت خودت را انتخاب کن</legend><p>شش مدل آماده؛ تغییر قالب، نوشته‌ها، قیمت‌ها و عکس‌های خودت را عوض نمی‌کند.</p>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,230px),1fr))",gap:12}}>{tenantSiteTemplates.map(option=>{

 return <article key={option.id} style={{border:"2px solid "+(content.template===option.id?"#34554a":"#b4b4b4"),borderRadius:12,overflow:"hidden",padding:8}}>
 <button type="button" onClick={()=>{setDemoTemplate(option.id);setDemo(true);document.getElementById("tenant-template-full-demo")?.scrollIntoView({block:"start"});}} aria-label={"مشاهده کامل نمونه "+option.label} style={{display:"block",width:"100%",padding:0,border:0,background:"transparent",cursor:"pointer"}}><img src={tenantDemoCover(option.id)} alt={"تصویر واقعی صفحه نمونه "+option.label} width={640} height={400} style={{width:"100%",height:"auto",display:"block",borderRadius:8}}/></button>
 <h4>{option.label}</h4><p>{option.description}</p><button className="pill-button" type="button" aria-pressed={content.template===option.id} onClick={()=>{onChange(option.id);setDemoTemplate(option.id);setDemo(false);}}>{content.template===option.id?"انتخاب شده":"انتخاب این قالب"}</button>
 </article>})}</div>
 <h4 id="tenant-template-full-demo">پیش‌نمایش کامل قالب انتخابی</h4><p>نمونه‌ها کسب‌وکارهای فرضی با محتوای تصویری و قیمت نمایشی هستند. با انتخاب قالب فقط طرح دریافت می‌شود، نه محتوای نمونه.</p>
 <button type="button" aria-pressed={demo} onClick={()=>setDemo(true)}>نمونه طراحی</button> <button type="button" aria-pressed={!demo} onClick={()=>setDemo(false)}>اطلاعات خودم</button>
 <button type="button" aria-pressed={mode==="mobile"} onClick={()=>setMode("mobile")}>موبایل</button> <button type="button" aria-pressed={mode==="desktop"} onClick={()=>setMode("desktop")}>دسکتاپ</button>
 <div style={{maxWidth:"100%",overflowX:"auto",marginBlock:12}}>{view&&<iframe title="پیش‌نمایش خصوصی قالب" sandbox="allow-same-origin" srcDoc={demo?renderTenantDemoHtml(demoTemplate):renderTenantSiteHtml(view,"",true)} style={{width:mode==="mobile"?360:900,maxWidth:mode==="mobile"?"100%":undefined,height:640,border:"1px solid #888",borderRadius:10}}/>}</div>
 </fieldset>
}
