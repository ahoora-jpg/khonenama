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
      <h3>سایت اشتراکی چیست؟</h3>
      <p>سایت مستقل با برند خودتان؛ به‌جای هزینه ساخت از صفر، اشتراک می‌پردازید و میزبانی و نگهداری با ماست.</p>
      <ul>
        <li>ظاهر موبایل‌پسند، انتخاب قالب و رنگ متناسب با برند شما</li>
        <li>معرفی، خدمات، نمونه‌کار، قیمت و راه‌های تماس مستقیم</li>
        <li>امکان اتصال دامنه متعلق به خودتان و سئوی مستقل</li>
      </ul>
      <small>این امکانات در برنامه راه‌اندازی سرویس هستند؛ فعال‌سازی پس از آماده‌شدن و اعلام شرایط انجام می‌شود.</small>
      <label className="form-row"><span><input type="checkbox" checked={mode === "both"} onChange={event => onChange(event.target.checked ? "both" : "website")} /> در کنار سایت، غرفه رایگان هم داشته باشم.</span></label>
      <p className="field-hint">سایت اشتراکی در حال آماده‌سازی است. درخواست شما رایگان و بدون تعهد خرید ثبت می‌شود؛ تعرفه قبل از فعال‌سازی اعلام خواهد شد.</p>
      {existing && <small>وضعیت فعلی غرفه شما تا زمان توافق تغییر نمی‌کند.</small>}
    </div>}
  </fieldset>;
}
