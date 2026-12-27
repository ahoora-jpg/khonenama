export const tenantSiteThemes = [
  { id: "warm", label: "گرم و طبیعی", colors: { background: "#f8f2e9", ink: "#24251d", accent: "#34554a", panel: "#fff" } },
  { id: "studio", label: "مدرن و مینیمال", colors: { background: "#edf2f7", ink: "#182637", accent: "#244569", panel: "#fff" } },
  { id: "dark", label: "تیره و لوکس", colors: { background: "#1c2226", ink: "#f6f1e7", accent: "#e5bd80", panel: "#2b343a" } },
] as const;
export type TenantSiteTheme = typeof tenantSiteThemes[number]["id"];
export type TenantSiteContent = { name: string; headline: string; description: string; services: string[]; theme: TenantSiteTheme; contactPhone: string };
export type TenantSiteDraft = { content: TenantSiteContent; updatedAt: string | null };
export function defaultSiteContent(name: string): TenantSiteContent {
  return { name: name.slice(0,100), headline: "", description: "", services: [], theme: "warm", contactPhone: "" };
}
function text(value: unknown, max: number): string | null {
  return typeof value === "string" && value.trim().length <= max ? value.trim() : null;
}
export function normalizeTenantSiteContent(input: unknown): TenantSiteContent | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const row = input as Record<string, unknown>;
  if (Object.keys(row).sort().join(",") !== "contactPhone,description,headline,name,services,theme") return null;
  const name = text(row.name,100), headline = text(row.headline,120), description = text(row.description,1500), phone = text(row.contactPhone,25);
  if (!name || name.length < 2 || headline === null || description === null || phone === null) return null;
  const contactPhone = phone.replace(/[۰-۹]/g, c => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/[٠-٩]/g, c => String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace(/[\s()-]/g,"");
  if (contactPhone && !/^\+?[0-9]{7,15}$/.test(contactPhone)) return null;
  if (!Array.isArray(row.services) || row.services.length > 12) return null;
  const services = row.services.map(value => text(value,100));
  if (services.some(value => value === null || !value)) return null;
  const theme = tenantSiteThemes.find(theme => theme.id === row.theme);
  if (!theme) return null;
  return { name, headline, description, services: [...new Set(services as string[])], theme: theme.id, contactPhone };
}
