"use client";
import {useState} from "react";
import {tenantSiteTemplates,tenantSiteView,defaultSiteContent,type TenantSiteContent,type TenantSiteTemplate} from "@/lib/tenant-site-draft";
import {renderTenantSiteHtml} from "@/lib/server/tenant-site-html";
const sample=(template:TenantSiteTemplate):TenantSiteContent=>{
 const option=tenantSiteTemplates.find(t=>t.id===template)!;
 return {...defaultSiteContent("کسب‌وکار نمونه ـ اطلاعات نمایشی"),template,theme:option.theme,locales:{fa:{name:"کسب‌وکار نمونه",headline:"خانه‌ای زیباتر با انتخاب شما",description:"این فقط نمونه طراحی است، اطلاعات و مبلغ واقعی فروشگاه نیست.",services:["مشاوره و اندازه‌گیری","نصب و اجرا"]}},contactPhone:"نمونه ـ بدون تماس",catalog:[{id:"sample-one",kind:"product",locales:{fa:{title:"محصول نمایشی",description:"فقط نمونه",unit:"هر عدد"}},price:{mode:"quote",amount:null,currency:null},updatedAt:null,priceUpdatedAt:null}],gallery:[{id:"a".repeat(64),alt:"تصویر نمایشی"},{id:"b".repeat(64),alt:"نمونه طرح"}]};
};
export default function TenantSiteTemplatePicker({content,onChange,disabled}:{content:TenantSiteContent;onChange:(template:TenantSiteTemplate)=>void;disabled:boolean}){
 const [mode,setMode]=useState<"mobile"|"desktop">("mobile"),[demo,setDemo]=useState(true);
 const view=tenantSiteView(demo?sample(content.template):content,"fa");
 return <fieldset disabled={disabled}><legend>قالب سایت خودت را انتخاب کن</legend><p>شش مدل آماده؛ تغییر قالب، نوشته‌ها، قیمت‌ها و عکس‌های خودت را عوض نمی‌کند.</p>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,230px),1fr))",gap:12}}>{tenantSiteTemplates.map(option=>{
 const v=tenantSiteView(sample(option.id),"fa")!;
 return <article key={option.id} style={{border:"2px solid "+(content.template===option.id?"#34554a":"#b4b4b4"),borderRadius:12,overflow:"hidden",padding:8}}>
 <iframe title={"نمونه طراحی "+option.label} sandbox="" srcDoc={renderTenantSiteHtml(v,"",true,true)} tabIndex={-1} style={{width:"100%",height:190,border:0,pointerEvents:"none"}}/>
 <h4>{option.label}</h4><p>{option.description}</p><button className="pill-button" type="button" aria-pressed={content.template===option.id} onClick={()=>onChange(option.id)}>{content.template===option.id?"انتخاب شده":"انتخاب این قالب"}</button>
 </article>})}</div>
 <h4>پیش‌نمایش قالب انتخابی</h4><p>نمونه‌ها ساختگی و فقط برای نمایش ظاهر هستند.</p>
 <button type="button" aria-pressed={demo} onClick={()=>setDemo(true)}>نمونه طراحی</button> <button type="button" aria-pressed={!demo} onClick={()=>setDemo(false)}>اطلاعات خودم</button>
 <button type="button" aria-pressed={mode==="mobile"} onClick={()=>setMode("mobile")}>موبایل</button> <button type="button" aria-pressed={mode==="desktop"} onClick={()=>setMode("desktop")}>دسکتاپ</button>
 <div style={{maxWidth:"100%",overflowX:"auto",marginBlock:12}}>{view&&<iframe title="پیش‌نمایش خصوصی قالب" sandbox="allow-same-origin" srcDoc={renderTenantSiteHtml(view,"",true,demo)} style={{width:mode==="mobile"?360:900,maxWidth:mode==="mobile"?"100%":undefined,height:640,border:"1px solid #888",borderRadius:10}}/>}</div>
 </fieldset>
}
