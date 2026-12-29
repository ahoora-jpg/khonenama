import {defaultSiteContent,tenantSiteTemplates,tenantSiteView,type TenantSiteContent,type TenantSiteTemplate,type TenantSiteTheme,type TenantSiteEffect} from "./tenant-site-draft.ts";
import {renderTenantSiteHtml} from "./server/tenant-site-html.ts";

// Design-only sample businesses; six unique existing editorial sets and nine unique generated hypothetical images. Never presented as actual projects.
// Never call these helpers to populate a tenant draft. The picker only passes the template ID.
const existingSamples={
  "curtain": {
    "name": "پرده‌سرای نُوار",
    "headline": "نور را به خانه دعوت کنید",
    "description": "پرده‌های پارچه‌ای، شید و کرکره برای هر پنجره؛ از انتخاب پارچه تا اندازه‌گیری و دوخت اختصاصی، با هماهنگی رنگ و فضای خانه.",
    "services": [
      "مشاوره انتخاب پارچه",
      "اندازه‌گیری پنجره",
      "دوخت سفارشی",
      "نصب پرده و ریل"
    ],
    "products": [
      {
        "title": "پرده حریر",
        "description": "پارچه سبک برای نشیمن پرنور",
        "unit": "متر",
        "amount": "390000"
      },
      {
        "title": "شید رول",
        "description": "کنترل نور برای اتاق کار",
        "unit": "متر مربع",
        "amount": "870000"
      },
      {
        "title": "پرده کرکره‌ای",
        "description": "تنظیم نور و حریم خصوصی",
        "unit": "متر مربع",
        "amount": "990000"
      }
    ],
    "images": [
      {"src":"/images/editorial/photo-1780817612741-f8f3785d9908.webp","alt":"حریر و نور طبیعی نشیمن"},
      {"src":"/images/editorial/photo-1518002903142-1f4ef6851390.webp","alt":"کرکره چوبی در نور عصر"},
      {"src":"/images/editorial/photo-1598242822528-182185460969.webp","alt":"جزئیات پرده کرکره‌ای"}
    ]
  },
  "flooring": {
    "name": "کف‌پوش خانه‌چوب",
    "headline": "از اولین قدم، تفاوت را حس کنید",
    "description": "مجموعه‌ای از پارکت، لمینت و کفپوش برای خانه و دفتر. انتخاب بر اساس دوام، رنگ، بودجه و نوع فضای شما.",
    "services": [
      "مشاوره متریال و رنگ",
      "محاسبه متراژ",
      "آماده‌سازی زیرکار",
      "نصب و اجرای کفپوش"
    ],
    "products": [
      {
        "title": "لمینت بلوط روشن",
        "description": "طرح طبیعی، مناسب پذیرایی",
        "unit": "متر مربع",
        "amount": "780000"
      },
      {
        "title": "پارکت چوبی",
        "description": "چیدمان جناغی برای فضای مدرن",
        "unit": "متر مربع",
        "amount": "2350000"
      },
      {
        "title": "کفپوش وینیل",
        "description": "گزینه کاربردی برای محیط پرتردد",
        "unit": "متر مربع",
        "amount": "590000"
      }
    ],
    "images": [
      {"src":"/images/editorial/photo-1722942117261-ec876f53cc5b.webp","alt":"پارکت جناغی کنار فرش روشن"},
      {"src":"/images/editorial/photo-1624900044729-fe57757bbaaa.webp","alt":"کف چوبی در فضای مینیمال"},
      {"src":"/images/editorial/photo-1628745750110-c8ddcdad2c15.webp","alt":"کفپوش روشن در نشیمن بزرگ"}
    ]
  },
  "designer": {
    "name": "استودیو خط و فضا",
    "headline": "فضایی که داستان شما را می‌گوید",
    "description": "طراحی داخلی خانه‌ها و فضاهای کاری با ترکیب نور، مصالح طبیعی و جزئیات دقیق؛ از کانسپت اولیه تا طرح اجرایی.",
    "services": [
      "طراحی مفهومی",
      "طراحی سه‌بعدی",
      "انتخاب مصالح و مبلمان",
      "نظارت بر اجرا"
    ],
    "products": [
      {
        "title": "طراحی نشیمن",
        "description": "پالت رنگ، مبلمان و نورپردازی",
        "unit": "پروژه",
        "amount": null
      },
      {
        "title": "بازطراحی آشپزخانه",
        "description": "چیدمان کاربردی و متریال مقاوم",
        "unit": "پروژه",
        "amount": null
      },
      {
        "title": "طراحی فضای کاری",
        "description": "ترکیب آرامش و تمرکز",
        "unit": "پروژه",
        "amount": null
      }
    ],
    "images": [
      {"src":"/images/editorial/photo-1600607687920-4e2a09cf159d.webp","alt":"طراحی ستونی و پلکان مدرن"},
      {"src":"/images/editorial/photo-1618221195710-dd6b41faaea6.webp","alt":"نشیمن مدرن با متریال طبیعی"},
      {"src":"/images/editorial/photo-1631048499453-b1342a519efc.webp","alt":"فضای غذاخوری و نورپردازی معاصر"}
    ]
  },
  "installer": {
    "name": "اجرای دقیق خانه‌ساز",
    "headline": "یک نصب درست، یک خانه بی‌دغدغه",
    "description": "اندازه‌گیری، آماده‌سازی و اجرای تجهیزات دکوراسیون؛ مراحل روشن، هماهنگی پیش از نصب و بررسی نهایی کار.",
    "services": [
      "بازدید و اندازه‌گیری",
      "بررسی زیرکار و انتخاب ابزار",
      "نصب و تنظیم نهایی",
      "تحویل و آموزش نگهداری"
    ],
    "products": [
      {
        "title": "نصب ریل و پرده",
        "description": "اندازه‌گیری و نصب متناسب با پنجره",
        "unit": "سفارش",
        "amount": null
      },
      {
        "title": "نصب کفپوش",
        "description": "بررسی زیرکار و اجرای کفپوش",
        "unit": "متر مربع",
        "amount": null
      },
      {
        "title": "اجرای دیوارپوش",
        "description": "برش، تراز و اجرای طرح",
        "unit": "پروژه",
        "amount": null
      }
    ],
    "images": [
      {"src":"/images/editorial/photo-1602612996819-3cd306f68b4e.webp","alt":"کرکره نصب‌شده و نور پنجره"},
      {"src":"/images/editorial/photo-1780672824152-e671d2470d78.webp","alt":"دیوارپوش شیار‌دار روشن"},
      {"src":"/images/editorial/photo-1581688127942-81aa836de621.webp","alt":"نمونه پنجره و فضای داخلی"}
    ]
  },
  "luxury": {
    "name": "گالری آتریوم",
    "headline": "وقار در هر جزئیات",
    "description": "گزیده‌ای از فضاهای شاخص، مبلمان و بافت‌های لوکس؛ انتخاب طراحی برای خانه‌ای با هویت و جزئیات ماندگار.",
    "services": [
      "انتخاب مجموعه دکوراسیون",
      "مشاوره طراحی و چیدمان",
      "انتخاب متریال ممتاز",
      "هماهنگی اجرای اختصاصی"
    ],
    "products": [
      {
        "title": "مجموعه نشیمن کلاسیک",
        "description": "هماهنگی با جزئیات طلایی و چوب",
        "unit": "مجموعه",
        "amount": null
      },
      {
        "title": "مجموعه پارچه‌های نفیس",
        "description": "ترکیب رنگ و بافت برای پرده",
        "unit": "مجموعه",
        "amount": null
      },
      {
        "title": "مشاوره دکور اختصاصی",
        "description": "انتخاب سبک و مواد مناسب فضای شما",
        "unit": "جلسه",
        "amount": null
      }
    ],
    "images": [
      {"src":"/images/editorial/photo-1615874694520-474822394e73.webp","alt":"نشیمن کلاسیک و لوستر شاخص"},
      {"src":"/images/editorial/photo-1661820030641-35d02e9e9b37.webp","alt":"فضای گرم با مبلمان و جزئیات لوکس"},
      {"src":"/images/editorial/photo-1600573472550-8090b5e0745e.webp","alt":"فضای داخلی ویلایی با پنجره بزرگ"}
    ]
  },
  "local": {
    "name": "خانه‌دکور سپیدار",
    "headline": "همه چیز برای تازه کردن خانه",
    "description": "فروشگاه محلی نمونه برای انتخاب پرده، فرش، دیوارپوش و لوازم دکوراسیون؛ با راهنمایی ساده برای خرید متناسب با خانه.",
    "services": [
      "مشاوره رنگ و چیدمان",
      "هماهنگی سفارش",
      "راهنمای نگهداری",
      "انتخاب متناسب با بودجه"
    ],
    "products": [
      {
        "title": "فرش طرح مدرن",
        "description": "طرح‌های قابل هماهنگی با دکور",
        "unit": "عدد",
        "amount": "4300000"
      },
      {
        "title": "دیوارپوش طرح‌دار",
        "description": "تغییر ظاهر دیوار با طرح‌های گرم",
        "unit": "رول",
        "amount": "650000"
      },
      {
        "title": "مجموعه پرده و شید",
        "description": "انتخاب هماهنگ با مبلمان",
        "unit": "سفارش",
        "amount": null
      }
    ],
    "images": [
      {"src":"/images/editorial/photo-1600210492486-724fe5c67fb0.webp","alt":"نشیمن فروشگاه نمونه با فرش و تابلو"},
      {"src":"/images/editorial/photo-1742799431910-985c27143e98.webp","alt":"دیوارپوش طرح گل"},
      {"src":"/images/editorial/photo-1759742268946-8a145d543ac4.webp","alt":"نمونه بافت و طرح فرش"}
    ]
  }
} as const;
const samples={...existingSamples,
 glass:{name:"پرده و پارچه مِه‌آرا",headline:"ظرافتی که با نور جان می‌گیرد",description:"مجموعه‌ای از پارچه‌های حریر، کتان و شیدهای مدرن برای خانه‌ای آرام؛ طراحی و دوخت را متناسب با پنجره و سلیقه شما انجام می‌دهیم.",services:["مشاوره با نمونه پارچه","اندازه‌گیری در محل","دوخت پرده سفارشی","نصب و تنظیم ریل"],products:[{title:"حریر لطیف رز",description:"نور طبیعی با حریم آرام",unit:"متر",amount:null},{title:"پرده کتان روشن",description:"بافت نرم و رنگ خنثی",unit:"متر",amount:null},{title:"شید مینیمال",description:"مناسب پنجره‌های بزرگ",unit:"متر مربع",amount:null}],images:[{src:"/images/tenant-demo-photos/glass-1.webp",alt:"تصویر خیالی نشیمن روشن با پرده صورتی"},{src:"/images/tenant-demo-photos/glass-2.webp",alt:"نمونه خیالی بافت پارچه صورتی و کرم"},{src:"/images/tenant-demo-photos/glass-3.webp",alt:"اتاق خواب نمونه با پرده رز ملایم"}]},
 mosaic:{name:"گالری نقش و برگ",headline:"رنگ و بافت را کنار هم تصور کنید",description:"از پرده و کفپوش تا فرش‌های هماهنگ؛ نمونه‌ها را ببینید و برای انتخاب رنگ و بافت متناسب با فضای خود از ما راهنمایی بگیرید.",services:["هماهنگی ترکیب رنگ","ارائه نمونه متریال","اندازه‌گیری و برآورد","معرفی گزینه‌های نصب"],products:[{title:"پرده بافت طبیعی",description:"حریر و کتان برای نشیمن",unit:"متر",amount:null},{title:"لمینت بلوط",description:"رنگ روشن برای فضای مینیمال",unit:"متر مربع",amount:null},{title:"فرش بافت‌دار",description:"طرح هندسی برای نشیمن",unit:"عدد",amount:null}],images:[{src:"/images/tenant-demo-photos/mosaic-1.webp",alt:"پرده سبز ماچا در فضای مینیمال خیالی"},{src:"/images/tenant-demo-photos/mosaic-2.webp",alt:"فرش سبز نمونه در نور پنجره"},{src:"/images/tenant-demo-photos/mosaic-3.webp",alt:"دیوار ماچا و کابینت چوبی در طراحی خیالی"}]},
 glow:{name:"گالری سیاه‌طلا",headline:"وقار، از بافت آغاز می‌شود",description:"پرده‌های پارچه‌ای سنگین، فرش‌های فاخر و دکوراسیون هماهنگ برای خانه‌های معاصر. انتخاب متریال و اجرای جزئیات در کنار هم.",services:["مشاوره اختصاصی دکور","انتخاب پارچه و بافت","دوخت و نصب پرده","هماهنگی ترکیب فرش و مبلمان"],products:[{title:"پرده مخمل لوکس",description:"بافت غنی و کنترل نور",unit:"متر",amount:null},{title:"پرده طرح‌دار",description:"انتخاب رنگ و جزئیات هماهنگ",unit:"متر",amount:null},{title:"کالکشن دکوراسیون",description:"پیشنهاد ترکیب پرده، فرش و بافت",unit:"پروژه",amount:null}],images:[{src:"/images/tenant-demo-photos/glow-1.webp",alt:"نشیمن خیالی لوکس با پرده مخمل مشکی"},{src:"/images/tenant-demo-photos/glow-2.webp",alt:"نمونه خیالی بافت مخمل و ریل برنجی"},{src:"/images/tenant-demo-photos/glow-3.webp",alt:"پنجره قوسی و پرده تیره در گالری خیالی"}]},
} as const;

