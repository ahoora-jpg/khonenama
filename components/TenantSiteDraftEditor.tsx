"use client";
import {tenantAddressUrl,tenantLinkPayload} from "@/lib/tenant-site-address";
import { useEffect, useState } from "react";
import { normalizeTenantSiteContent, normalizeTenantSiteDraftInput, tenantSiteDraftInput, tenantSiteThemes,tenantSiteEffects, type TenantSiteContent, type TenantSiteLocaleContent } from "@/lib/tenant-site-draft";
import TenantSiteDraftView from "@/components/TenantSiteDraftView";
import TenantSiteCatalogEditor from "@/components/TenantSiteCatalogEditor";
import TenantSiteTemplatePicker from "@/components/TenantSiteTemplatePicker";
import TenantSiteLifecycle from "@/components/TenantSiteLifecycle";
import TenantSiteGalleryEditor from "@/components/TenantSiteGalleryEditor";
export default function TenantSiteDraftEditor() {
  const [form,setForm]=useState<TenantSiteContent|null>(null);
  const [serviceText,setServiceText]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [savedInput,setSavedInput]=useState("");
  const [saveVersion,setSaveVersion]=useState(0);
  const [revision,setRevision]=useState<string|null>(null);
  useEffect(()=>{
    let active=true;
    fetch("/api/me/business/website-draft",{cache:"no-store"}).then(async response=>{
      const result=await response.json();
      const content=normalizeTenantSiteContent(result?.draft?.content);
      if(!response.ok||!result.ok||!content)throw Error("LOAD_FAILED");
      if(active){setRevision(result.draft.updatedAt??null);setSavedInput(JSON.stringify(tenantSiteDraftInput(content)));setForm(content);setServiceText(content.locales.fa.services.join("\n"));}
    }).catch(()=>{if(active)setMessage("اطلاعات پیش‌نویس دریافت نشد؛ دوباره تلاش کنید.");});
    return()=>{active=false;};
  },[]);
  function update<K extends keyof TenantSiteContent>(key:K,value:TenantSiteContent[K]) {setForm(current=>current?{...current,[key]:value}:current);}
  function updateLocale<K extends keyof TenantSiteLocaleContent>(key:K,value:TenantSiteLocaleContent[K]) {
    setForm(current=>current?{...current,locales:{fa:{...current.locales.fa,[key]:value}}}:current);
  }
  const lines=serviceText.split("\n").map(line=>line.trim()).filter(Boolean);
  const content=form?{...form,locales:{fa:{...form.locales.fa,services:lines}}}:null;
  const valid=content?normalizeTenantSiteDraftInput(tenantSiteDraftInput(content)):null;
  const address=tenantAddressUrl(form?.addressSlug);
  async function copyAddress(named:boolean){
    if(!address||!form)return;
    const payload=tenantLinkPayload(form.locales.fa.name,form.addressSlug);
    try{
      if(named&&payload){
        if(typeof ClipboardItem!=="undefined"&&navigator.clipboard?.write){
          try{await navigator.clipboard.write([new ClipboardItem({"text/html":new Blob([payload.html],{type:"text/html"}),"text/plain":new Blob([payload.text],{type:"text/plain"})})]);setMessage("نام و پیوند پیشنهادی کپی شد؛ هنوز فعال نیست. در پیام‌رسان متنی ممکن است آدرس نیز نمایش داده شود.");return;}catch{/* fallback */}
        }
        await navigator.clipboard.writeText(payload.text);
      }else await navigator.clipboard.writeText(address);
      setMessage("نشانی پیشنهادی کپی شد؛ هنوز فعال نیست.");
    }catch{setMessage("کپی خودکار ممکن نیست؛ نشانی نمایش‌داده‌شده را دستی کپی کنید.");}
  }
  async function save(){
    if(!valid)return;
    setBusy(true);setMessage("");
    try{
      const response=await fetch("/api/me/business/website-draft",{method:"PUT",headers:{"Content-Type":"application/json","If-Match":revision??"new"},body:JSON.stringify(tenantSiteDraftInput(valid))});
      const result=await response.json();
      const saved=normalizeTenantSiteContent(result?.draft?.content);
      if(response.status===409){setMessage("پیش‌نویس در پنجره دیگری تغییر کرده است. قبل از ذخیره مجدد صفحه را تازه کنید.");return;}
      if(!response.ok||!result.ok||!saved)throw Error("SAVE_FAILED");
      setRevision(result.draft.updatedAt??null);
      setSavedInput(JSON.stringify(tenantSiteDraftInput(saved)));setSaveVersion(n=>n+1);setForm(saved);setServiceText(saved.locales.fa.services.join("\n"));setMessage("پیش‌نویس خصوصی ذخیره شد؛ سایت هنوز منتشر نشده است.");
    }catch{setMessage("ذخیره انجام نشد. نام، خدمات، محصولات، قیمت‌ها و شماره تماس را بررسی کنید.");}
    finally{setBusy(false);}
  }
  return <section className="dashboard-panel glass-panel">
    <h2>آماده‌سازی سایت اشتراکی</h2>
    <p>نام، معرفی و ظاهر سایت آینده را تنظیم کنید. این پیش‌نویس فقط در پنل شما قابل مشاهده است و محتوای غرفه را تغییر نمی‌دهد.</p>
    {message&&<p role="status">{message}</p>}
    {form&&content&&<>
      <fieldset disabled={busy}>
          <legend>محتوای سایت</legend>
          <label className="form-row"><span>نام برند</span><input lang="fa" dir="rtl" value={form.locales.fa.name} maxLength={100} onChange={e=>updateLocale("name",e.target.value)}/></label>
          <label className="form-row"><span>عنوان اصلی</span><input lang="fa" dir="rtl" value={form.locales.fa.headline} maxLength={120} onChange={e=>updateLocale("headline",e.target.value)}/></label>
          <label className="form-row"><span>معرفی</span><textarea lang="fa" dir="rtl" rows={5} value={form.locales.fa.description} maxLength={1500} onChange={e=>updateLocale("description",e.target.value)}/></label>
          <label className="form-row"><span>خدمات (هر خدمت یک خط، حداکثر ۱۲ مورد)</span><textarea lang="fa" dir="rtl" rows={5} value={serviceText} maxLength={1212} onChange={e=>setServiceText(e.target.value)}/></label>
          <label className="form-row"><span>نشانی اختصاصی پیشنهادی (حروف کوچک لاتین، عدد و خط تیره)</span><input dir="ltr" autoComplete="off" maxLength={63} placeholder="arya" value={form.addressSlug??""} onChange={e=>update("addressSlug",e.target.value.toLowerCase())}/></label>
          {address?<><p>نشانی پیشنهادی، هنوز فعال نیست: <bdi dir="ltr" style={{overflowWrap:"anywhere"}}>{address}</bdi></p><button type="button" className="pill-button" onClick={()=>void copyAddress(false)}>کپی لینک</button> <button type="button" className="pill-button" disabled={!form.locales.fa.name.trim()} onClick={()=>void copyAddress(true)}>کپی نام و لینک سایت</button></>:<p>نامی کوتاه و مجاز انتخاب کنید؛ تخصیص فقط پس از بررسی یکتا بودن و تأیید انجام می‌شود.</p>}
      </fieldset>
      <TenantSiteTemplatePicker content={content} onChange={(template,theme,effect)=>setForm(old=>old?({...old,template,theme,effect}):old)} disabled={busy}/>
      <TenantSiteGalleryEditor items={form.gallery} onChange={items=>setForm(old=>{if(!old)return old;const ids=new Set(items.map(image=>image.id));const {logoId,...rest}=old;return {...rest,...(logoId&&ids.has(logoId)?{logoId}:{}),gallery:items,catalog:old.catalog.map(item=>{const {imageId,...entry}=item;return imageId&&ids.has(imageId)?{...entry,imageId}:entry;})};})} disabled={busy}/>
      <label className="form-row"><span>لوگوی کسب‌وکار (از تصاویر خودتان)</span><select value={form.logoId??""} onChange={e=>setForm(old=>{if(!old)return old;const {logoId:_,...rest}=old;return e.target.value?{...rest,logoId:e.target.value}:rest;})}><option value="">بدون لوگو</option>{form.gallery.map(image=><option key={image.id} value={image.id}>{image.alt}</option>)}</select></label>
      <TenantSiteCatalogEditor items={form.catalog} images={form.gallery} onChange={items=>update("catalog",items)} disabled={busy}/>
      <fieldset disabled={busy}>
        <legend>ظاهر و تماس</legend>
        <label className="form-row"><span>شماره تماس برای نمایش عمومی بعد از انتشار (اختیاری)</span><input dir="ltr" inputMode="tel" value={form.contactPhone} maxLength={25} onChange={e=>update("contactPhone",e.target.value)}/></label>
        <label className="form-row"><span>رنگ کلی سایت</span><select value={form.theme} onChange={e=>update("theme",e.target.value as TenantSiteContent["theme"])}>{tenantSiteThemes.map(theme=><option value={theme.id} key={theme.id}>{theme.label}</option>)}</select></label>
        <label className="form-row"><span>افکت مستقل سایت</span><select value={form.effect} onChange={e=>update("effect",e.target.value as TenantSiteContent["effect"])}>{tenantSiteEffects.map(effect=><option value={effect.id} key={effect.id}>{effect.label}</option>)}</select></label>
        {!valid&&<p role="status">نام برند باید دست‌کم دو حرف باشد؛ نام و واحد قیمت محصولات، تعداد خدمات و شماره تماس را بررسی کنید.</p>}
        <button type="button" className="pill-button dark" disabled={busy||!valid} onClick={()=>void save()}>{busy?"در حال ذخیره…":"ذخیره پیش‌نویس سایت"}</button>
      </fieldset>
      <h3>نمای خصوصی سایت</h3>
      <TenantSiteDraftView content={content} locale="fa"/>
      <TenantSiteLifecycle saveVersion={saveVersion} dirty={busy||!valid||JSON.stringify(tenantSiteDraftInput(valid))!==savedInput}/>
    </>}
  </section>;
}
