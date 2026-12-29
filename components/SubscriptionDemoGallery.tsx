"use client";
import {useEffect,useRef,useState} from "react";
import {tenantSiteTemplates,tenantSiteThemes,tenantSiteEffects,type TenantSiteTemplate,type TenantSiteTheme,type TenantSiteEffect} from "@/lib/tenant-site-draft";
import {renderTenantDemoHtml,tenantDemoCover} from "@/lib/tenant-site-demos";
export default function SubscriptionDemoGallery({templates}:{templates?:readonly TenantSiteTemplate[]}){
 const choices=tenantSiteTemplates.filter(t=>!templates||templates.includes(t.id));
 const [selected,setSelected]=useState<TenantSiteTemplate|null>(null),[theme,setTheme]=useState<TenantSiteTheme>("matcha"),[effect,setEffect]=useState<TenantSiteEffect>("normal");
 const [mode,setMode]=useState<"mobile"|"desktop">("desktop");
 const previewRef=useRef<HTMLDivElement>(null);
 const open=(t:(typeof tenantSiteTemplates)[number])=>{setSelected(t.id);setTheme(t.theme);setEffect(t.effect);setMode(window.matchMedia("(max-width: 700px)").matches?"mobile":"desktop");};
 useEffect(()=>{if(selected&&previewRef.current){previewRef.current.scrollIntoView({block:"start",behavior:"auto"});}},[selected]);
 return <section id="template-gallery" aria-labelledby="subscription-gallery-title" className="glass-panel" style={{padding:"clamp(1rem,3vw,2rem)",marginBlock:"2rem"}}>
  <h2 id="subscription-gallery-title">نمونه‌های آماده سایت اشتراکی</h2><p>نمونه‌ها کسب‌وکار فرضی هستند. طرح و رنگ را امتحان کنید؛ هیچ عکس، قیمت یا نام نمونه‌ای به سایت شما منتقل نمی‌شود.</p>
  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,245px),1fr))",gap:16}}>{choices.map(t=><article key={t.id} style={{padding:12,border:"1px solid #d5d8d0",borderRadius:18,overflow:"hidden"}}>
   <button type="button" aria-label={"مشاهده کامل نمونه "+t.label} onClick={()=>open(t)} style={{width:"100%",padding:0,border:0,borderRadius:12,background:"transparent",cursor:"pointer"}}><img src={tenantDemoCover(t.id)} alt={"نمای واقعی قالب طراحی شده "+t.label} width={640} height={400} loading="eager" style={{width:"100%",height:"auto",display:"block",borderRadius:12}}/></button><h3 style={{fontSize:"1.15rem",marginBlock:".65rem .15rem"}}>{t.label}</h3><p style={{margin:0}}>{t.description}</p>
   <button type="button" className="pill-button" aria-pressed={selected===t.id} onClick={()=>open(t)}>مشاهده طراحی کامل</button>
  </article>)}</div>
  {selected&&<div ref={previewRef} style={{marginBlockStart:24,scrollMarginTop:100}} aria-label="پیش‌نمایش تعاملی طراحی سایت">
   <h3>ظاهر و رنگ طرح را امتحان کنید</h3>
   <div role="group" aria-label="رنگ کلی نمونه" style={{display:"flex",flexWrap:"wrap",gap:8,marginBlock:12}}>{tenantSiteThemes.map(p=><button type="button" key={p.id} aria-pressed={theme===p.id} onClick={()=>setTheme(p.id)} style={{display:"inline-flex",alignItems:"center",gap:6,minHeight:44,border:"2px solid "+(theme===p.id?p.colors.accent:"#9a9a9a"),borderRadius:999,padding:"5px 12px",background:p.colors.background,color:p.colors.ink}}><span aria-hidden="true" style={{width:16,height:16,borderRadius:"50%",background:("secondary" in p.colors?"conic-gradient("+ p.colors.background+" 0 33.33%, "+p.colors.secondary+" 33.33% 66.66%, "+p.colors.accent+" 66.66% 100%)":p.colors.accent),border:"1px solid "+p.colors.ink}}/>{p.label}</button>)}</div>
   <div role="group" aria-label="افکت مستقل نمونه" style={{display:"flex",flexWrap:"wrap",gap:8,marginBlock:12}}>{tenantSiteEffects.map(item=><button type="button" className="pill-button" key={item.id} style={{minHeight:44,background:effect===item.id?"#34554a":"",color:effect===item.id?"#fff":""}} aria-pressed={effect===item.id} onClick={()=>setEffect(item.id)}>{item.label}</button>)}</div>
   <div role="group" aria-label="اندازه پیش‌نمایش" style={{display:"flex",gap:8}}><button type="button" className="pill-button" aria-pressed={mode==="mobile"} onClick={()=>setMode("mobile")}>موبایل</button><button type="button" className="pill-button" aria-pressed={mode==="desktop"} onClick={()=>setMode("desktop")}>دسکتاپ</button><button type="button" className="pill-button" onClick={()=>setSelected(null)}>بستن نمونه</button></div>
   <div style={{overflowX:"auto",marginBlock:12}}><iframe title="سایت نمونه فرضی؛ بدون تماس واقعی" sandbox="allow-same-origin" srcDoc={renderTenantDemoHtml(selected,theme,effect).replaceAll('loading="lazy"','loading="eager"')} style={{width:mode==="mobile"?360:900,maxWidth:mode==="mobile"?"100%":undefined,height:660,border:"1px solid #aaa",borderRadius:14,display:"block",marginInline:"auto"}}/></div>
  </div>}
  <p>این گالری فقط برای مشاهده طرح‌هاست. خرید و فعال‌سازی هنوز شروع نشده‌اند.</p><a className="pill-button dark" href="mailto:info@khonenama.ir">اطلاع از شروع عرضه</a>
 </section>
}
