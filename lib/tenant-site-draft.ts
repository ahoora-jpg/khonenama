export const tenantSiteThemes = [
  { id: "warm", label: "گرم و طبیعی", colors: { background: "#f8f2e9", ink: "#24251d", accent: "#34554a", panel: "#fff" } },
  { id: "studio", label: "مدرن و مینیمال", colors: { background: "#edf2f7", ink: "#182637", accent: "#244569", panel: "#fff" } },
  { id: "dark", label: "تیره و لوکس", colors: { background: "#1c2226", ink: "#f6f1e7", accent: "#e5bd80", panel: "#2b343a" } },
] as const;
export type TenantSiteTheme = typeof tenantSiteThemes[number]["id"];
export const tenantSiteLocales = ["fa", "en"] as const;
export type TenantSiteLocale = typeof tenantSiteLocales[number];
export type TenantSiteLocaleContent = { name: string; headline: string; description: string; services: string[] };
export type TenantSiteContent = { defaultLocale: TenantSiteLocale; locales: Record<TenantSiteLocale, TenantSiteLocaleContent | null>; theme: TenantSiteTheme; contactPhone: string };
export type TenantSiteDraft = { content: TenantSiteContent; updatedAt: string | null };
export function isTenantSiteLocale(value: unknown): value is TenantSiteLocale {
  return value === "fa" || value === "en";
}
export function emptyLocaleContent(name = ""): TenantSiteLocaleContent {
  return { name: name.slice(0,100), headline: "", description: "", services: [] };
}
export function defaultSiteContent(name: string): TenantSiteContent {
  return { defaultLocale: "fa", locales: { fa: emptyLocaleContent(name), en: null }, theme: "warm", contactPhone: "" };
}
function record(input: unknown): Record<string, unknown> | null {
  return input !== null && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : null;
}
function exactKeys(row: Record<string, unknown>, keys: string): boolean {
  return Object.keys(row).sort().join(",") === keys;
}
function text(value: unknown, max: number): string | null {
  return typeof value === "string" && value.trim().length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)
    ? value.trim() : null;
}
function normalizeLocale(input: unknown): TenantSiteLocaleContent | null {
  const row=record(input);
  if (!row || !exactKeys(row,"description,headline,name,services")) return null;
  const name=text(row.name,100), headline=text(row.headline,120), description=text(row.description,1500);
  if (!name || name.length<2 || headline===null || description===null) return null;
  if (!Array.isArray(row.services) || row.services.length>12) return null;
  const services=row.services.map(value=>text(value,100));
  if (services.some(value=>value===null || !value)) return null;
  return { name, headline, description, services: [...new Set(services as string[])] };
}
export function normalizeTenantSiteContent(input: unknown): TenantSiteContent | null {
  const row=record(input);
  if (!row) return null;
  const phone=text(row.contactPhone,25);
  if (phone===null) return null;
  const contactPhone=phone.replace(/[۰-۹]/g,c=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/[٠-٩]/g,c=>String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace(/[\s()-]/g,"");
  if (contactPhone && !/^\+?[0-9]{7,15}$/.test(contactPhone)) return null;
  const theme=tenantSiteThemes.find(theme=>theme.id===row.theme);
  if (!theme) return null;
  // Existing draft JSON from the first prototype is a Persian-only draft.
  // Read and accept this exact shape, never infer or fabricate its English text.
  if (exactKeys(row,"contactPhone,description,headline,name,services,theme")) {
    const fa=normalizeLocale({name:row.name,headline:row.headline,description:row.description,services:row.services});
    return fa ? {defaultLocale:"fa",locales:{fa,en:null},theme:theme.id,contactPhone} : null;
  }
  if (!exactKeys(row,"contactPhone,defaultLocale,locales,theme") || !isTenantSiteLocale(row.defaultLocale)) return null;
  const locales=record(row.locales);
  if (!locales || !exactKeys(locales,"en,fa")) return null;
  const fa=locales.fa===null ? null : normalizeLocale(locales.fa);
  const en=locales.en===null ? null : normalizeLocale(locales.en);
  if ((locales.fa!==null && !fa) || (locales.en!==null && !en) || !(row.defaultLocale==="fa" ? fa : en)) return null;
  return {defaultLocale:row.defaultLocale,locales:{fa,en},theme:theme.id,contactPhone};
}
// The publication layer requires a complete, explicitly supplied version in every enabled locale.
// A draft may intentionally be incomplete, but it can never be served as a public snapshot.
export function isTenantSiteReady(content: TenantSiteContent): boolean {
  return tenantSiteLocales.every(locale=>{
    const value=content.locales[locale];
    return !value || Boolean(value.name && value.headline && value.description);
  }) && Boolean(content.locales[content.defaultLocale]);
}
export const tenantSiteCopy = {
  fa: { language: "فارسی", introduction: "معرفی", services: "خدمات ما", contact: "تماس با ما", headline: "عنوان سایت شما", description: "متن معرفی کسب‌وکار اینجا نمایش داده می‌شود.", preview: "نمای خصوصی سایت", call: "تماس تلفنی" },
  en: { language: "English", introduction: "About", services: "Our services", contact: "Contact us", headline: "Your website headline", description: "Your business introduction goes here.", preview: "Private website preview", call: "Call us" },
} as const;
export function tenantSiteView(content: TenantSiteContent, locale: TenantSiteLocale) {
  const localized=content.locales[locale];
  if (!localized) return null;
  const theme=tenantSiteThemes.find(theme=>theme.id===content.theme) || tenantSiteThemes[0];
  return { locale, dir: locale==="fa" ? "rtl" as const : "ltr" as const, localized, colors:theme.colors, contactPhone:content.contactPhone, copy:tenantSiteCopy[locale], available:tenantSiteLocales.filter(language=>Boolean(content.locales[language])) };
}
export type TenantSiteView = NonNullable<ReturnType<typeof tenantSiteView>>;
