"use client";
import { useEffect, useState } from "react";
import { tenantPresenceOptions, type TenantPresenceSelection, type TenantPresence } from "@/lib/tenant-presence";

export default function BusinessPresenceRequest() {
  const [saved, setSaved] = useState<TenantPresenceSelection | null>(null);
  const [mode, setMode] = useState<TenantPresence>("booth");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/api/me/business/presence", { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (!response.ok || !data.ok) throw Error("LOAD_FAILED");
      if (active) { setSaved(data.selection); setMode(data.selection.mode); }
    }).catch(() => { if (active) setMessage("دریافت انتخاب فعلی انجام نشد. صفحه را دوباره بارگذاری کنید."); });
    return () => { active = false; };
  }, []);
  async function save() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/me/business/presence", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }) });
      const data = await response.json();
      if (!response.ok || !data.ok) throw Error("SAVE_FAILED");
      setSaved(data.selection);
      setMessage(mode === "booth" ? "انتخاب غرفه ثبت شد؛ درخواست سایت اختصاصی ندارید." : "درخواست سایت ثبت شد؛ منتظر اعلام شرایط و تأیید شما می‌ماند.");
    } catch { setMessage("ثبت انتخاب انجام نشد. دوباره تلاش کنید."); }
    finally { setBusy(false); }
  }
  return <section className="dashboard-panel glass-panel">
    <span className="section-kicker">انتخاب نوع حضور</span>
    <h2>غرفه یا وب‌سایت اختصاصی</h2>
    <p>شما انتخاب می‌کنید. وب‌سایت مستقل خدمات جداگانه با تعرفه بالاتر خواهد داشت؛ تعرفه و شرایط پیش از خرید اعلام می‌شود.</p>
    <p>ثبت درخواست رایگان و بدون تعهد خرید است؛ هیچ مبلغی دریافت نمی‌شود و غرفه، اشتراک و نمایش فعلی شما تغییر نمی‌کند.</p>
    <fieldset disabled={!saved || busy}>
      <legend>کدام خدمت را می‌خواهید؟</legend>
      {tenantPresenceOptions.map(option => <label key={option.code} className="form-row">
        <span><input type="radio" name="tenant-presence" checked={mode === option.code} onChange={() => setMode(option.code)} /> {option.label}</span>
        <small>{option.description}</small>
      </label>)}
      <button type="button" className="pill-button dark" disabled={!saved || busy || (saved.mode === mode && Boolean(saved.updatedAt))} onClick={() => void save()}>{busy ? "در حال ثبت…" : "ثبت انتخاب"}</button>
    </fieldset>
    {saved && <p>انتخاب ثبت‌شده: <strong>{tenantPresenceOptions.find(option => option.code === saved.mode)?.label}</strong>{saved.mode !== "booth" && "؛ درخواست در انتظار بررسی، سایت هنوز فعال نشده است."}</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}