export function tenantDemoContent(template:TenantSiteTemplate,palette?:TenantSiteTheme,effect?:TenantSiteEffect):TenantSiteContent {
 const sample=samples[template], theme=palette??tenantSiteTemplates.find(t=>t.id===template)!.theme;
 return {...defaultSiteContent(sample.name),template,theme,effect:effect??tenantSiteTemplates.find(t=>t.id===template)!.effect,locales:{fa:{name:sample.name,headline:sample.headline,description:sample.description,services:[...sample.services]}},catalog:sample.products.map((item,index)=>({id:"demo-product-"+index,kind:(template==="designer"||template==="installer"?"service":"product"),locales:{fa:{title:item.title,description:item.description,unit:item.unit}},price:item.amount===null?{mode:"quote",amount:null,currency:null}:{mode:"fixed",amount:item.amount,currency:"TOMAN"},updatedAt:null,priceUpdatedAt:null})),gallery:sample.images.map((image,index)=>({id:String(index+1).repeat(64),alt:image.alt}))};
}
export function renderTenantDemoHtml(template:TenantSiteTemplate,palette?:TenantSiteTheme,effect?:TenantSiteEffect):string {
 const view=tenantSiteView(tenantDemoContent(template,palette,effect),"fa")!;
 // Demo-only links stay visual and inert: a srcdoc fragment otherwise resolves against the parent page.
 return renderTenantSiteHtml(view,"",true,true,samples[template].images.map(image=>image.src)).replace(/<a\b([^>]*?)\s+href="[^"]*"([^>]*)>/gi,'<a$1$2 role="link" aria-disabled="true">');
}
export function tenantDemoCover(template:TenantSiteTemplate):string {
 return "/images/tenant-demos/"+template+".webp";
}
