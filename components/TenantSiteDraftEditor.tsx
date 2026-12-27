"use client";
import { useEffect, useState } from "react";
import { emptyLocaleContent, normalizeTenantSiteContent, normalizeTenantSiteDraftInput, tenantSiteDraftInput, tenantSiteThemes, tenantSiteLocales, tenantSiteCopy, type TenantSiteContent, type TenantSiteLocale, type TenantSiteLocaleContent } from "@/lib/tenant-site-draft";
import TenantSiteDraftView from "@/components/TenantSiteDraftView";
import TenantSiteCatalogEditor from "@/components/TenantSiteCatalogEditor";
export default function TenantSiteDraftEditor() {
  const [form,setForm]=useState<TenantSiteContent|null>(null);
  const [serviceText,setServiceText]=useState<Record<TenantSiteLocale,string>>({fa:"",en:""});
  const [preview,setPreview]=useState<TenantSiteLocale>("fa");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    let active=true;
    fetch("/api/me/business/website-draft",{cache:"no-store"}).then(async response=>{
      const result=await response.json();
      const content=normalizeTenantSiteContent(result?.draft?.content);
      if(!response.ok||!result.ok||!content)throw Error("LOAD_FAILED");
      if(active){setForm(content);setPreview(content.defaultLocale);setServiceText({fa:content.locales.fa?.services.join("\n")||"",en:content.locales.en?.services.join("\n")||""});}
    }).catch(()=>{if(active)setMessage("اطلاعات پیش‌نویس دریافت نشد؛ دوباره تلاش کنید.");});
    return()=>{active=false;};
  },[]);
  function update<K extends keyof TenantSiteContent>(key:K,value:TenantSiteContent[K]) {setForm(current=>current?{...current,[key]:value}:current);}
  function updateLocale<K extends keyof TenantSiteLocaleContent>(locale:TenantSiteLocale,key:K,value:TenantSiteLocaleContent[K]) {
    setForm(current=>current&&current.locales[locale]?{...current,locales:{...current.locales,[locale]:{...current.locales[locale]!,[key]:value}}}:current);
  }
  function toggleLanguage(locale:TenantSiteLocale,enabled:boolean) {
    if(!form)return;
    const other=locale==="fa"?"en":"fa";
    if(!enabled&&!form.locales[other])return;
    if(!enabled&&preview===locale)setPreview(other);
    // Explicit deletion applies only to the private draft when the owner saves.
    // The independently approved public snapshot, if any, is untouched.
    if(!enabled)setServiceText(current=>({...current,[locale]:""}));
    setForm(current=>current?{...current,defaultLocale:!enabled&&current.defaultLocale===locale?other:current.defaultLocale,locales:{...current.locales,[locale]:enabled?emptyLocaleContent():null},catalog:enabled?current.catalog:current.catalog.map(item=>({...item,locales:{...item.locales,[locale]:null}})).filter(item=>item.locales.fa||item.locales.en)}:current);
  }
  const lines=(locale:TenantSiteLocale)=>serviceText[locale].split("\n").map(line=>line.trim()).filter(Boolean);
  const content=form?{...form,locales:{fa:form.locales.fa?{...form.locales.fa,services:lines("fa")}:null,en:form.locales.en?{...form.locales.en,services:lines("en")}:null}}:null;
  const valid=content?normalizeTenantSiteDraftInput(tenantSiteDraftInput(content)):null;
  async function save(){
    if(!valid)return;
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/me/business/website-draft",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(tenantSiteDraftInput(valid))});
      const result=await response.json();
      const saved=normalizeTenantSiteContent(result?.draft?.content);
      if(!response.ok||!result.ok||!saved)throw Error("SAVE_FAILED");
      setForm(saved);setServiceText({fa:saved.locales.fa?.services.join("\n")||"",en:saved.locales.en?.services.join("\n")||""});setMessage("پیش‌نویس خصوصی ذخیره شد؛ سایت هنوز منتشر نشده است.");
    }catch{setMessage("ذخیره انجام نشد. نام، خدمات، محصولات، قیمت‌ها و شماره تماس را بررسی کنید.");}
    finally{setBusy(false);}
  }
  return <section className="dashboard-panel glass-panel">
    <h2>آماده‌سازی سایت اشتراکی</h2>
    <p>نام، معرفی و ظاهر سایت آینده را تنظیم کنید. سایت می‌تواند فارسی، انگلیسی یا هر دو زبان باشد. متن هر زبان را جداگانه وارد کنید. این پیش‌نویس فقط در پنل شما قابل مشاهده است و محتوای غرفه را تغییر نمی‌دهد.</p>
    {message&&<p role="status">{message}</p>}
    {form&&content&&<>
      <fieldset disabled={busy}>
        <legend>زبان سایت</legend>
        {tenantSiteLocales.map(locale=><label key={locale} className="form-row"><span><input type="checkbox" checked={Boolean(form.locales[locale])} disabled={Boolean(form.locales[locale])&&!form.locales[locale==="fa"?"en":"fa"]} onChange={event=>toggleLanguage(locale,event.target.checked)}/> {tenantSiteCopy[locale].language}</span></label>)}
        <small>اگر تیک یک زبان را بردارید، متن آن زبان هنگام ذخیره از پیش‌نویس حذف می‌شود؛ موارد محصول یا خدمت بدون زبان باقی‌مانده نیز حذف می‌شوند. دست‌کم یک زبان را نگه دارید.</small>
        <label className="form-row"><span>زبان آغاز سایت</span><select value={form.defaultLocale} onChange={e=>update("defaultLocale",e.target.value as TenantSiteLocale)}>{tenantSiteLocales.filter(locale=>form.locales[locale]).map(locale=><option key={locale} value={locale}>{tenantSiteCopy[locale].language}</option>)}</select></label>
      </fieldset>
      {tenantSiteLocales.map(locale=>{
        const localized=form.locales[locale];
        if(!localized)return null;
        const dir=locale==="fa"?"rtl":"ltr";
        return <fieldset key={locale} disabled={busy}>
          <legend>محتوای {tenantSiteCopy[locale].language}</legend>
          <label className="form-row"><span>نام برند ({tenantSiteCopy[locale].language})</span><input lang={locale} dir={dir} value={localized.name} maxLength={100} onChange={e=>updateLocale(locale,"name",e.target.value)}/></label>
          <label className="form-row"><span>عنوان اصلی</span><input lang={locale} dir={dir} value={localized.headline} maxLength={120} onChange={e=>updateLocale(locale,"headline",e.target.value)}/></label>
          <label className="form-row"><span>معرفی</span><textarea lang={locale} dir={dir} rows={5} value={localized.description} maxLength={1500} onChange={e=>updateLocale(locale,"description",e.target.value)}/></label>
          <label className="form-row"><span>خدمات (هر خدمت یک خط، حداکثر ۱۲ مورد)</span><textarea lang={locale} dir={dir} rows={5} value={serviceText[locale]} maxLength={1212} onChange={e=>setServiceText(current=>({...current,[locale]:e.target.value}))}/></label>
        </fieldset>;
      })}
      <TenantSiteCatalogEditor items={form.catalog} site={form} onChange={items=>update("catalog",items)} disabled={busy}/>
      <fieldset disabled={busy}>
        <legend>ظاهر و تماس مشترک</legend>
        <label className="form-row"><span>شماره تماس برای نمایش عمومی بعد از انتشار (اختیاری)</span><input dir="ltr" inputMode="tel" value={form.contactPhone} maxLength={25} onChange={e=>update("contactPhone",e.target.value)}/></label>
        <label className="form-row"><span>سبک ظاهر</span><select value={form.theme} onChange={e=>update("theme",e.target.value as TenantSiteContent["theme"])}>{tenantSiteThemes.map(theme=><option value={theme.id} key={theme.id}>{theme.label}</option>)}</select></label>
        {!valid&&<p role="status">نام برند هر زبان باید دست‌کم دو حرف باشد؛ نام و واحد قیمت محصولات، تعداد خدمات و شماره تماس را بررسی کنید.</p>}
        <button type="button" className="pill-button dark" disabled={busy||!valid} onClick={()=>void save()}>{busy?"در حال ذخیره…":"ذخیره پیش‌نویس سایت"}</button>
      </fieldset>
      <h3>نمای خصوصی سایت</h3>
      <label className="form-row"><span>زبان پیش‌نمایش</span><select value={preview} onChange={e=>setPreview(e.target.value as TenantSiteLocale)}>{tenantSiteLocales.filter(locale=>content.locales[locale]).map(locale=><option key={locale} value={locale}>{tenantSiteCopy[locale].language}</option>)}</select></label>
      <TenantSiteDraftView content={content} locale={preview}/>
    </>}
  </section>;
}
