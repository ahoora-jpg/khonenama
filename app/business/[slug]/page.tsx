import { buildBusinessProfileSeo } from "@/lib/business-profile-seo";
import { safeJsonLd } from "@/lib/safe-json-ld";
import { businessModelNames } from "@/lib/server/business-models";
import GalleryModelChoice from "@/components/GalleryModelChoice";
import BusinessGalleryImage from "@/components/BusinessGalleryImage";
import { groupServices } from "@/lib/service-groups";
import { selectedServiceLinks } from "@/lib/service-catalog";
import { BUSINESS_CATEGORIES } from "@/lib/business-taxonomy";
import { nationalDiscoveryForBusiness } from "@/lib/national-discovery";
import { getCategoryVisual } from "@/lib/visuals";
import type { Metadata } from "next";
import { cache } from "react";
import { env } from "cloudflare:workers";
import { safeWebsiteUrl, safeInstagramUrl } from "@/lib/public-links";
import { listPublicBusinessAlbums } from "@/lib/server/business-albums";
import BusinessPhotoHeader from "@/components/BusinessPhotoHeader";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import QuoteRequestForm from "@/components/QuoteRequestForm";
import BusinessAnalyticsTracker from "@/components/BusinessAnalyticsTracker";
import SupportForm from "@/components/SupportForm";
import PublicCampaigns from "@/components/PublicCampaigns";
import BusinessReviews from "@/components/BusinessReviews";
import { businesses as demoBusinesses, getBusiness } from "@/lib/demo-data";
import { getPublishedBusiness, getBusinessSlugRedirect, isInternalTestBusinessSlug, listPublishedBusinesses } from "@/lib/server/public-businesses";
import { PAID_PLANS_PUBLICLY_VISIBLE } from "@/lib/public-plan-availability";
import { BadgeCheck, BriefcaseBusiness, Clock3, Crown, Globe2, Instagram, MapPin, MessageCircle, Phone, Star } from "lucide-react";
import { notFound, permanentRedirect } from "next/navigation";

// Subscription visibility must be evaluated at request time, including at expiry.
export const dynamic = "force-dynamic";

const resolveBusiness = cache(async (slug: string) => {
  const demo = getBusiness(slug);
  if (demo) {
    return {
      source: "demo" as const,
      showInstallments: false,
      id: 0,
      slug: demo.slug,
      name: demo.name,
      description: demo.description,
      city: demo.city,
      area: demo.area,
      address: "",
      phone: "",
      whatsapp: "",
      website: "",
      instagram: "",
      verified: demo.verified,
      featured: demo.featured,
      services: demo.services,
      coverageNote: "",
      serviceAreas: [demo.city, demo.area].filter(Boolean),
      category: demo.category,
      rating: demo.rating,
      reviewCount: demo.reviewCount,
      planCode: demo.featured ? "premium" as const : "free" as const,
      planName: demo.featured ? "ویژه" : "پایه",
      hours: [],
      reviews: [],
      media: (demo.media || []).map((item, index) => ({
        id: index + 1,
        kind: item.cover ? "cover" : "image",
        url: item.url,
        thumbnailUrl: item.url,
        altText: item.alt,
        sortOrder: index + 1,
      })),
    };
  }

  const live = await getPublishedBusiness(slug);
  if (!live) return null;

  return {
    source: "d1" as const,
    showInstallments: live.showInstallments,
    id: live.id,
    slug: live.slug,
    name: live.name,
    description: live.description,
    city: live.city,
    area: live.area,
    address: live.address,
    phone: live.phone,
    whatsapp: live.whatsapp,
    website: safeWebsiteUrl(live.website),
    instagram: safeInstagramUrl(live.instagram),
    verified: live.verificationStatus === "verified" || live.verificationStatus === "professional",
    featured: live.featured,
    services: live.services,
    serviceAreas: live.serviceAreas,
    coverageNote: live.coverageNote,
    category: live.category,
    rating: live.rating,
    reviewCount: live.reviewCount,
    planCode: live.planCode,
    planName: live.planName,
    media: live.media,
    hours: live.hours,
    reviews: live.reviews,
  };
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const business = await resolveBusiness(slug);
  if (!business) return {};

  const { title, description, canonical } = buildBusinessProfileSeo(business);
  const actualImage = business.media.find(item => item.kind !== "video" && item.url);
  const genericImage = getCategoryVisual(business.category || "interior-design");

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    robots: isInternalTestBusinessSlug(slug) ? { index: false, follow: false } : undefined,
    openGraph: {
      title,
      description,
      url: "https://khonenama.ir" + canonical,
      locale: "fa_IR",
      type: "website",
      images: actualImage ? [{ url: actualImage.url, alt: actualImage.altText || business.name }] : [{ url: genericImage.src, width: genericImage.width, height: genericImage.height, alt: "تصویر عمومی دسته؛ نه نمونه‌کار " + business.name }],
    },
  };
}

