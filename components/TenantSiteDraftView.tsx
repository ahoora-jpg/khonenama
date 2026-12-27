import { tenantSiteView, type TenantSiteContent, type TenantSiteLocale } from "@/lib/tenant-site-draft";
export default function TenantSiteDraftView({ content, locale }: { content: TenantSiteContent; locale: TenantSiteLocale }) {
  const view=tenantSiteView(content,locale);
  if (!view) return null;
  const {localized,colors,copy,dir}=view;
  return <article lang={locale} dir={dir} aria-label={copy.preview} style={{background:colors.background,color:colors.ink,borderRadius:18,overflow:"hidden",overflowWrap:"anywhere",border:"1px solid "+colors.accent}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",padding:"1rem",borderBottom:"1px solid "+colors.accent}}>
      <strong>{localized.name}</strong><span>{copy.introduction}{localized.services.length>0&&" · "+copy.services}{view.catalog.length>0&&" · "+copy.catalog}{view.contactPhone&&" · "+copy.contact}</span>
    </div>
    <div style={{padding:"clamp(1.25rem, 3vw, 3rem)"}}>
      <p style={{fontWeight:600}}>{localized.name}</p>
      <h3 style={{fontSize:"clamp(1.5rem, 3vw, 2.4rem)",color:colors.ink,lineHeight:1.55}}>{localized.headline || copy.headline}</h3>
      <p style={{whiteSpace:"pre-wrap",lineHeight:1.9}}>{localized.description || copy.description}</p>
      {localized.services.length>0 && <section><h4>{copy.services}</h4><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,160px),1fr))",gap:10}}>{localized.services.map((service,index)=><div key={index} style={{padding:14,background:colors.panel,border:"1px solid "+colors.accent,borderRadius:10}}>{service}</div>)}</div></section>}
      {view.catalog.length>0&&<section><h4>{copy.catalog}</h4><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,180px),1fr))",gap:10}}>{view.catalog.map(item=><div key={item.id} style={{padding:14,background:colors.panel,border:"1px solid "+colors.accent,borderRadius:10}}><small>{item.kindLabel}</small><h5>{item.title}</h5>{item.description&&<p style={{whiteSpace:"pre-wrap"}}>{item.description}</p>}<strong>{item.priceLabel}</strong>{item.priceUpdatedLabel&&<p><small>{copy.updated}: <time dateTime={item.priceUpdatedAt!}>{item.priceUpdatedLabel}</time></small></p>}</div>)}</div></section>}
      {view.gallery.length>0&&<section><h4>نمونه‌کارها و تصاویر</h4><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,160px),1fr))",gap:10}}>{view.gallery.map(image=><figure key={image.id} style={{margin:0}}><img src={"/api/me/business/website-media/"+image.id} alt={image.alt} loading="lazy" style={{width:"100%",height:"auto",borderRadius:10}}/><figcaption>{image.alt}</figcaption></figure>)}</div></section>}
      {view.contactPhone && <p><strong>{copy.contact}: </strong><span dir="ltr">{view.contactPhone}</span></p>}
    </div>
    <div style={{padding:"1rem",borderTop:"1px solid "+colors.accent}}>{localized.name}</div>
  </article>;
}
