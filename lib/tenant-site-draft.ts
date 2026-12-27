export const tenantSiteThemes = [
  { id: "warm", label: "گرم و طبیعی", colors: { background: "#f8f2e9", ink: "#24251d", accent: "#34554a", panel: "#fff" } },
  { id: "studio", label: "مدرن و مینیمال", colors: { background: "#edf2f7", ink: "#182637", accent: "#244569", panel: "#fff" } },
  { id: "dark", label: "تیره و لوکس", colors: { background: "#1c2226", ink: "#f6f1e7", accent: "#e5bd80", panel: "#2b343a" } },
] as const;
export type TenantSiteTheme = typeof tenantSiteThemes[number]["id"];
export const tenantSiteLocales = ["fa", "en"] as const;
export type TenantSiteLocale = typeof tenantSiteLocales[number];
export type TenantSiteLocaleContent = { name: string; headline: string; description: string; services: string[] };
export const MAX_TENANT_CATALOG_ITEMS=16;
export const tenantCatalogCurrencies=["TOMAN"] as const;
export type TenantCatalogCurrency=typeof tenantCatalogCurrencies[number];
export type TenantCatalogPrice={mode:"quote";amount:null;currency:null}|{mode:"fixed";amount:string;currency:TenantCatalogCurrency};
export type TenantCatalogLocale={title:string;description:string;unit:string};
export type TenantCatalogItem={id:string;kind:"product"|"service";locales:Record<TenantSiteLocale,TenantCatalogLocale|null>;price:TenantCatalogPrice;updatedAt:string|null;priceUpdatedAt:string|null};
export type TenantSiteContent = { defaultLocale: TenantSiteLocale; locales: Record<TenantSiteLocale, TenantSiteLocaleContent | null>; theme: TenantSiteTheme; contactPhone: string; catalog:TenantCatalogItem[] };
export type TenantSiteDraft = { content: TenantSiteContent; updatedAt: string | null };
export function isTenantSiteLocale(value: unknown): value is TenantSiteLocale {
  return value === "fa" || value === "en";
}
export function emptyLocaleContent(name = ""): TenantSiteLocaleContent {
  return { name: name.slice(0,100), headline: "", description: "", services: [] };
}
export function defaultSiteContent(name: string): TenantSiteContent {
  return { defaultLocale: "fa", locales: { fa: emptyLocaleContent(name), en: null }, theme: "warm", contactPhone: "", catalog:[] };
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
const dateIso=(value:unknown):value is string=>typeof value==="string"&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
const asciiDigits=(value:string)=>value.replace(/[۰-۹]/g,c=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(c))).replace(/[٠-٩]/g,c=>String("٠١٢٣٤٥٦٧٨٩".indexOf(c))).replace(/٫/g,".");
function normalizeCatalogPrice(input:unknown):TenantCatalogPrice|null{
  const row=record(input);
  if(!row||!exactKeys(row,"amount,currency,mode"))return null;
  if(row.mode==="quote")return row.amount===null&&row.currency===null?{mode:"quote",amount:null,currency:null}:null;
  if(row.mode!=="fixed"||typeof row.amount!=="string"||!tenantCatalogCurrencies.includes(row.currency as TenantCatalogCurrency))return null;
  const amount=asciiDigits(row.amount.trim()),currency=row.currency as TenantCatalogCurrency;
  const valid=/^(0|[1-9][0-9]{0,11})$/;
  if(!valid.test(amount))return null;
  return {mode:"fixed",amount,currency};
}
function normalizeCatalogLocale(input:unknown,price:TenantCatalogPrice):TenantCatalogLocale|null{
  const row=record(input);
  if(!row||!exactKeys(row,"description,title,unit"))return null;
  const title=text(row.title,80),description=text(row.description,200),unit=text(row.unit,30);
  if(!title||title.length<2||description===null||unit===null||(price.mode==="fixed"&&!unit))return null;
  return {title,description,unit};
}
function normalizeCatalog(input:unknown,enabled:TenantSiteContent["locales"],allowTimestamp:boolean):TenantCatalogItem[]|null{
  if(!Array.isArray(input)||input.length>MAX_TENANT_CATALOG_ITEMS)return null;
  const items:TenantCatalogItem[]=[],ids=new Set<string>();
  for(const entry of input){
    const row=record(entry);
    if(!row||!exactKeys(row,allowTimestamp?"id,kind,locales,price,priceUpdatedAt,updatedAt":"id,kind,locales,price")||
       typeof row.id!=="string"||!/^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$/.test(row.id)||ids.has(row.id)||
       (row.kind!=="product"&&row.kind!=="service"))return null;
    const price=normalizeCatalogPrice(row.price),localeRow=record(row.locales);
    if(!price||!localeRow||!exactKeys(localeRow,"en,fa"))return null;
    const fa=localeRow.fa===null?null:normalizeCatalogLocale(localeRow.fa,price);
    const en=localeRow.en===null?null:normalizeCatalogLocale(localeRow.en,price);
    if((localeRow.fa!==null&&!fa)||(localeRow.en!==null&&!en)||(!fa&&!en)||(fa&&!enabled.fa)||(en&&!enabled.en))return null;
    const updatedAt=allowTimestamp?row.updatedAt:null,priceUpdatedAt=allowTimestamp?row.priceUpdatedAt:null;
    if((updatedAt!==null&&!dateIso(updatedAt))||(priceUpdatedAt!==null&&!dateIso(priceUpdatedAt)))return null;
    ids.add(row.id);
    items.push({id:row.id,kind:row.kind,locales:{fa,en},price,updatedAt,priceUpdatedAt});
  }
  return items;
}
export function normalizeTenantSiteContent(input: unknown, acceptStoredTimestamps = true): TenantSiteContent | null {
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
  if (acceptStoredTimestamps && exactKeys(row,"contactPhone,description,headline,name,services,theme")) {
    const fa=normalizeLocale({name:row.name,headline:row.headline,description:row.description,services:row.services});
    return fa ? {defaultLocale:"fa",locales:{fa,en:null},theme:theme.id,contactPhone,catalog:[]} : null;
  }
  const legacy=acceptStoredTimestamps&&exactKeys(row,"contactPhone,defaultLocale,locales,theme");
  if ((!legacy&&!exactKeys(row,"catalog,contactPhone,defaultLocale,locales,theme")) || !isTenantSiteLocale(row.defaultLocale)) return null;
  const locales=record(row.locales);
  if (!locales || !exactKeys(locales,"en,fa")) return null;
  const fa=locales.fa===null ? null : normalizeLocale(locales.fa);
  const en=locales.en===null ? null : normalizeLocale(locales.en);
  if ((locales.fa!==null && !fa) || (locales.en!==null && !en) || !(row.defaultLocale==="fa" ? fa : en)) return null;
  const catalog=legacy?[]:normalizeCatalog(row.catalog,{fa,en},acceptStoredTimestamps);
  return catalog?{defaultLocale:row.defaultLocale,locales:{fa,en},theme:theme.id,contactPhone,catalog}:null;
}
// Browser writes cannot assert a last-updated date. Older shapes are read-only to prevent
// a stale client from silently deleting a catalog introduced by a newer editor.
export function normalizeTenantSiteDraftInput(input:unknown):TenantSiteContent|null {
  return normalizeTenantSiteContent(input,false);
}
export function normalizeStoredTenantSiteContent(input:unknown):TenantSiteContent|null{
  const content=normalizeTenantSiteContent(input);
  return content&&content.catalog.every(item=>dateIso(item.updatedAt)&&dateIso(item.priceUpdatedAt))?content:null;
}
export function tenantSiteDraftInput(content:TenantSiteContent){
  return {...content,catalog:content.catalog.map(({updatedAt:_,priceUpdatedAt:__,...item})=>item)};
}
/** Set per-entry timestamp exclusively from server time, preserving unchanged entries. */
export function stampTenantCatalog(next:TenantSiteContent,previous:TenantSiteContent,updatedAt:string):TenantSiteContent {
  if(!dateIso(updatedAt))throw Error("INVALID_SERVER_TIME");
  const old=new Map(previous.catalog.map(item=>[item.id,item]));
  const comparable=({updatedAt:_,priceUpdatedAt:__,...item}:TenantCatalogItem)=>JSON.stringify(item);
  const pricing=(item:TenantCatalogItem)=>JSON.stringify({price:item.price,units:{fa:item.locales.fa?.unit??null,en:item.locales.en?.unit??null}});
  return {...next,catalog:next.catalog.map(item=>{
    const prior=old.get(item.id);
    return {...item,updatedAt:prior&&dateIso(prior.updatedAt)&&comparable(prior)===comparable(item)?prior.updatedAt:updatedAt,priceUpdatedAt:prior&&dateIso(prior.priceUpdatedAt)&&pricing(prior)===pricing(item)?prior.priceUpdatedAt:updatedAt};
  })};
}
// The publication layer requires a complete, explicitly supplied version in every enabled locale.
// A draft may intentionally be incomplete, but it can never be served as a public snapshot.
export function isTenantSiteReady(content: TenantSiteContent): boolean {
  return tenantSiteLocales.every(locale=>{
    const value=content.locales[locale];
    return !value || Boolean(value.name && value.headline && value.description);
  }) && Boolean(content.locales[content.defaultLocale]) && content.catalog.every(item=>dateIso(item.updatedAt)&&dateIso(item.priceUpdatedAt));
}
export const tenantSiteCopy = {
  fa: { language: "فارسی", introduction: "معرفی", services: "خدمات ما", contact: "تماس با ما", headline: "عنوان سایت شما", description: "متن معرفی کسب‌وکار اینجا نمایش داده می‌شود.", preview: "نمای خصوصی سایت", call: "تماس تلفنی", catalog:"محصولات و خدمات", product:"محصول", service:"خدمت", quote:"استعلام قیمت", priceUnset:"قیمت وارد نشده", updated:"زمان آخرین ثبت قیمت", detailsUpdated:"زمان آخرین ثبت مشخصات" },
  en: { language: "English", introduction: "About", services: "Our services", contact: "Contact us", headline: "Your website headline", description: "Your business introduction goes here.", preview: "Private website preview", call: "Call us", catalog:"Products and services", product:"Product", service:"Service", quote:"Request a quote", priceUnset:"Price not set", updated:"Price last saved", detailsUpdated:"Details last saved" },
} as const;
export function tenantSiteView(content: TenantSiteContent, locale: TenantSiteLocale) {
  const localized=content.locales[locale];
  if (!localized) return null;
  const theme=tenantSiteThemes.find(theme=>theme.id===content.theme) || tenantSiteThemes[0];
  const catalog=content.catalog.flatMap(item=>{
    const value=item.locales[locale];
    if(!value)return [];
    const copy=tenantSiteCopy[locale];
    const currency=locale==="fa"?"تومان":"Toman";
    const priceLabel=item.price.mode==="quote"?copy.quote:!normalizeCatalogPrice(item.price)||!value.unit.trim()?copy.priceUnset:`${new Intl.NumberFormat(locale==="fa"?"fa-IR":"en-US",{maximumFractionDigits:0}).format(Number(item.price.amount))} ${currency} / ${value.unit}`;
    const label=(date:string|null)=>date&&dateIso(date)?new Intl.DateTimeFormat(locale==="fa"?"fa-IR":"en-US",{year:"numeric",month:"short",day:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"UTC"}).format(new Date(date))+" UTC":null;
    return [{...value,id:item.id,kindLabel:copy[item.kind],priceLabel,updatedAt:item.updatedAt,updatedLabel:label(item.updatedAt),priceUpdatedAt:item.priceUpdatedAt,priceUpdatedLabel:label(item.priceUpdatedAt)}];
  });
  return { locale, dir: locale==="fa" ? "rtl" as const : "ltr" as const, localized, colors:theme.colors, contactPhone:content.contactPhone, copy:tenantSiteCopy[locale], catalog, available:tenantSiteLocales.filter(language=>Boolean(content.locales[language])) };
}
export type TenantSiteView = NonNullable<ReturnType<typeof tenantSiteView>>;
