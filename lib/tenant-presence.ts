export const tenantPresenceOptions = [
  { code: "booth", label: "غرفه رایگان", description: "در خونه‌نما دیده شوید؛ خدمات، نمونه‌کار و راه تماس خود را معرفی کنید." },
  { code: "website", label: "سایت اشتراکی", description: "وب‌سایت مستقل با نام و ظاهر کسب‌وکارتان، با اشتراک جداگانه." },
  { code: "both", label: "غرفه رایگان و سایت اشتراکی", description: "سایت مستقل در کنار معرفی و جذب مشتری از خونه‌نما." },
] as const;
export type TenantPresence = typeof tenantPresenceOptions[number]["code"];
export function isTenantPresence(value: unknown): value is TenantPresence {
  return value === "booth" || value === "website" || value === "both";
}
export type TenantPresenceSelection = { mode: TenantPresence; updatedAt: string | null };
export const defaultTenantPresence: TenantPresenceSelection = { mode: "booth", updatedAt: null };
