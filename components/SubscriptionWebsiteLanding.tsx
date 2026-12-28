import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SubscriptionDemoGallery from "@/components/SubscriptionDemoGallery";
import {subscriptionWebsitePath,subscriptionWebsiteFaq,websiteIndustries} from "@/lib/subscription-website-seo";
import {safeJsonLd} from "@/lib/safe-json-ld";
import type {Metadata} from "next";
const base="https://khonenama.ir";
export type Industry=(typeof websiteIndustries)[number];
const mainDescription="سایت اشتراکی برای پرده فروشی، موکت، فرش، کفپوش و طراحی داخلی؛ نمونه قالب آماده با رنگ قابل تغییر، معرفی محصولات و تماس مستقیم. درخواست بدون تعهد خرید.";
export const subscriptionMetadata=(industry?:Industry):Metadata=>{
 const title=industry?`${industry.title} | خونه‌نما`:"سایت اشتراکی دکوراسیون چیست؟ نمونه طراحی سایت آماده | خونه‌نما";
 const description=industry?.description??mainDescription,url=base+subscriptionWebsitePath+(industry?"/"+industry.slug:"");
 return {title:{absolute:title},description,alternates:{canonical:url},openGraph:{title,description,url,siteName:"خونه‌نما",locale:"fa_IR",type:"website",images:["/images/tenant-demos/"+(industry?.templates[0]??"glass")+".webp"]}};
};
export default function SubscriptionWebsiteLanding({industry}:{industry?:Industry}){
 const url=base+subscriptionWebsitePath+(industry?"/"+industry.slug:"");
 const title=industry?.title??"سایت اشتراکی برای فروشگاه‌ها و متخصصان دکوراسیون";
 const breadcrumbs=[{"@type":"ListItem",position:1,name:"خونه‌نما",item:base},{"@type":"ListItem",position:2,name:"برای کسب‌وکارها",item:base+"/for-business"},{"@type":"ListItem",position:3,name:"سایت اشتراکی",item:base+subscriptionWebsitePath},...(industry?[{"@type":"ListItem",position:4,name:industry.name,item:url}]:[])];
 const data={"@context":"https://schema.org","@graph":[{"@type":"WebPage","@id":url+"#webpage",url,name:title,description:industry?.description??mainDescription,inLanguage:"fa-IR",isPartOf:{"@id":base+"/#website"}},{"@type":"BreadcrumbList",itemListElement:breadcrumbs}]};
 return <main><Header/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(data)}}/>
 <section className="inner-page"><div className="shell" style={{maxWidth:1140}}>
 <nav aria-label="مسیر صفحه" style={{display:"flex",flexWrap:"wrap",gap:10,fontSize:".9rem",marginBlockEnd:18}}><a href="/">خانه</a><span aria-hidden="true"> / </span><a href="/for-business">برای کسب‌وکارها</a><span aria-hidden="true"> / </span>{industry?<><a href={subscriptionWebsitePath}>سایت اشتراکی</a><span aria-hidden="true"> / </span><span aria-current="page">{industry.name}</span></>:<span aria-current="page">سایت اشتراکی</span>}</nav>
 <div className="glass-panel" style={{padding:"clamp(1.25rem,4vw,3rem)",display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,330px),1fr))",gap:24,alignItems:"center"}}>
 <div><span className="section-kicker">سایت اینترنتی خودت را داشته باش</span><h1>{title}</h1><p>{industry?.intro??"با سایت اشتراکی، مشتری حتی وقتی مغازه بسته است می‌تواند محصولات، خدمات، تصاویر و قیمت‌های شما را ببیند و برای خرید یا سفارش با شما تماس بگیرد. به جای پرداخت هزینه طراحی از صفر، طرح آماده را انتخاب می‌کنید و اطلاعات خودتان را در پنل به‌روزرسانی می‌کنید."}</p><p><strong>این سرویس در حال آماده‌سازی است؛ تعرفه و زمان فعال‌سازی پیش از هر تعهد خرید اعلام خواهد شد.</strong></p><a className="pill-button dark" href="/register-business">ثبت درخواست بدون تعهد خرید</a></div>
 <img src={"/images/tenant-demos/"+(industry?.templates[0]??"glass")+".webp"} alt={"نمونه طراحی سایت اشتراکی "+(industry?.name??"دکوراسیون")} width={640} height={400} style={{width:"100%",height:"auto",borderRadius:18,boxShadow:"0 10px 24px #00000014"}}/>
 </div>
 {industry?<section style={{marginBlock:24}}>{industry.sections.map(item=><article key={item.title} className="glass-panel" style={{padding:20,marginBlock:14}}><h2>{item.title}</h2><p>{item.body}</p></article>)}</section>:<section style={{marginBlock:28}}><h2>سایت اشتراکی چیست و چه مزیتی دارد؟</h2><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,225px),1fr))",gap:16}}>{[["ظاهر را خودت انتخاب کن","طرح‌های آماده و پالت رنگ متناسب با کسب‌وکارت؛ بدون شروع طراحی از صفر."],["اطلاعات را با گوشی تغییر بده","محصولات، خدمات، قیمت و تصاویر واقعی را در پنل خود وارد و به‌روز کن."],["مشتری مسیر تماس را پیدا می‌کند","لینک سایت را در شبکه اجتماعی و کارت ویزیت بگذار؛ مشتری برای سفارش با خودت هماهنگ می‌شود."]].map(([heading,body])=><article key={heading} className="glass-panel" style={{padding:20}}><h3>{heading}</h3><p>{body}</p></article>)}</div></section>}
 <SubscriptionDemoGallery templates={industry?.templates}/>
 <section className="glass-panel" style={{padding:"clamp(1rem,3vw,2rem)",marginBlock:24}}><h2>{industry?"سایر قالب‌های طراحی سایت دکوراسیون":"طراحی سایت برای هر حوزه دکوراسیون"}</h2><ul style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,270px),1fr))",gap:12,paddingInlineStart:20}}>{websiteIndustries.filter(item=>item.slug!==industry?.slug).map(item=><li key={item.slug}><a href={subscriptionWebsitePath+"/"+item.slug}>{item.title}</a></li>)}</ul>{industry&&<a href={subscriptionWebsitePath}>راهنمای سایت اشتراکی و همه قالب‌ها</a>}</section>
 <section className="glass-panel" style={{padding:"clamp(1rem,3vw,2rem)",marginBlock:24}}><h2>سؤالات پرتکرار {industry?.name??"سایت اشتراکی"}</h2>{(industry?[...industry.faq,...subscriptionWebsiteFaq.slice(2,4)]:subscriptionWebsiteFaq).map(item=><details key={item.q} style={{padding:".7rem 0",borderBottom:"1px solid #d5d8d0"}}><summary style={{cursor:"pointer",fontWeight:650}}>{item.q}</summary><p>{item.a}</p></details>)}</section>
 <p style={{marginBlock:24}}>سایت اشتراکی خونه‌نما در مرحله آماده‌سازی، کاتالوگ و راه تماس برای دکوراسیون است؛ درگاه پرداخت آنلاین و فروش مستقیم فعال نیست. <a href="/for-business">غرفه رایگان را هم بررسی کن.</a></p>
 </div></section><Footer/></main>
}
