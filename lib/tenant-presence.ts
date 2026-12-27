export const tenantPresenceOptions = [
  { code: "booth", label: "فقط غرفه", description: "حضور در فهرست خونه‌نما و استفاده از امکانات غرفه طبق طرح فعلی." },
  { code: "website", label: "فقط سایت اختصاصی", description: "درخواست وب‌سایت مستقل با برند کسب‌وکار، بدون الزام به حضور در فهرست غرفه‌ها." },
  { code: "both", label: "غرفه و سایت اختصاصی", description: "درخواست وب‌سایت مستقل در کنار حضور در فهرست و جذب مشتری خونه‌نما." },
] as const;
export type TenantPresence = typeof tenantPresenceOptions[number]["code"];
export function isTenantPresence(value: unknown): value is TenantPresence {
  return value === "booth" || value === "website" || value === "both";
}
export type TenantPresenceSelection = { mode: TenantPresence; updatedAt: string | null };
export const defaultTenantPresence: TenantPresenceSelection = { mode: "booth", updatedAt: null };
