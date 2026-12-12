import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BusinessSessionGuard from "@/components/BusinessSessionGuard";
import { ShieldCheck, Store } from "lucide-react";

export const metadata: Metadata = {
  title: "وضعیت غرفه | پنل کسب‌وکار",
  robots: { index: false, follow: false },
};

export default function BillingPage() {
  return (
    <main>
      <Header />
      <section className="inner-page dashboard-page">
        <div className="shell">
          <BusinessSessionGuard nextPath="/dashboard/billing">
          <div className="dashboard-heading">
            <div>
              <span className="section-kicker">وضعیت غرفه</span>
              <h1>ثبت غرفه رایگان است</h1>
              <p>در حال حاضر همهٔ غرفه‌ها با شرایط فعلی ثبت‌نام رایگان فعالیت می‌کنند. خرید یا انتخاب پلن در سایت نمایش داده نمی‌شود.</p>
            </div>
            <a className="pill-button" href="/dashboard">بازگشت به داشبورد</a>
          </div>

          <section className="dashboard-panel glass-panel">
            <ShieldCheck size={22} />
            <h2>شرایط فعلی ثبت‌نام</h2>
            <p>اطلاعات غرفه، خدمات، محدوده فعالیت، راه تماس و فرآیند بررسی مانند قبل باقی می‌ماند. برای تکمیل یا ویرایش پروفایل به داشبورد برگردید.</p>
            <a className="pill-button dark" href="/dashboard/profile"><Store size={17} /> تکمیل پروفایل غرفه</a>
          </section>
          </BusinessSessionGuard>
        </div>
      </section>
      <Footer />
    </main>
  );
}
