import SubscriptionDemoGallery from "@/components/SubscriptionDemoGallery";
import type {Metadata} from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {safeJsonLd} from "@/lib/safe-json-ld";
import {subscriptionWebsitePath,subscriptionWebsiteFaq,websiteIndustries} from "@/lib/subscription-website-seo";
type Industry=(typeof websiteIndustries)[number];
const base="https://khonenama.ir";
const mainTitle="سایت اشتراکی دکوراسیون؛ طراحی سایت آماده بدون خرید هاست و دامنه";
const mainDescription="راهنمای سایت اشتراکی و سایت اجاره‌ای برای پرده‌فروشی، موکت، فرش، پارکت و دکوراسیون؛ سایت با نام کسب‌وکار بدون خرید جداگانه هاست و دامنه. سرویس در حال آماده‌سازی.";
export function subscriptionMetadata(industry?:Industry):Metadata {
 const title=(industry?.title??mainTitle)+" | خونه‌نما";
 const description=industry?.description??mainDescription;
 const url=base+subscriptionWebsitePath+(industry?"/"+industry.slug:"");
 return {title:{absolute:title},description,alternates:{canonical:url},openGraph:{title,description,url,siteName:"خونه‌نما",locale:"fa_IR",type:"website"}};
}
export default function SubscriptionWebsiteLanding({industry}:{industry?:Industry}){
 const url=base+subscriptionWebsitePath+(industry?"/"+industry.slug:"");
 const title=industry?.title??mainTitle;
 const faq=industry?[...industry.faq,...subscriptionWebsiteFaq.filter((_,index)=>[1,2,4,5].includes(index))]:subscriptionWebsiteFaq;
 const breadcrumbs=[{"@type":"ListItem",position:1,name:"خونه‌نما",item:base},{"@type":"ListItem",position:2,name:"برای کسب‌وکارها",item:base+"/for-business"},{"@type":"ListItem",position:3,name:"سایت اشتراکی",item:base+subscriptionWebsitePath},...(industry?[{"@type":"ListItem",position:4,name:industry.name,item:url}]:[])];
 const data={"@context":"https://schema.org","@graph":[{"@type":"WebPage","@id":url+"#webpage",url,name:title,description:industry?.description??mainDescription,inLanguage:"fa-IR",isPartOf:{"@id":base+"/#website"}},{"@type":"BreadcrumbList",itemListElement:breadcrumbs}]};
 return <main><Header/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(data)}}/>
 <section className="inner-page"><div className="shell" style={{maxWidth:1040}}>
 <nav aria-label="مسیر صفحه" style={{display:"flex",flexWrap:"wrap",gap:10,fontSize:".9rem",marginBlockEnd:18}}><a href="/">خانه</a><span aria-hidden="true"> / </span><a href="/for-business">برای کسب‌وکارها</a><span aria-hidden="true"> / </span>{industry?<><a href={subscriptionWebsitePath}>سایت اشتراکی</a><span aria-hidden="true"> / </span><span aria-current="page">{industry.name}</span></>:<span aria-current="page">سایت اشتراکی</span>}</nav>
 <div className="glass-panel" style={{padding:"clamp(1.25rem,4vw,3rem)"}}>
 <span className="section-kicker">راهنمای سایت برای کسب‌وکارهای دکوراسیون</span><h1>{title}</h1>
 <p>{industry?.intro??"با داشتن سایت، حتی وقتی فروشگاه بسته است مشتری می‌تواند مدل‌ها، نمونه‌کارها و خدمات شما را ببیند و با شما تماس بگیرد. در مدل اشتراکی به جای پرداخت هزینه ساخت سایت از صفر، از طرح آماده استفاده می‌کنید و اطلاعات خودتان را در آن قرار می‌دهید."}</p>
 <p><strong>صاحب سایت خودتان شوید، بدون دردسر طراحی و خرید هاست و دامنه.</strong></p><p>پس از راه‌اندازی سرویس، دیگر نیازی به پیدا کردن طراح سایت یا پرداخت هزینه سنگین طراحی ندارید. قالب دلخواهتان را انتخاب می‌کنید و سایت با نام کسب‌وکار شما آماده می‌شود. عکس‌ها، محصولات، قیمت‌ها و اطلاعاتتان را با گوشی یا کامپیوتر مدیریت خواهید کرد. میزبانی، نگهداری و پشتیبانی فنی سایت با ماست.</p>
 <p><strong>این سرویس در حال آماده‌سازی است؛ خرید، پرداخت و فعال‌سازی هنوز شروع نشده‌اند. قیمت و شرایط اشتراک پیش از عرضه اعلام می‌شود.</strong></p>
 <a className="pill-button dark" href="#template-gallery">مشاهده  نمونه‌های آماده</a> <a className="pill-button" href="mailto:info@khonenama.ir">تماس برای اطلاع از آغاز عرضه</a>
 </div>
 <SubscriptionDemoGallery templates={industry?.templates}/>
 {industry?<section style={{marginBlock:24}}>{industry.sections.map(item=><article key={item.title} className="glass-panel" style={{padding:20,marginBlock:14}}><h2>{item.title}</h2><p>{item.body}</p></article>)}</section>:null}
 <section className="glass-panel" style={{padding:"clamp(1rem,3vw,2rem)",marginBlock:24}}>
 <h2>سایت با نام کسب‌وکار خودتان، بدون خرید جداگانه هاست و دامنه</h2>
 <p>هاست فضایی است که عکس‌ها و نوشته‌های سایت را نگه می‌دارد. دامنه، نشانی سایت روی اینترنت است. در مدل پیشنهادی خونه‌نما، برای داشتن سایت لازم نیست هیچ‌کدام را جداگانه بخرید؛ خونه‌نما فضای لازم و یک نشانی در دامنه اصلی خودش را فراهم خواهد کرد. هزینه اشتراک جایگزین خرید جداگانه و ساخت سایت از صفر می‌شود؛ مبلغ و دوره پرداخت هنوز اعلام نشده‌اند.</p>
 <h2>مراحل کار پس از راه‌اندازی سرویس</h2><ol style={{paddingInlineStart:24,lineHeight:2}}><li>طرح متناسب با کسب‌وکارتان را انتخاب می‌کنید.</li><li>نام، رنگ، شماره تماس، عکس‌ها، خدمات، محصولات و شرایط قیمت‌گذاری خودتان را وارد می‌کنید.</li><li>سایت با نشانی متعلق به سرویس منتشر می‌شود و می‌توانید لینک آن را در شبکه‌های اجتماعی یا کارت ویزیت به اشتراک بگذارید.</li><li>اطلاعات را از پنل به‌روز می‌کنید؛ نگهداری فنی سرویس بر عهده ارائه‌دهنده خواهد بود.</li></ol>
 <h2>سایت اشتراکی، طراحی اختصاصی یا غرفه رایگان؟</h2>
 <p>در طراحی اختصاصی معمولاً ساخت و امکانات متناسب با سفارش شما از صفر انجام می‌شود و باید هزینه و زمان آن را در نظر بگیرید. در سایت اشتراکی، طرح و زیرساخت آماده‌اند و هدف کاهش هزینه شروع است. غرفه رایگان خونه‌نما هم برای معرفی کسب‌وکار در فهرست متخصصان است و همین حالا می‌توانید آن را بسازید.</p>
 <a className="pill-button dark" href="/register-business">ساخت غرفه رایگان فعلی</a>
 </section>
 <section className="glass-panel" style={{padding:"clamp(1rem,3vw,2rem)",marginBlock:24}}>
 <h2>راهنمای طراحی سایت برای صنف‌های دکوراسیون</h2><ul style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,270px),1fr))",gap:12,paddingInlineStart:20}}>{websiteIndustries.filter(item=>item.slug!==industry?.slug).map(item=><li key={item.slug}><a href={subscriptionWebsitePath+"/"+item.slug}>{item.title}</a></li>)}</ul>{industry&&<a href={subscriptionWebsitePath}>راهنمای کامل سایت اشتراکی دکوراسیون</a>}
 </section><section className="glass-panel" style={{padding:"clamp(1rem,3vw,2rem)",marginBlock:24}}><h2>سؤالات پرتکرار {industry?.name??"سایت اشتراکی"}</h2>{faq.map(item=><details key={item.q} style={{padding:".7rem 0",borderBottom:"1px solid #d5d8d0"}}><summary style={{cursor:"pointer",fontWeight:650}}>{item.q}</summary><p>{item.a}</p></details>)}</section>
 <p>خونه‌نما در مدل فعلی فروشنده کالا یا مجری خدمات نیست؛ مشتری مستقیماً با کسب‌وکار تماس می‌گیرد. نشانی سایت، تعرفه، شرایط تمدید و امکانات نهایی قبل از آغاز عرضه اعلام خواهد شد.</p>
 </div></section><Footer/></main>
}
