"use client";
import {tenantAddressUrl} from "@/lib/tenant-site-address";
import TenantSitePayment from "@/components/TenantSitePayment";
import {useEffect,useState} from "react";
type Data={revision:string|null;review:{revision:string;status:string}|null;entitlement:{slug:string;starts_at:string;expires_at:string;status:string;renewable?:boolean}|null};
const labels:Record<string,string>={pending:"در انتظار بررسی",approved:"تأیید شده",rejected:"رد شده",withdrawn:"پس گرفته شده",pilot_active:"آزمایشی فعال",paid_active:"اشتراک فعال",awaiting_payment:"تأیید اولیه؛ در انتظار پرداخت",revoked:"لغو شده",expired:"پایان یافته",scheduled:"زمان‌بندی شده"};
export default function TenantSiteLifecycle({saveVersion=0,dirty=false}:{saveVersion?:number;dirty?:boolean}){
 const [data,setData]=useState<Data|null>(null),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[confirmed,setConfirmed]=useState(false);
 async function load(){try{const r=await fetch("/api/me/business/website-lifecycle",{cache:"no-store"}),d=await r.json();if(!r.ok||!d.ok)throw Error();setData(d);}catch{setData(null);setMessage("چرخه انتشار آزمایشی هنوز فعال نیست.");}}
 useEffect(()=>{setConfirmed(false);void load()},[saveVersion]);
 async function action(action:string){
   if(!data)return;setBusy(true);setMessage("");
   try{const body=(action==="submit"||action==="publish")?{action,revision:data.revision,confirmed}:action==="withdraw"?{action,revision:data.review?.revision}:{action};
    const r=await fetch("/api/me/business/website-lifecycle",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}),d=await r.json();
    if(!r.ok||!d.ok)throw Error();setData(d);setConfirmed(false);setMessage(action==="publish"?"نسخه جدید منتشر شد.":"درخواست ثبت شد.");
   }catch{setMessage("درخواست ثبت نشد؛ نشانی اختصاصی باید معتبر، یکتا و ذخیره شده باشد. وضعیت را تازه کنید.");}finally{setBusy(false);}
 }
 return <section><h3>وضعیت سایت اشتراکی</h3><p>سایت با قالب آماده و در نشانی خود خونه‌نما ارائه می‌شود. نسخه ذخیره‌شده برای بررسی اولیه ثبت می‌شود. در صورت عرضه اشتراک، هزینه و مدت اعتبار پیش از پرداخت نمایش داده خواهد شد.</p>
 <button className="pill-button" type="button" onClick={()=>void load()} disabled={busy}>تازه‌سازی وضعیت</button>{message&&<p role="status">{message}</p>}
 {data&&<><p>درخواست: {data.review?labels[data.review.status]:"ثبت نشده"}</p>{data.entitlement&&<><p>اشتراک: {labels[data.entitlement.status]}</p>{data.entitlement.status==="awaiting_payment"?<p>مهلت رزرو نشانی: {new Date(data.entitlement.expires_at).toLocaleDateString("fa-IR")}</p>:<p>شروع: {new Date(data.entitlement.starts_at).toLocaleDateString("fa-IR")}، پایان: {new Date(data.entitlement.expires_at).toLocaleDateString("fa-IR")}</p>}{["pilot_active","paid_active"].includes(data.entitlement.status)&&<><a href={tenantAddressUrl(data.entitlement.slug)??"#"}>مشاهده سایت</a><button type="button" className="pill-button" disabled={busy} onClick={()=>void action("revoke")}>توقف انتشار سایت</button><small>توقف انتشار، اطلاعات سایت را پاک نمی‌کند و به معنی بازپرداخت نیست.</small></>}</>}
 {data.review?.status==="pending"?<button type="button" className="pill-button" disabled={busy} onClick={()=>void action("withdraw")}>پس گرفتن درخواست</button>:data.entitlement?.status==="expired"&&data.entitlement.renewable?<p>مدت اشتراک پایان یافته است. برای تمدید همان سایت و نشانی، بخش پرداخت اشتراک را بررسی کنید. محتوای ذخیره‌شده محفوظ است.</p>:<>{dirty&&<p role="status">ابتدا تغییرات پیش‌نویس را ذخیره کنید.</p>}<label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> نسخه ذخیره‌شده سایت را برای انتشار یا بررسی تأیید می‌کنم.</label><button className="pill-button" type="button" disabled={busy||dirty||!confirmed||!data.revision} onClick={()=>void action(["pilot_active","paid_active"].includes(data.entitlement?.status??"")?"publish":"submit")}>{["pilot_active","paid_active"].includes(data.entitlement?.status??"")?"انتشار تغییرات سایت":"درخواست بررسی سایت"}</button></>}
 <TenantSitePayment key={data.entitlement?.status??"new"}/></>}</section>
}
