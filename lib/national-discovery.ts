import type { BusinessCategoryOption, BusinessCategorySlug } from "@/lib/business-taxonomy";

export const NATIONAL_DISCOVERY_CITIES = [
  { slug: "tehran", name: "تهران" }, { slug: "mashhad", name: "مشهد" },
  { slug: "isfahan", name: "اصفهان" }, { slug: "shiraz", name: "شیراز" },
  { slug: "tabriz", name: "تبریز" }, { slug: "karaj", name: "کرج" },
  { slug: "rasht", name: "رشت" }, { slug: "ahvaz", name: "اهواز" },
  { slug: "qom", name: "قم" }, { slug: "yazd", name: "یزد" },
  { slug: "kerman", name: "کرمان" }, { slug: "hamedan", name: "همدان" },
  { slug: "qazvin", name: "قزوین" }, { slug: "arak", name: "اراک" },
  { slug: "urmia", name: "ارومیه" }, { slug: "kermanshah", name: "کرمانشاه" },
  { slug: "bandarabbas", name: "بندرعباس" }, { slug: "sari", name: "ساری" },
  { slug: "gorgan", name: "گرگان" }, { slug: "bushehr", name: "بوشهر" },
  { slug: "sanandaj", name: "سنندج" }, { slug: "ardabil", name: "اردبیل" },
  { slug: "zanjan", name: "زنجان" }, { slug: "birjand", name: "بیرجند" },
  { slug: "bojnurd", name: "بجنورد" }, { slug: "ilam", name: "ایلام" },
  { slug: "khorramabad", name: "خرم‌آباد" }, { slug: "shahrekord", name: "شهرکرد" },
  { slug: "yasuj", name: "یاسوج" }, { slug: "zahedan", name: "زاهدان" },
  { slug: "semnan", name: "سمنان" },
] as const;

export type NationalDiscoveryCity = (typeof NATIONAL_DISCOVERY_CITIES)[number];

/**
 * These initial routes are editorial landing pages, not empty directories.
 * Each has category-specific decision guidance, connected guides/tools and a
 * clear seller path. They can be indexed even before a local booth exists.
 */
export const NATIONAL_DISCOVERY_INDEXABLE_ROUTES: ReadonlyArray<{
  citySlug: NationalDiscoveryCity["slug"];
  categorySlug: BusinessCategorySlug;
  modifiedAt?: string;
}> = [
  { citySlug: "isfahan", categorySlug: "curtain" },
  { citySlug: "isfahan", categorySlug: "flooring" },
  { citySlug: "isfahan", categorySlug: "carpet" },
  { citySlug: "isfahan", categorySlug: "wallpaper" },
  { citySlug: "tehran", categorySlug: "curtain" },
  { citySlug: "mashhad", categorySlug: "curtain" },
  { citySlug: "tehran", categorySlug: "interior-design" },
  { citySlug: "ahvaz", categorySlug: "curtain" },
  { citySlug: "ahvaz", categorySlug: "wallpaper" },
  { citySlug: "tehran", categorySlug: "flooring", modifiedAt: "2026-12-27" },
  { citySlug: "qom", categorySlug: "interior-design", modifiedAt: "2026-12-27" },
  { citySlug: "mashhad", categorySlug: "interior-design", modifiedAt: "2026-12-27" },
];

export function resolveNationalDiscovery(citySlug: string, categorySlug: string, categories: readonly BusinessCategoryOption[]) {
  const city = NATIONAL_DISCOVERY_CITIES.find((item) => item.slug === citySlug);
  const category = categories.find((item) => item.slug === categorySlug);
  return city && category ? { city, category } : null;
}

export function nationalDiscoveryPath(citySlug: string, categorySlug: BusinessCategorySlug) {
  return `/discover/${citySlug}/${categorySlug}`;
}

export function isIndexableNationalDiscoveryRoute(citySlug: string, categorySlug: string) {
  return NATIONAL_DISCOVERY_INDEXABLE_ROUTES.some((route) => route.citySlug === citySlug && route.categorySlug === categorySlug);
}

export function nationalDiscoveryCitiesForCategory(categorySlug: string) {
  return NATIONAL_DISCOVERY_CITIES.filter((city) => isIndexableNationalDiscoveryRoute(city.slug, categorySlug));
}

