import {tenantAddressSlug} from "./tenant-site-address.ts";
export const tenantSiteEffects=[
 {id:"normal",label:"معمولی و آرام"},
 {id:"glass",label:"شیشه مایع"},
 {id:"mosaic",label:"موزاییک تصویری"},
 {id:"glow",label:"حاشیه نورانی"},
] as const;
export type TenantSiteEffect=typeof tenantSiteEffects[number]["id"];
export const tenantSiteTemplates=[
 {id:"curtain",label:"پرده و دکور",description:"بوتیک صورتی و آبی برقی با عنوان مرکزی، سربرگ دو ردیف و تصاویر پارچه",theme:"flamingo",effect:"normal"},
 {id:"flooring",label:"کفپوش و قیمت",description:"کاتالوگ فنی سرمه‌ای، آبی سنگی و قرمز با فهرست قیمت ردیفی، استعلام سریع",theme:"egyptian",effect:"normal"},
 {id:"designer",label:"نمونه‌کار طراح",description:"پرتره معماری با کرم شنی، سبز زیتونی و صورتی هندوانه‌ای، تایپوگرافی تحریریه و گالری بلند",theme:"sand-mocha",effect:"mosaic"},
 {id:"installer",label:"نصاب و خدمات",description:"طرح رنگ گرم با مسیر خدمات مرحله‌ای و تماس برجسته",theme:"terracotta",effect:"normal"},
 {id:"luxury",label:"گالری لوکس",description:"قاب سینمایی تمام‌عرض، فضای تیره و منوی مینیمال",theme:"dark",effect:"glass"},
 {id:"glass",label:"پرده و شیشه مایع",description:"قاب شیشه‌ای روی تصویر، معرفی آرام و منوی کپسولی",theme:"blush",effect:"glass"},
 {id:"mosaic",label:"موزاییک تصویری",description:"چیدمان نامتقارن تصاویر و قاب‌های سبز ماچا",theme:"matcha",effect:"mosaic"},
 {id:"glow",label:"گالری نورانی",description:"صفحه مشکی لوکس با خطوط طلایی و دکمه نورانی",theme:"black",effect:"glow"},
 {id:"local",label:"فروشگاه محلی",description:"منوی عمودی و ستون معرفی سرخابی کنار محصولات",theme:"fuchsia",effect:"normal"},
] as const;
export type TenantSiteTemplate=typeof tenantSiteTemplates[number]["id"];
export const tenantSiteThemes = [
  { id: "warm", label: "گرم و طبیعی", colors: { background: "#f8f2e9", ink: "#24251d", accent: "#34554a", panel: "#fff" } },
  { id: "studio", label: "مدرن و مینیمال", colors: { background: "#edf2f7", ink: "#182637", accent: "#244569", panel: "#fff" } },
  { id: "dark", label: "تیره و لوکس", colors: { background: "#1c2226", ink: "#f6f1e7", accent: "#e5bd80", panel: "#2b343a" } },
  { id: "neutral", label: "خنثی و روشن", colors: { background: "#f6f3ef", ink: "#25231f", accent: "#6e563c", panel: "#ffffff" } },
  { id: "blush", label: "صورتی ملایم", colors: { background: "#fff0f3", ink: "#39222b", accent: "#98465e", panel: "#fff8fa" } },
  { id: "fuchsia", label: "سرخابی", colors: { background: "#ffeaf5", ink: "#3d1730", accent: "#a10e65", panel: "#fff7fb" } },
  { id: "matcha", label: "سبز ماچا", colors: { background: "#f0f3e7", ink: "#243528", accent: "#48663b", panel: "#fbfcf6" } },
  { id: "terracotta", label: "آجری و کرم", colors: { background: "#f6eadb", ink: "#38251b", accent: "#9b4724", panel: "#fff8ef" } },
  { id: "black", label: "مشکی لوکس", colors: { background: "#161615", ink: "#f6efe0", accent: "#e2c188", panel: "#272522" } },
  { id: "flamingo", label: "صورتی فلامینگو، آلویی و آبی برقی", colors: { background: "#FAC7E1", ink: "#271528", accent: "#004AFD", panel: "#FFF1F8", secondary: "#A5467C" } },
  { id: "sand-mocha", label: "شن ملایم، سبز موکا و صورتی هندوانه‌ای", colors: { background: "#F0E5DB", ink: "#292719", accent: "#474329", panel: "#FFF8F3", secondary: "#FC75B4" } },
  { id: "egyptian", label: "آبی مصری، آبی سنگی و قرمز اسکارلت", colors: { background: "#03203D", ink: "#F2F7FC", accent: "#639CC5", panel: "#102943", secondary: "#EB2F33" } },
] as const;
export type TenantSiteTheme = typeof tenantSiteThemes[number]["id"];
export const tenantSiteLocales = ["fa"] as const;
export type TenantSiteLocale = typeof tenantSiteLocales[number];
export type TenantSiteLocaleContent = { name: string; headline: string; description: string; services: string[] };
export const MAX_TENANT_CATALOG_ITEMS=16;
export const tenantCatalogCurrencies=["TOMAN"] as const;
export type TenantCatalogCurrency=typeof tenantCatalogCurrencies[number];
export type TenantCatalogPrice={mode:"quote";amount:null;currency:null}|{mode:"fixed";amount:string;currency:TenantCatalogCurrency};
export type TenantCatalogLocale={title:string;description:string;unit:string};
export type TenantCatalogItem={id:string;kind:"product"|"service";imageId?:string;locales:Record<TenantSiteLocale,TenantCatalogLocale>;price:TenantCatalogPrice;updatedAt:string|null;priceUpdatedAt:string|null};
export const MAX_TENANT_GALLERY_ITEMS=6;
export type TenantGalleryItem={id:string;alt:string};
export const tenantMediaId=(id:unknown):id is string=>typeof id==="string"&&/^[a-f0-9]{64}$/.test(id);
export type TenantSiteContent = { logoId?:string; addressSlug?:string; defaultLocale: TenantSiteLocale; locales: Record<TenantSiteLocale, TenantSiteLocaleContent>; theme: TenantSiteTheme; template:TenantSiteTemplate; effect:TenantSiteEffect; contactPhone: string; catalog:TenantCatalogItem[]; gallery:TenantGalleryItem[] };
export type TenantSiteDraft = { content: TenantSiteContent; updatedAt: string | null };
export function isTenantSiteLocale(value: unknown): value is TenantSiteLocale {
  return value === "fa";
}
export function emptyLocaleContent(name = ""): TenantSiteLocaleContent {
  return { name: name.slice(0,100), headline: "", description: "", services: [] };
}
export function defaultSiteContent(name: string): TenantSiteContent {
  return { defaultLocale: "fa", locales: { fa: emptyLocaleContent(name) }, theme: "warm", template:"local",effect:"normal", contactPhone: "", catalog:[],gallery:[] };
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
    if(!row||!(exactKeys(row,allowTimestamp?"id,kind,locales,price,priceUpdatedAt,updatedAt":"id,kind,locales,price")||exactKeys(row,allowTimestamp?"id,imageId,kind,locales,price,priceUpdatedAt,updatedAt":"id,imageId,kind,locales,price"))||(row.imageId!==undefined&&!tenantMediaId(row.imageId))||
       typeof row.id!=="string"||!/^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$/.test(row.id)||ids.has(row.id)||
       (row.kind!=="product"&&row.kind!=="service"))return null;
    const price=normalizeCatalogPrice(row.price),localeRow=record(row.locales);
    if(!price||!localeRow||!(exactKeys(localeRow,"fa")||(allowTimestamp&&exactKeys(localeRow,"en,fa")&&localeRow.en===null)))return null;
    const fa=normalizeCatalogLocale(localeRow.fa,price);
    if(!fa||!enabled.fa)return null;
    const updatedAt=allowTimestamp?row.updatedAt:null,priceUpdatedAt=allowTimestamp?row.priceUpdatedAt:null;
    if((updatedAt!==null&&!dateIso(updatedAt))||(priceUpdatedAt!==null&&!dateIso(priceUpdatedAt)))return null;
    ids.add(row.id);
    items.push({id:row.id,kind:row.kind,...(typeof row.imageId==="string"?{imageId:row.imageId}:{}),locales:{fa},price,updatedAt,priceUpdatedAt});
  }
  return items;
}
export function normalizeTenantGallery(input:unknown):TenantGalleryItem[]|null{
  if(!Array.isArray(input)||input.length>MAX_TENANT_GALLERY_ITEMS)return null;
  const items:TenantGalleryItem[]=[],ids=new Set<string>();
  for(const entry of input){
    const row=record(entry);
    if(!row||!exactKeys(row,"alt,id")||!tenantMediaId(row.id)||ids.has(row.id))return null;
    const alt=text(row.alt,160);
    if(!alt||alt.length<2||/[<>]/.test(alt))return null;
    ids.add(row.id);items.push({id:row.id,alt});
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
  // Read and accept this exact shape, retain its Persian content.
  if (acceptStoredTimestamps && exactKeys(row,"contactPhone,description,headline,name,services,theme")) {
    const fa=normalizeLocale({name:row.name,headline:row.headline,description:row.description,services:row.services});
    return fa ? {defaultLocale:"fa",locales:{fa},theme:theme.id,template:"local",effect:"normal",contactPhone,catalog:[],gallery:[]} : null;
  }
  const {logoId,...shape}=row;
  if(logoId!==undefined&&!tenantMediaId(logoId))return null;
  const legacy=acceptStoredTimestamps&&exactKeys(shape,"contactPhone,defaultLocale,locales,theme");
  const oldGallery=acceptStoredTimestamps&&exactKeys(shape,"catalog,contactPhone,defaultLocale,gallery,locales,theme");
  const oldCatalog=acceptStoredTimestamps&&exactKeys(shape,"catalog,contactPhone,defaultLocale,locales,theme");
  const oldModern=acceptStoredTimestamps&&exactKeys(shape,"catalog,contactPhone,defaultLocale,gallery,locales,template,theme");
  if ((!legacy&&!oldCatalog&&!oldGallery&&!oldModern&&!exactKeys(shape,"catalog,contactPhone,defaultLocale,effect,gallery,locales,template,theme")&&!exactKeys(shape,"addressSlug,catalog,contactPhone,defaultLocale,effect,gallery,locales,template,theme")) || !isTenantSiteLocale(row.defaultLocale)) return null;
  if(row.addressSlug!==undefined && row.addressSlug!=="" && !tenantAddressSlug(row.addressSlug))return null;
  const locales=record(row.locales);
  if (!locales || !(exactKeys(locales,"fa")||(acceptStoredTimestamps&&exactKeys(locales,"en,fa")&&locales.en===null))) return null;
  const fa=normalizeLocale(locales.fa);
  if (!fa) return null;
  const catalog=legacy?[]:normalizeCatalog(row.catalog,{fa},acceptStoredTimestamps);
  const gallery=legacy||oldCatalog?[]:normalizeTenantGallery(row.gallery);
  const template=legacy||oldCatalog||oldGallery?"local":tenantSiteTemplates.find(t=>t.id===row.template)?.id;
  const effect=legacy||oldCatalog||oldGallery||oldModern?(tenantSiteTemplates.find(t=>t.id===template)?.effect??"normal"):tenantSiteEffects.find(e=>e.id===row.effect)?.id;
  const refs=new Set(gallery?.map(image=>image.id));
  if((logoId!==undefined&&!refs.has(String(logoId)))||catalog?.some(item=>item.imageId&&!refs.has(item.imageId)))return null;
  return catalog&&gallery&&template&&effect?{...(typeof logoId==="string"?{logoId}:{}),...(typeof row.addressSlug==="string"?{addressSlug:row.addressSlug}:{}),defaultLocale:"fa",locales:{fa},theme:theme.id,template,effect,contactPhone,catalog,gallery}:null;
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
  const pricing=(item:TenantCatalogItem)=>JSON.stringify({price:item.price,unit:item.locales.fa.unit});
  return {...next,catalog:next.catalog.map(item=>{
    const prior=old.get(item.id);
    return {...item,updatedAt:prior&&dateIso(prior.updatedAt)&&comparable(prior)===comparable(item)?prior.updatedAt:updatedAt,priceUpdatedAt:prior&&dateIso(prior.priceUpdatedAt)&&pricing(prior)===pricing(item)?prior.priceUpdatedAt:updatedAt};
  })};
}
// The publication layer requires a complete, explicitly supplied Persian content.
// A draft may intentionally be incomplete, but it can never be served as a public snapshot.
export function isTenantSiteReady(content: TenantSiteContent): boolean {
  return tenantSiteLocales.every(locale=>{
    const value=content.locales[locale];
    return !value || Boolean(value.name && value.headline && value.description);
  }) && Boolean(content.locales[content.defaultLocale]) && content.catalog.every(item=>dateIso(item.updatedAt)&&dateIso(item.priceUpdatedAt));
}
export const tenantSiteCopy = {
  fa: { language: "فارسی", introduction: "معرفی", services: "خدمات ما", contact: "تماس با ما", headline: "عنوان سایت شما", description: "متن معرفی کسب‌وکار اینجا نمایش داده می‌شود.", preview: "نمای خصوصی سایت", call: "تماس تلفنی", catalog:"محصولات و خدمات", product:"محصول", service:"خدمت", quote:"استعلام قیمت", priceUnset:"قیمت وارد نشده", updated:"زمان آخرین ثبت قیمت", detailsUpdated:"زمان آخرین ثبت مشخصات" },
} as const;
export function tenantSiteView(content: TenantSiteContent, locale: TenantSiteLocale) {
  if(locale!=="fa")return null;
  const localized=content.locales.fa;
  if (!localized) return null;
  const theme=tenantSiteThemes.find(theme=>theme.id===content.theme) || tenantSiteThemes[0];
  const catalog=content.catalog.flatMap(item=>{
    const value=item.locales[locale];
    if(!value)return [];
    const copy=tenantSiteCopy[locale];
    const currency="تومان";
    const priceLabel=item.price.mode==="quote"?copy.quote:!normalizeCatalogPrice(item.price)||!value.unit.trim()?copy.priceUnset:`${new Intl.NumberFormat("fa-IR",{maximumFractionDigits:0}).format(Number(item.price.amount))} ${currency} / ${value.unit}`;
    const label=(date:string|null)=>date&&dateIso(date)?new Intl.DateTimeFormat("fa-IR",{year:"numeric",month:"short",day:"numeric",hour:"2-digit",minute:"2-digit",timeZone:"UTC"}).format(new Date(date))+" UTC":null;
    return [{...value,id:item.id,imageId:item.imageId,kindLabel:copy[item.kind],priceLabel,updatedAt:item.updatedAt,updatedLabel:label(item.updatedAt),priceUpdatedAt:item.priceUpdatedAt,priceUpdatedLabel:label(item.priceUpdatedAt)}];
  });
  return { locale, dir: "rtl" as const, localized, colors:theme.colors, template:content.template, effect:content.effect, contactPhone:content.contactPhone, copy:tenantSiteCopy[locale], catalog, logoId:content.logoId, gallery:content.gallery };
}
export type TenantSiteView = NonNullable<ReturnType<typeof tenantSiteView>>;
