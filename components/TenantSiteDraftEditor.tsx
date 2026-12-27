"use client";
import { useEffect, useState } from "react";
import { tenantSiteThemes, type TenantSiteContent } from "@/lib/tenant-site-draft";
import TenantSiteDraftView from "@/components/TenantSiteDraftView";
export default function TenantSiteDraftEditor() {
  const [form,setForm]=useState<TenantSiteContent|null>(null);
  const [serviceText,setServiceText]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    fetch("/api/me/business/website-draft",{cache:"no-store"}).then(async response=>{
      const result=await response.json();
      if(!response.ok||!result.ok)throw Error("LOAD_FAILED");
      if(active){setForm(result.draft.content);setServiceText(result.draft.content.services.join("\n"));}
    }).catch(()=>{if(active)setMessage("اطلاعات پیش‌نویس دریافت نشد؛ دوباره تلاش کنید.");});
    return()=>{active=false;};
  },[]);
  function update<K extends keyof TenantSiteContent>(key:K,value:TenantSiteContent[K]) {setForm(current=>current?{...current,[key]:value}:current);}
  const services=serviceText.split("\n").map(line=>line.trim()).filter(Boolean);
  async function save(){
    if(!form)return;
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/me/business/website-draft",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({...form,services})});
      const result=await response.json();
      if(!response.ok||!result.ok)throw Error("SAVE_FAILED");
      setForm(result.draft.content);setServiceText(result.draft.content.services.join("\n"));setMessage("پیش‌نویس خصوصی ذخیره شد؛ سایت هنوز منتشر نشده است.");
    }catch{setMessage("ذخیره انجام نشد. نام، تعداد خدمات و شماره تماس را بررسی کنید.");}
    finally{setBusy(false);}
  }
  return <section className="dashboard-panel glass-panel">
    <h2>آماده‌سازی سایت اشتراکی</h2>
    <p>نام، معرفی و ظاهر سایت آینده را تنظیم کنید. این پیش‌نویس فقط در پنل شما قابل مشاهده است و محتوای غرفه را تغییر نمی‌دهد.</p>
    {message&&<p role="status">{message}</p>}
    {form&&<>
      <fieldset disabled={busy}>
        <legend>محتوا و ظاهر</legend>
        <label className="form-row"><span>نام برند</span><input value={form.name} maxLength={100} onChange={e=>update("name",e.target.value)}/></label>
        <label className="form-row"><span>عنوان اصلی</span><input value={form.headline} maxLength={120} onChange={e=>update("headline",e.target.value)}/></label>
        <label className="form-row"><span>معرفی</span><textarea rows={5} value={form.description} maxLength={1500} onChange={e=>update("description",e.target.value)}/></label>
        <label className="form-row"><span>خدمات (هر خدمت یک خط، حداکثر ۱۲ مورد)</span><textarea rows={5} value={serviceText} maxLength={1212} onChange={e=>setServiceText(e.target.value)}/></label>
        <label className="form-row"><span>شماره تماس برای نمایش عمومی بعد از انتشار (اختیاری)</span><input dir="ltr" inputMode="tel" value={form.contactPhone} maxLength={25} onChange={e=>update("contactPhone",e.target.value)}/></label>
        <label className="form-row"><span>سبک ظاهر</span><select value={form.theme} onChange={e=>update("theme",e.target.value as TenantSiteContent["theme"])}>{tenantSiteThemes.map(theme=><option value={theme.id} key={theme.id}>{theme.label}</option>)}</select></label>
        <button type="button" className="pill-button dark" disabled={busy||services.length>12||services.some(s=>s.length>100)||form.name.trim().length<2} onClick={()=>void save()}>{busy?"در حال ذخیره…":"ذخیره پیش‌نویس سایت"}</button>
      </fieldset>
      <h3>نمای خصوصی سایت</h3><TenantSiteDraftView content={{...form,services:[...new Set(services)].slice(0,12)}}/>
    </>}
  </section>;
}
