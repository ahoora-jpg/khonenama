import { tenantSiteThemes, type TenantSiteContent } from "@/lib/tenant-site-draft";
export default function TenantSiteDraftView({ content }: { content: TenantSiteContent }) {
  const theme=tenantSiteThemes.find(theme=>theme.id===content.theme) || tenantSiteThemes[0];
  const colors=theme.colors;
  return <article dir="rtl" aria-label="نمای خصوصی سایت" style={{background:colors.background,color:colors.ink,borderRadius:18,overflow:"hidden",overflowWrap:"anywhere",border:"1px solid "+colors.accent}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap",padding:"1rem",borderBottom:"1px solid "+colors.accent}}>
      <strong>{content.name}</strong><span>معرفی · خدمات · تماس</span>
    </div>
    <div style={{padding:"clamp(1.25rem, 3vw, 3rem)"}}>
      <p style={{fontWeight:600}}>{content.name}</p>
      <h3 style={{fontSize:"clamp(1.5rem, 3vw, 2.4rem)",color:colors.ink,lineHeight:1.55}}>{content.headline || "عنوان سایت شما"}</h3>
      <p style={{whiteSpace:"pre-wrap",lineHeight:1.9}}>{content.description || "متن معرفی کسب‌وکار اینجا نمایش داده می‌شود."}</p>
      {content.services.length>0 && <section><h4>خدمات ما</h4><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,160px),1fr))",gap:10}}>{content.services.map(service=><div key={service} style={{padding:14,background:colors.panel,border:"1px solid "+colors.accent,borderRadius:10}}>{service}</div>)}</div></section>}
      {content.contactPhone && <p><strong>تماس با ما: </strong><span dir="ltr">{content.contactPhone}</span></p>}
    </div>
    <div style={{padding:"1rem",borderTop:"1px solid "+colors.accent}}>{content.name}</div>
  </article>;
}
