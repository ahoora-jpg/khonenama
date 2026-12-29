"use client";
import { MAX_TENANT_CATALOG_ITEMS, type TenantCatalogItem, type TenantCatalogLocale, type TenantCatalogPrice, type TenantGalleryItem } from "@/lib/tenant-site-draft";
const empty=():TenantCatalogLocale=>({title:"",description:"",unit:""});
export default function TenantSiteCatalogEditor({items,onChange,disabled,images=[]}:{images?:TenantGalleryItem[];items:TenantCatalogItem[];onChange:(items:TenantCatalogItem[])=>void;disabled:boolean}){
  function replace(id:string,item:TenantCatalogItem){onChange(items.map(row=>row.id===id?item:row));}
  function add(){
    if(items.length>=MAX_TENANT_CATALOG_ITEMS)return;
    const locales={fa:empty()};
    onChange([...items,{id:crypto.randomUUID(),kind:"product",locales,price:{mode:"quote",amount:null,currency:null},updatedAt:null,priceUpdatedAt:null}]);
  }
  function updateText<K extends keyof TenantCatalogLocale>(item:TenantCatalogItem,key:K,value:TenantCatalogLocale[K]){
    replace(item.id,{...item,locales:{fa:{...item.locales.fa,[key]:value}}});
  }
  function pricing(item:TenantCatalogItem,price:TenantCatalogPrice){replace(item.id,{...item,price});}
  return <fieldset disabled={disabled}>
    <legend>محصولات و خدمات سایت اشتراکی</legend>
    <p>تا {MAX_TENANT_CATALOG_ITEMS} مورد در این پیش‌نویس وارد کنید. برای هر مورد می‌توانید قیمت به تومان یا «استعلام قیمت» انتخاب کنید؛ قیمت خالی به معنی رایگان نیست. اطلاعات و قیمت غرفه جداست.</p>
    <button type="button" className="pill-button" disabled={disabled||items.length>=MAX_TENANT_CATALOG_ITEMS} onClick={add}>افزودن محصول یا خدمت</button>
    {items.map((item,index)=><section key={item.id} style={{padding:"1rem",marginBlock:"1rem",border:"1px solid currentColor",borderRadius:10}}>
      <h3>مورد {index+1}</h3>
      <label className="form-row"><span>نوع مورد</span><select value={item.kind} onChange={event=>replace(item.id,{...item,kind:event.target.value as TenantCatalogItem["kind"]})}><option value="product">محصول</option><option value="service">خدمت</option></select></label>
      <label className="form-row"><span>نحوه اعلام قیمت</span><select value={item.price.mode} onChange={event=>pricing(item,event.target.value==="fixed"?{mode:"fixed",amount:"",currency:"TOMAN"}:{mode:"quote",amount:null,currency:null})}><option value="quote">استعلام قیمت</option><option value="fixed">قیمت مشخص به تومان</option></select></label>
      {item.price.mode==="fixed"&&<label className="form-row"><span>مبلغ هر واحد (تومان، نه ریال)</span><input inputMode="numeric" dir="ltr" maxLength={12} value={item.price.amount} onChange={event=>pricing(item,{mode:"fixed",amount:event.target.value,currency:"TOMAN"})}/></label>}
      <label className="form-row"><span>نام محصول یا خدمت</span><input dir="rtl" lang="fa" maxLength={80} value={item.locales.fa.title} onChange={event=>updateText(item,"title",event.target.value)}/></label>
      <label className="form-row"><span>توضیحات کوتاه</span><textarea rows={2} dir="rtl" lang="fa" maxLength={200} value={item.locales.fa.description} onChange={event=>updateText(item,"description",event.target.value)}/></label>
      <label className="form-row"><span>واحد {item.price.mode==="fixed"?"قیمت (لازم)":"(اختیاری)"}</span><input dir="rtl" lang="fa" maxLength={30} value={item.locales.fa.unit} placeholder="مثلاً هر متر مربع" onChange={event=>updateText(item,"unit",event.target.value)}/></label>
      <label className="form-row"><span>تصویر محصول یا خدمت</span><select value={item.imageId??""} onChange={event=>{const {imageId:_,...rest}=item;replace(item.id,event.target.value?{...rest,imageId:event.target.value}:rest)}}><option value="">بدون تصویر</option>{images.map(image=><option key={image.id} value={image.id}>{image.alt}</option>)}</select></label>
      {item.priceUpdatedAt&&<p><small>آخرین قیمت ذخیره‌شده: <time dateTime={item.priceUpdatedAt}>{new Date(item.priceUpdatedAt).toLocaleString("fa-IR",{timeZone:"UTC"})} UTC</time></small></p>}
      <button type="button" className="pill-button" onClick={()=>onChange(items.filter(row=>row.id!==item.id))}>حذف از پیش‌نویس</button>
    </section>)}
    <small>برای ذخیره، نام و واحد قیمت لازم را وارد کنید. حذف یا تغییر این موارد فقط بعد از ذخیره در پیش‌نویس ثبت می‌شود و سایت یا غرفه را منتشر نمی‌کند.</small>
  </fieldset>;
}