/** Only link to a published city/category landing for the booth's actual city. */
export function nationalDiscoveryForBusiness(cityName: string, categorySlug: string | null) {
 const city = NATIONAL_DISCOVERY_CITIES.find(item => item.name === cityName.trim());
 const route = city && NATIONAL_DISCOVERY_INDEXABLE_ROUTES.find(item => item.citySlug === city.slug && item.categorySlug === categorySlug);
 return city && route ? {name: city.name, href: nationalDiscoveryPath(city.slug, route.categorySlug)} : null;
}


/** Editorial guidance for three existing city routes backed by published booths.
 * No prices or coverage guarantees; each item helps users prepare a real inquiry.
 */
export const LOCAL_DISCOVERY_EDITORIAL: Readonly<Record<string, {
  intro: string;
  checklist: readonly string[];
  guideSlugs: readonly string[];
}>> = {
  "tehran/flooring": {
    intro: "برای انتخاب کفپوش و اجرای اپوکسی در تهران، وضعیت زیرکار، کاربری محل، متراژ و امکان توقف استفاده از فضا را مشخص کنید. مشخصات و محدودهٔ خدمت را از غرفه‌های منتشرشده مستقیماً بررسی کنید.",
    checklist: [
      "برای آپارتمان، مغازه یا پارکینگ، سطح موجود (بتن، سرامیک یا موزاییک)، رطوبت و ترک‌ها را ثبت و عکس واضح تهیه کنید.",
      "در استعلام کفپوش اپوکسی، هزینهٔ آماده‌سازی کف، پرایمر، لایه‌های پوشش و زمان تحویل قابل استفاده را جداگانه بخواهید؛ برای پارکت و لمینت نیز هزینهٔ زیرسازی و قرنیز را مشخص کنید.",
      "محلهٔ پروژه و محدودیت تردد، دسترسی حمل مصالح و زمان مجاز اجرای کار در ساختمان را پیش از هماهنگی اطلاع دهید."
    ],
    guideSlugs: ["flooring-types-guide", "specialty-flooring-selection-guide", "laminate-installation-guide"]
  },
  "qom/interior-design": {
    intro: "برای طراحی داخلی و بازسازی در قم، به‌ویژه کناف، سقف کاذب، نورپردازی و پوشش‌های دکوراتیو، از نمونه‌کار واقعی شروع کنید و حدود طراحی، مصالح و اجرا را مکتوب کنید.",
    checklist: [
      "ابعاد و ارتفاع سقف، محل تأسیسات و نوع نور مورد نیاز را ثبت کنید. اگر سقف کاذب یا لاین نوری مدنظر است، نقشهٔ جانمایی و دسترسی آینده به تأسیسات را بخواهید.",
      "برای میکروسمنت یا بازسازی دیوار، وضعیت فعلی سطح و نیاز به ترمیم را همراه عکس بفرستید؛ آماده‌سازی، مصالح، اجرا و تحویل را جدا استعلام کنید.",
      "در درخواست قیمت، نوع فضا، محلهٔ قم، زمان مجاز کار و امکان بازدید را مشخص کنید؛ حدود خدمات هر غرفه را قبل از توافق بپرسید."
    ],
    guideSlugs: ["knauf-false-ceiling-guide", "microcement-interior-wall-guide", "interior-lighting-guide"]
  },
  "mashhad/interior-design": {
    intro: "برای طراحی و بازسازی داخلی در مشهد، به‌ویژه انتخاب سنگ دکوراتیو، کورین یا کوارتز برای صفحهٔ کابینت، مشخصات متریال و جزئیات نصب را همراه نمونه‌کار مقایسه کنید.",
    checklist: [
      "عرض و طول صفحه، محل سینک و اجاق، لبه‌ها و جهت دسترسی به محل نصب را اندازه بگیرید؛ برای برآورد اولیه عکس و نقشهٔ موجود را آماده کنید.",
      "در مقایسهٔ کورین و کوارتز، جنس و برند دقیق صفحه، ضخامت، اتصال‌ها، ابزار لبه و شرایط نگهداری را از مجری بخواهید؛ فقط قیمت هر متر را مقایسه نکنید.",
      "محلهٔ پروژه در مشهد، طبقه و محدودیت حمل قطعات را مشخص کنید و ساخت، حمل، نصب، آب‌بندی و شرایط تحویل را جداگانه استعلام کنید."
    ],
    guideSlugs: ["interior-decorative-stone-guide", "cabinet-hardware-selection-guide", "interior-decoration-budget-priority-guide"]
  }
};
export function getNationalLocalEditorial(citySlug: string, categorySlug: string) {
  return LOCAL_DISCOVERY_EDITORIAL[`${citySlug}/${categorySlug}`] ?? null;
}
