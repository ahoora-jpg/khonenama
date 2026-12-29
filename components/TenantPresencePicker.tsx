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
      <h3>سایت خودت را داشته باش؛ بدون دردسر طراحی سایت!</h3>
      <p>با سایت اشتراکی، سایت اینترنتی خودت را داری. حتی وقتی مغازه بسته است، مشتری می‌تواند وارد سایتت شود و محصولات، قیمت‌ها و نمونه‌کارهایت را ببیند.</p>
      <ul>
        <li>به‌جای پرداخت هزینه طراحی سایت از صفر، اشتراک می‌پردازی.</li>
        <li>قالب آماده، رنگ و عکس‌های سایتت را خودت انتخاب می‌کنی.</li>
        <li>با گوشی مدل‌های جدید و قیمت‌ها را تغییر می‌دهی؛ لازم نیست برای هر تغییر به طراح سایت پول بدهی.</li>
        <li>مشتری مستقیم با تو تماس می‌گیرد و قیمت می‌پرسد.</li>
        <li>لینک سایتت در خونه‌نما را در واتساپ، اینستاگرام و کارت ویزیت می‌گذاری.</li>
      </ul>
      <p>نیازی به دانش کامپیوتر و طراحی سایت نیست؛ کارهای فنی و نگهداری با ماست، تو کسب‌وکارت را مدیریت کن.</p>
      <small>این امکانات قرار است در سرویس ارائه شوند؛ فعال‌سازی پس از آماده‌شدن و اعلام هزینه اشتراک است.</small>
      <label className="form-row"><span><input type="checkbox" checked={mode === "both"} onChange={event => onChange(event.target.checked ? "both" : "website")} /> در کنار سایت، غرفه رایگان هم داشته باشم.</span></label>
      <p className="field-hint">سایت اشتراکی در حال آماده‌سازی است. درخواست شما رایگان و بدون تعهد خرید ثبت می‌شود؛ تعرفه قبل از فعال‌سازی اعلام خواهد شد.</p>
      {existing && <small>وضعیت فعلی غرفه شما تا زمان توافق تغییر نمی‌کند.</small>}
    </div>}
  </fieldset>;
}
