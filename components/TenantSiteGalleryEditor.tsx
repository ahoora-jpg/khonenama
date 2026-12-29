"use client";
import {useState} from "react";
import {MAX_TENANT_GALLERY_ITEMS,type TenantGalleryItem} from "@/lib/tenant-site-draft";
const LIMIT=256*1024;
async function prepareImage(file:File):Promise<Blob>{
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>12*1024*1024)throw Error("INVALID_IMAGE");
  const source=await createImageBitmap(file);
  try{
    if(source.width*source.height>32000000)throw Error("IMAGE_TOO_LARGE");
    for(const max of [1000,800,600,450,320]){
      const scale=Math.min(1,max/Math.max(source.width,source.height)),canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(source.width*scale));canvas.height=Math.max(1,Math.round(source.height*scale));
      const ctx=canvas.getContext("2d");if(!ctx)throw Error("CANVAS");
      ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(source,0,0,canvas.width,canvas.height);
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/png"));
      if(blob&&blob.size<=LIMIT)return blob;
    }
    throw Error("IMAGE_TOO_LARGE");
  }finally{source.close();}
}
export default function TenantSiteGalleryEditor({items,onChange,disabled}:{items:TenantGalleryItem[];onChange:(items:TenantGalleryItem[])=>void;disabled:boolean}){
  const [file,setFile]=useState<File|null>(null),[alt,setAlt]=useState(""),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
  async function add(){
    if(!file||alt.trim().length<2||items.length>=MAX_TENANT_GALLERY_ITEMS)return;
    setBusy(true);setMessage("");
    try{
      const data=await prepareImage(file);
      const response=await fetch("/api/me/business/website-media",{method:"POST",headers:{"Content-Type":data.type,"X-Image-Alt":encodeURIComponent(alt.trim())},body:data});
      const result=await response.json();
      if(!response.ok||!result.ok||!result.image)throw Error("UPLOAD_FAILED");
      if(items.some(item=>item.id===result.image.id)){setMessage("این تصویر در فهرست هست.");return;}
      onChange([...items,result.image]);setAlt("");setFile(null);setMessage("تصویر خصوصی اضافه شد؛ پیش‌نویس را ذخیره کنید.");
    }catch{setMessage("تصویر اضافه نشد. اندازه و نوع تصویر، توضیح و ظرفیت تصاویر را بررسی کنید.");}
    finally{setBusy(false);}
  }
  return <fieldset disabled={disabled||busy}>
    <legend>تصاویر و نمونه‌کارها</legend>
    <p>تا شش تصویر خصوصی برای سایت انتخاب کنید. از عکس‌های مجاز خودتان استفاده کنید. تصویر تا زمان انتشار نسخه سایت عمومی نیست و گالری غرفه تغییر نمی‌کند.</p>
    <label className="form-row"><span>انتخاب تصویر</span><input type="file" accept="image/jpeg,image/png,image/webp" disabled={items.length>=MAX_TENANT_GALLERY_ITEMS} onChange={event=>setFile(event.target.files?.[0]||null)}/></label>
    <label className="form-row"><span>توضیح کوتاه تصویر برای مشتری</span><input maxLength={160} value={alt} onChange={event=>setAlt(event.target.value)} placeholder="مثلاً پرده کتان اتاق پذیرایی"/></label>
    <button className="pill-button" type="button" disabled={busy||disabled||!file||alt.trim().length<2||items.length>=MAX_TENANT_GALLERY_ITEMS} onClick={()=>void add()}>{busy?"در حال آماده‌سازی…":"افزودن تصویر خصوصی"}</button>
    {message&&<p role="status">{message}</p>}
    {items.map((item,index)=><div key={item.id} style={{padding:12,border:"1px solid currentColor",borderRadius:10,marginBlock:12}}>
      <img src={"/api/me/business/website-media/"+item.id} alt={item.alt} loading="lazy" style={{width:"100%",maxWidth:240,height:"auto"}}/>
      <label className="form-row"><span>توضیح تصویر {index+1}</span><input maxLength={160} value={item.alt} onChange={event=>onChange(items.map(row=>row.id===item.id?{...row,alt:event.target.value}:row))}/></label>
      <button type="button" className="pill-button" onClick={()=>onChange(items.filter(row=>row.id!==item.id))}>حذف از پیش‌نویس</button>
    </div>)}
    <small>حذف از پیش‌نویس، تصویرِ قبلاً تأییدشده را تغییر نمی‌دهد. ظرفیت آزمایشی ذخیره ۲۴ تصویر متفاوت است.</small>
  </fieldset>;
}