export default async function BusinessPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ location?: string }> }) {
  const { slug } = await params;
  const context = await searchParams;
  const business = await resolveBusiness(slug);
  if (!business) {
    const redirectSlug = await getBusinessSlugRedirect(slug);
    if (redirectSlug && redirectSlug !== slug) {
      permanentRedirect("/business/" + redirectSlug);
    }
    notFound();
  }

  const seo = buildBusinessProfileSeo(business);
  const publicCategory = BUSINESS_CATEGORIES.find(item => item.slug === business.category);
  const discoveryLinks = business.source === "d1" ? selectedServiceLinks(business.category, business.services, 8) : [];
  const publicCity = business.source === "d1" ? nationalDiscoveryForBusiness(business.city, business.category) : null;
  const modelNames = business.source === "d1" ? await businessModelNames((env as any).DB,business.id) : [];
  const albums = business.source === "d1" ? await listPublicBusinessAlbums((env as any).DB, business.id, business.planCode, business.media.map((m:any)=>m.id)) : [];
  const liveRelated = business.category && business.city.trim()
    ? await listPublishedBusinesses({ categorySlug: business.category, exactCity: business.city.trim(), limit: 6 })
    : [];
  const relatedLive = liveRelated
    .filter((item) => item.slug !== business.slug)
    .map((item) => ({
      slug: item.slug,
      name: item.name,
      city: item.city,
      area: item.area,
      verified: item.verificationStatus === "verified" || item.verificationStatus === "professional",
      rating: item.rating,
      reviewCount: item.reviewCount,
      coverUrl: item.media.find((media) => media.kind === "cover")?.thumbnailUrl || item.media.find((media) => media.kind === "cover")?.url || item.media[0]?.thumbnailUrl || item.media[0]?.url || "",
      demo: false,
    }));
  const relatedSlugs = new Set(relatedLive.map((item) => item.slug));
  const relatedDemo = business.source === "demo" ? demoBusinesses
    .filter(
      (item) =>
        item.slug !== business.slug &&
        item.category === business.category &&
        !relatedSlugs.has(item.slug)
    )
    .map((item) => ({
      slug: item.slug,
      name: item.name,
      city: item.city,
      area: item.area,
      verified: item.verified,
      rating: item.rating,
      reviewCount: item.reviewCount,
      coverUrl: item.media?.find((media) => media.cover)?.url || item.media?.[0]?.url || "",
      demo: true,
    })) : [];
  const relatedBusinesses = [...relatedLive, ...relatedDemo].slice(0, 4);

  const localBusinessJsonLd = {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    name: business.name,
    description: business.description,
    url: "https://khonenama.ir/business/" + business.slug,
    image: business.media.filter((item: any) => item.kind !== "video").map((item: any) => item.url).filter(Boolean).slice(0, 8),
    mainEntityOfPage: "https://khonenama.ir/business/" + business.slug,
    telephone: business.phone || undefined,
    sameAs: [business.website, business.instagram].filter(Boolean),
    address: {
      "@type": "PostalAddress",
      addressLocality: business.city,
      streetAddress: business.address || business.area,
      addressCountry: "IR",
    },
    areaServed: business.serviceAreas.length ? business.serviceAreas : undefined,
    aggregateRating: business.reviewCount > 0 ? {
      "@type": "AggregateRating",
      ratingValue: business.rating,
      reviewCount: business.reviewCount,
      bestRating: 5,
      worstRating: 1,
    } : undefined,
    review: business.reviews.slice(0, 5).map((item: any) => ({
      "@type": "Review",
      author: { "@type": "Person", name: item.name },
      reviewRating: { "@type": "Rating", ratingValue: item.rating, bestRating: 5, worstRating: 1 },
      reviewBody: item.body,
    })),
    knowsAbout: business.services,
    hasOfferCatalog: business.services.length ? {
      "@type": "OfferCatalog",
      name: "خدمات " + business.name,
      itemListElement: business.services.map((service: string) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", name: service },
      })),
    } : undefined,
    openingHoursSpecification: business.hours
      .filter((item: any) => !item.isClosed && item.opensAt && item.closesAt)
      .map((item: any) => ({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday"][item.weekday],
        opens: item.opensAt,
        closes: item.closesAt,
      })),
  };

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(localBusinessJsonLd) }}
      />
      {business.source === "d1" && <BusinessAnalyticsTracker slug={business.slug} />}
      <Header />
      <section className="inner-page business-profile-page">
        <div className="shell">
          <div className="business-profile-hero">
            <BusinessPhotoHeader showInstallments={business.showInstallments} name={business.name} cover={business.media.find((item: any) => item.kind === "cover")?.url} logo={business.media.find((item: any) => item.kind === "logo")?.url} />
            <div className={"profile-main-card glass-panel plan-" + business.planCode}>
              <div className="profile-title-row">
                <div>
                  <div className="profile-name-line">
                    <h1>{business.name}</h1>
                    {business.source === "demo" && <span className="demo-profile-pill">نمونه نمایشی</span>}
                    {business.verified && <span title="تأیید کسب‌وکار؛ مستقل از اشتراک و امتیاز مشتری" aria-label="کسب‌وکار تأییدشده"><BadgeCheck size={22} className="verified-icon" /></span>}
                    {PAID_PLANS_PUBLICLY_VISIBLE && business.planCode === "pro" && (
                      <span className="plan-public-badge is-pro"><BriefcaseBusiness size={14} /> اشتراک حرفه‌ای</span>
                    )}
                    {PAID_PLANS_PUBLICLY_VISIBLE && business.planCode === "premium" && (
                      <span className="plan-public-badge is-premium"><Crown size={14} /> اشتراک ویژه</span>
                    )}
                  </div>
                  {business.source === "d1" && seo.summary && <p>{seo.summary}</p>}
                  {business.source === "d1" && seo.servicesText && <p>خدمات ثبت‌شده: {seo.servicesText}</p>}
                </div>
                {PAID_PLANS_PUBLICLY_VISIBLE && business.planCode === "premium" && <span className="featured-tag profile-featured">جایگاه ویژه</span>}
              </div>

              <div className="profile-actions">
                {business.phone ? (
                  <a className="pill-button dark" data-analytics-event="phone" href={"tel:" + business.phone}><Phone size={17} /> تماس</a>
                ) : (
                  <a className="pill-button dark" href="#contact"><Phone size={17} /> اطلاعات تماس</a>
                )}
                {business.whatsapp && (
                  <a
                    className="pill-button profile-secondary"
                    data-analytics-event="whatsapp"
                    href={"https://wa.me/" + business.whatsapp.replace(/\D/g, "").replace(/^0/, "98")}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle size={17} /> واتساپ
                  </a>
                )}
                {business.source !== "demo" && <a className="pill-button profile-secondary" href="#quote"><MessageCircle size={17} /> درخواست قیمت</a>}
                {business.source !== "demo" && <a className="pill-button profile-secondary" href="#reviews"><Star size={17} /> ثبت نظر و امتیاز</a>}
              </div>
              <a className="profile-album-link" href="#gallery">آلبوم عکس‌ها و فیلم‌ها — مشاهده نمونه‌کارها ↓</a>
              <div className="profile-meta-grid">
                <div><MapPin size={17} /><span><strong>موقعیت</strong><small>{seo.location || "موقعیت درج نشده"}</small></span></div>
                <a href="#reviews"><Star size={17} fill={business.reviewCount ? "currentColor" : "none"} /><span><strong>{business.reviewCount ? business.rating : "بدون امتیاز"}</strong><small>{business.reviewCount ? business.reviewCount + " نظر" : "اولین نظر را ثبت کنید"}</small></span></a>
              </div>

              <details className="profile-bio"><summary>معرفی و شرایط همکاری</summary><p>{business.description}</p></details>
              {business.media.some((item: any) => item.kind === "image" || item.kind === "cover") && <div className="profile-gallery-preview" aria-label="پیش‌نمایش نمونه‌کارها">
                {business.media.filter((item: any) => item.kind === "image" || item.kind === "cover").slice(0, 3).map((item: any) => (
                  <a key={item.id} href="#gallery" aria-label="مشاهدهٔ آلبوم نمونه‌کارها"><img src={item.thumbnailUrl || item.url} alt={item.altText || business.name + " نمونه‌کار"} loading="lazy" decoding="async" /></a>
                ))}
              </div>}
              <div className="profile-integrated-contact" id="contact">
              {business.address && <p><MapPin size={14} /> {business.address}</p>}
              {business.phone && <a data-analytics-event="phone" href={"tel:" + business.phone}><Phone size={14} /> {business.phone}</a>}
              {business.whatsapp && (
                <a
                  href={"https://wa.me/" + business.whatsapp.replace(/\D/g, "").replace(/^0/, "98")}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={14} /> واتساپ
                </a>
              )}
              {business.website && <a data-analytics-event="website" href={business.website} target="_blank" rel="ugc nofollow noopener noreferrer"><Globe2 size={14} /> وب‌سایت</a>}
              {business.instagram && <a data-analytics-event="instagram" href={business.instagram.startsWith("http") ? business.instagram : "https://instagram.com/" + business.instagram.replace(/^@/, "")} target="_blank" rel="ugc nofollow noopener noreferrer"><Instagram size={14} /> اینستاگرام</a>}
              {business.hours.length > 0 && (
                <div className="public-hours">
                  <strong><Clock3 size={14} /> ساعات کاری</strong>
                  {business.hours.map((item: any) => (
                    <span key={item.weekday}>
                      <b>{["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه"][item.weekday]}</b>
                      <small>{item.isClosed ? "تعطیل" : item.opensAt + " تا " + item.closesAt}</small>
                    </span>
                  ))}
                </div>
              )}
              {!business.address && !business.phone && !business.website && !business.instagram && (
                <p>اطلاعات تماس پس از تکمیل و تأیید صاحب کسب‌وکار در این بخش نمایش داده می‌شود.</p>
              )}
              </div>
              <div className="profile-integrated-services"><h2>خدمات و تخصص‌ها</h2>
              <div className="public-service-groups">{groupServices(business.services).map(group=><details key={group.label}><summary>{group.label}</summary><div className="service-chips">{group.items.map(service=><a key={service} href={"?"+new URLSearchParams({service,location:context.location||""}).toString()+"#quote"}>{service}</a>)}</div></details>)}</div>
              </div>
              {business.source === "d1" && publicCategory && <nav aria-label="مقایسه خدمات و غرفه‌های مرتبط" className="profile-integrated-services"><h3>برای مقایسه با غرفه‌های دیگر</h3><p><a href={"/category/"+publicCategory.slug}>{publicCategory.label}</a>{publicCity && <>، <a href={publicCity.href}>{publicCategory.label} در {publicCity.name}</a></>}</p>{discoveryLinks.length>0 && <ul>{discoveryLinks.map(item=><li key={item.href}><a href={item.href}>{item.name}</a></li>)}</ul>}</nav>}
              <p className="profile-service-area">محدوده فعالیت: {business.serviceAreas.length ? business.serviceAreas.join("، ") : "برای محدوده ارائه خدمت با کسب‌وکار هماهنگ کنید."}</p>
              {business.coverageNote && <p className="profile-coverage-note" style={{whiteSpace:"pre-wrap"}}>{business.coverageNote}</p>}
              {business.source !== "demo" && <small>تأیید کسب‌وکار، امتیاز مشتریان و اشتراک سه موضوع جدا هستند؛ اشتراک تضمین کیفیت خدمت نیست.</small>}
            </div>
          </div>

          <section className="profile-section" id="gallery">
            <span className="section-kicker">نمونه‌کار</span>
            <h2>گالری پروژه‌ها</h2>
            {albums.map(album => (
              <details key={album.id} className="glass-panel" style={{ padding: "1rem", marginBottom: "1rem" }}>
                <summary style={{ cursor: "pointer", fontWeight: 700 }}>
                  {album.media[0] && album.media[0].kind !== "video" && <img src={album.media[0].thumbnailUrl || album.media[0].url} alt={album.title} width={96} height={72} loading="lazy" decoding="async" style={{ objectFit: "cover", borderRadius: 8, verticalAlign: "middle", marginInlineEnd: 12 }} />}
                  {album.title} — {album.media.length.toLocaleString("fa-IR")} عکس / ویدیو
                </summary>
                {album.project && <dl>
                  {album.project.service && <div><dt>خدمت انجام‌شده</dt><dd>{album.project.service}</dd></div>}
                  {album.project.materials && <div><dt>متریال پروژه</dt><dd>{album.project.materials}</dd></div>}
                  {album.project.area && <div><dt>محدوده پروژه</dt><dd>{album.project.area}</dd></div>}
                </dl>}
                {album.description && <p style={{ whiteSpace: "pre-wrap" }}>{album.description}</p>}
                <div className="business-public-gallery">
                  {album.media.map(item => <figure key={item.id}>{item.kind === "video" ? <video src={item.url} controls playsInline preload="metadata" style={{width:"100%"}} /> : <BusinessGalleryImage thumbnailUrl={item.thumbnailUrl} fullUrl={item.url} alt={item.altText || album.title} />}{item.altText && <figcaption>{item.altText}</figcaption>}{business.source === "d1" && item.kind === "image" && <GalleryModelChoice businessSlug={business.slug} mediaId={item.id} />}</figure>)}
                </div>
              </details>
            ))}
            {business.media.length ? (
              <div className="business-public-gallery">
                {business.media.map((item: any) => (
                  <figure className={item.kind === "cover" ? "is-cover" : ""} key={item.id}>
                    {item.kind === "video" ? <video src={item.url} controls playsInline preload="metadata" style={{width:"100%"}} /> : <BusinessGalleryImage thumbnailUrl={item.thumbnailUrl} fullUrl={item.url} alt={item.altText || business.name + " نمونه‌کار"} />}
                    {item.altText && <figcaption>{item.altText}</figcaption>}
                    {business.source === "d1" && item.kind === "image" && <GalleryModelChoice businessSlug={business.slug} mediaId={item.id} />}
                  </figure>
                ))}
              </div>
            ) : (
              <div className="profile-gallery-empty glass-panel">هنوز تصویر یا ویدیویی از نمونه‌کارها ثبت نشده است.</div>
            )}
          </section>

          {business.source !== "demo" && <PublicCampaigns slug={business.slug}/>}
          {relatedBusinesses.length > 0 && (
            <section className="profile-section related-businesses-section">
              <div className="section-heading compact-heading">
                <div>
                  <span className="section-kicker">گزینه‌های مشابه</span>
                  <h2>کسب‌وکارهای مرتبط</h2>
                </div>
              </div>
              <div className="related-business-grid">
                {relatedBusinesses.map((item) => (
                  <a className="related-business-card glass-panel" href={"/business/" + item.slug} key={item.slug}>
                    <div className="related-business-media">
                      {item.coverUrl ? <img src={item.coverUrl} alt={item.name} loading="lazy" /> : <span />}
                      {item.demo && <small>نمونه</small>}
                    </div>
                    <div>
                      <h3>{item.name} {item.verified && <BadgeCheck size={14} className="verified-icon" />}</h3>
                      <p><MapPin size={12} /> {item.city}، {item.area}</p>
                      <span><Star size={12} fill={item.reviewCount ? "currentColor" : "none"} /> {item.reviewCount ? item.rating : "جدید"}</span>
                    </div>
                  </a>
                ))}
              </div>
            </section>
          )}
          <section className="profile-section quote-section" id="quote">
            <span className="section-kicker">استعلام</span>
            <h2>درخواست قیمت</h2>
            {business.source === "d1" ? (
              <QuoteRequestForm businessSlug={business.slug} businessName={business.name} services={business.services} modelNames={modelNames} models={business.media.filter((item:any)=>item.kind === "image").map((item:any)=>({id:item.id,url:item.url,altText:item.altText}))} />
            ) : (
              <div className="demo-quote-note glass-panel">
                این یک پروفایل نمونه برای نمایش تجربه خونه نماست. درخواست قیمت واقعی فقط برای کسب‌وکارهای ثبت‌شده فعال می‌شود.
              </div>
            )}
          </section>

          <BusinessReviews
            businessSlug={business.slug}
            businessName={business.name}
            reviews={business.reviews}
            rating={business.rating}
            reviewCount={business.reviewCount}
            demo={business.source === "demo"}
          />

          {business.source !== "demo" && <section className="profile-section profile-support-section" id="support">
            <span className="section-kicker">پشتیبانی</span>
            <h2>گزارش مشکل دربارهٔ این غرفه</h2>
            <p>اگر مسئله‌ای دربارهٔ اطلاعات این غرفه دارید، درخواست خود را ثبت کنید. این فرم عمومی نیست و خارج از بخش اصلی معرفی غرفه نمایش داده می‌شود.</p>
            <SupportForm businessSlug={business.slug}/>
          </section>}

        </div>
      </section>
      <Footer />
    </main>
  );
}
