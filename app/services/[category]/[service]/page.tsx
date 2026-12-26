import type { Metadata } from "next";
import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { serviceCatalog, servicePath, findService } from "@/lib/service-catalog";
import { listServiceBusinessSummaries } from "@/lib/server/service-business-summaries";
import { contentPaths } from "@/lib/content-paths";
import { getGuide } from "@/lib/guides";
import { BUSINESS_CATEGORIES } from "@/lib/business-taxonomy";
import { getCategoryVisual } from "@/lib/visuals";
import { safeJsonLd } from "@/lib/safe-json-ld";
import { buildServiceDirectorySeo } from "@/lib/service-discovery-seo";

export const dynamic = "force-dynamic";
type Params = Promise<{category: string; service: string}>;
const getBusinesses = cache((serviceName: string) => listServiceBusinessSummaries(serviceName,50));
const getPrimary = (name: string) => serviceCatalog.find(entry => entry.name === name)!;
const categoryLabel = (category: string) => BUSINESS_CATEGORIES.find(entry => entry.slug === category)?.label || "دسته‌بندی خدمات";

export async function generateMetadata({params}: {params: Params}): Promise<Metadata> {
 const p=await params; const entry=findService(p.category,p.service); if(!entry) return {};
 const item=getPrimary(entry.name);
 const businesses=await getBusinesses(item.name);
 const seo=buildServiceDirectorySeo(item, categoryLabel(item.category), businesses);
 const title=item.name + " | مقایسه کسب‌وکارها و استعلام | خونه نما";
 const description="برای " + item.name + " مشخصات، شرایط خرید یا اجرا و غرفه‌های مرتبط را بررسی کنید. " + item.description;
 const visual=getCategoryVisual(item.category);
 return {title: {absolute: title}, description, alternates: {canonical: seo.path}, robots: {index: seo.indexable, follow: true},
  openGraph:{title,description,url:seo.pageUrl,images:[{url:visual.src,width:visual.width,height:visual.height,alt:visual.alt}],locale:"fa_IR",type:"website"}};
}

export default async function ServicePage({params}: {params: Params}) {
 const p=await params; const item=findService(p.category,p.service); if(!item) notFound();
 const primary=getPrimary(item.name); if(primary.category!==p.category) permanentRedirect(servicePath(primary));
 const businesses=await getBusinesses(primary.name);
 const categoryName=categoryLabel(primary.category);
 const seo=buildServiceDirectorySeo(primary,categoryName,businesses);
 const siblings=[...new Map(serviceCatalog.filter(x=>x.category===primary.category&&x.group===primary.group&&x.name!==primary.name).map(x=>[servicePath(x),x])).values()].slice(0,8);
 const readingPath=contentPaths.find(path=>path.id===primary.category);
 const supportingArticle=getGuide(primary.guide);
 return <><Header/><main className="page-shell" dir="rtl">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(seo.breadcrumb)}}/>
  {seo.directory && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(seo.directory)}}/>}
  <section className="category-results">
   <nav className="guide-breadcrumb" aria-label="مسیر صفحه"><a href="/">خانه</a><span aria-hidden="true">/</span><a href={"/category/"+primary.category}>{categoryName}</a><span aria-hidden="true">/</span><span>{primary.name}</span></nav>
   <h1>{primary.name}؛ انتخاب کسب‌وکار و استعلام</h1><p>{primary.description}</p>
   <p>انتخاب این مورد توسط صاحب غرفه، معرفی زمینه فعالیت اوست؛ موجودی، قیمت، زمان تحویل و محدوده خدمات را مستقیماً تأیید کنید.</p>
   <a href={supportingArticle?"/magazine/"+supportingArticle.slug:"/magazine"}>{supportingArticle?.title || "راهنمای انتخاب و بررسی مشخصات " + primary.name}</a>
  </section>
  {readingPath && <section className="category-results"><h2>پیش از استعلام چه چیزی آماده کنیم؟</h2><ul>{readingPath.checklist.map(text=><li key={text}>{text}</li>)}</ul><a href={"/magazine#guide-path-"+readingPath.id}>مسیر آموزش، اندازه‌گیری و انتخاب {readingPath.name}</a></section>}
  <section className="category-results" id="businesses"><h2>غرفه‌های مرتبط با {primary.name}</h2>{businesses.length ? <div className="local-intent-grid">{businesses.map(b=><article className="local-intent-card" key={b.id}><h3><a href={"/business/"+encodeURIComponent(b.slug)}>{b.name}</a></h3><p>{b.city}{b.area?"، "+b.area:""}</p><p>{b.description.slice(0,240)}</p><a href={"/business/"+encodeURIComponent(b.slug)+"#quote"}>درخواست قیمت از همین غرفه</a><a href={"/business/"+encodeURIComponent(b.slug)}>مشاهده غرفه و راه تماس</a></article>)}</div>:<p>هنوز غرفه منتشرشده‌ای با این خدمت در این فهرست نداریم. راهنمای مرتبط را بخوانید یا دیگر خدمات این حوزه را بررسی کنید.</p>}</section>
  <section className="category-results"><h2>موارد مرتبط</h2><ul>{siblings.map(x=><li key={servicePath(x)}><a href={servicePath(x)}>{x.name}</a></li>)}</ul><a href="/help">راهنمای مقایسه پیشنهادها و بررسی تحویل</a></section>
 </main><Footer/></>;
}
