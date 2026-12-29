"use client";
import AdminWebsiteLifecycle from "@/components/AdminWebsiteLifecycle";
import { useEffect, useState } from "react";
type Item = { business_id: number; business_name: string; business_slug: string; city: string; requested_mode: "website" | "both"; updated_at: string };
export default function AdminTenantPresenceRequests() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [message, setMessage] = useState("");
  async function load() {
    setMessage("");
    try {
      const response = await fetch("/api/admin/tenant-presence", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok || !data.ok) throw Error("LOAD_FAILED");
      setItems(data.requests);
    } catch { setMessage("دریافت درخواست‌ها انجام نشد."); }
  }
  useEffect(() => { void load(); }, []);
  return <section className="dashboard-panel glass-panel">
    <h2>درخواست‌های سایت اختصاصی</h2>
    <p>این درخواست‌ها خرید یا فعال‌سازی نیستند. شرایط و هزینه اشتراک جداگانه اعلام می‌شود؛ همه سایت‌ها روی نشانی خونه‌نما هستند.</p>
    <button className="pill-button" type="button" onClick={() => void load()}>تازه‌سازی</button>
    {message && <p role="status">{message}</p>}
    {items?.length === 0 && <p>درخواستی ثبت نشده است.</p>}
    <AdminWebsiteLifecycle/>
    {items?.map(item => <article key={item.business_id} className="category-seo-copy-card">
      <h3>{item.business_name}</h3>
      <p>{item.city} · {item.requested_mode === "website" ? "فقط سایت اختصاصی" : "غرفه و سایت اختصاصی"}</p>
      <p>ثبت: <time dateTime={item.updated_at}>{new Date(item.updated_at).toLocaleDateString("fa-IR")}</time></p>
      <a href={"/business/" + encodeURIComponent(item.business_slug)}>مشاهده پروفایل</a>
    </article>)}
  </section>;
}
