"use client";
import { tenantPresenceOptions, type TenantPresence } from "@/lib/tenant-presence";
export default function TenantPresencePicker({ mode, onChange, name, disabled = false, existing = false }: { mode: TenantPresence; onChange: (mode: TenantPresence) => void; name: string; disabled?: boolean; existing?: boolean }) {
  const wantsWebsite = mode !== "booth";
  return <fieldset className="choice-block" disabled={disabled}>
    <legend>چطور می‌خواهید کسب‌وکارتان آنلاین باشد؟</legend>
    {tenantPresenceOptions.slice(0, 2).map(option => <label key={option.code} className="form-row">
      <span><input type="radio" name={name} checked={option.code === "website" ? wantsWebsite : !wantsWebsite} onChange={() => onChange(option.code === "website" && wantsWebsite ? mode : option.code)} /> <strong>{option.label}</strong></span>
      <small>{option.description}</small>
    </label>)}
    {wantsWebsite && <div>
      <h3>مغازه‌ات را به اینترنت بیاور!</h3>
      <p>با سایت اشتراکی، سایت اینترنتی خودت را داری. حتی وقتی مغازه بسته است، مشتری می‌تواند وارد سایتت شود و محصولات، قیمت‌ها و نمونه‌کارهایت را ببیند.</p>
      <ul>
        <li>عکس کالاها، خدمات و نمونه‌کارهایت را نشان بده.</li>
        <li>قیمت‌ها و مدل‌های جدیدت را با گوشی به‌روز کن.</li>
        <li>مشتری مستقیم با تو تماس بگیرد یا قیمت بپرسد.</li>
        <li>لینک سایتت را در واتساپ، اینستاگرام و کارت ویزیت بگذار.</li>
        <li>رنگ و ظاهر سایت را مطابق سلیقه‌ات انتخاب کن.</li>
      </ul>
      <p>نیازی به بلد بودن طراحی سایت نیست؛ کارهای فنی و نگهداری با ماست، تو کسب‌وکارت را مدیریت کن.</p>
      <small>این امکانات قرار است در سرویس ارائه شوند؛ فعال‌سازی پس از آماده‌شدن و اعلام هزینه اشتراک است.</small>
      <label className="form-row"><span><input type="checkbox" checked={mode === "both"} onChange={event => onChange(event.target.checked ? "both" : "website")} /> در کنار سایت، غرفه رایگان هم داشته باشم.</span></label>
      <p className="field-hint">سایت اشتراکی در حال آماده‌سازی است. درخواست شما رایگان و بدون تعهد خرید ثبت می‌شود؛ تعرفه قبل از فعال‌سازی اعلام خواهد شد.</p>
      {existing && <small>وضعیت فعلی غرفه شما تا زمان توافق تغییر نمی‌کند.</small>}
    </div>}
  </fieldset>;
}
