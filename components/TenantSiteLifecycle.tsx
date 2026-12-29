"use client";
import {tenantAddressUrl} from "@/lib/tenant-site-address";
import {useEffect,useState} from "react";
type Data={revision:string|null;review:{revision:string;status:string}|null;entitlement:{slug:string;starts_at:string;expires_at:string;status:string}|null};
const labels:Record<string,string>={pending:"در انتظار بررسی",approved:"تأیید شده",rejected:"رد شده",withdrawn:"پس گرفته شده",pilot_active:"آزمایشی فعال",revoked:"لغو شده",expired:"پایان یافته",scheduled:"زمان‌بندی شده"};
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
 return <section><h3>وضعیت سایت اشتراکی</h3><p>سایت با قالب آماده و در نشانی خود خونه‌نما ارائه می‌شود. برای آزمایش فقط نسخه ذخیره‌شده و تأییدشده بررسی می‌شود؛ پرداختی انجام نمی‌شود.</p>
 <button className="pill-button" type="button" onClick={()=>void load()} disabled={busy}>تازه‌سازی وضعیت</button>{message&&<p role="status">{message}</p>}
 {data&&<><p>درخواست: {data.review?labels[data.review.status]:"ثبت نشده"}</p>{data.entitlement&&<><p>اشتراک: {labels[data.entitlement.status]}</p><p>شروع: {new Date(data.entitlement.starts_at).toLocaleDateString("fa-IR")}، پایان: {new Date(data.entitlement.expires_at).toLocaleDateString("fa-IR")}</p>{data.entitlement.status==="pilot_active"&&<><a href={tenantAddressUrl(data.entitlement.slug)??"#"}>نشانی سایت آزمایشی</a><button type="button" className="pill-button" disabled={busy} onClick={()=>void action("revoke")}>لغو انتشار آزمایشی</button></>}</>}
 {data.review?.status==="pending"?<button type="button" className="pill-button" disabled={busy} onClick={()=>void action("withdraw")}>پس گرفتن درخواست</button>:<>{dirty&&<p role="status">ابتدا تغییرات پیش‌نویس را ذخیره کنید.</p>}<label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> نسخه ذخیره‌شده سایت را برای انتشار یا بررسی تأیید می‌کنم.</label><button className="pill-button" type="button" disabled={busy||dirty||!confirmed||!data.revision} onClick={()=>void action(data.entitlement?.status==="pilot_active"?"publish":"submit")}>{data.entitlement?.status==="pilot_active"?"انتشار تغییرات سایت":"درخواست بررسی سایت"}</button></>}
 </>}</section>
}
