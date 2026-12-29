"use client";
import {useEffect,useState} from "react";
type Quote={available:boolean;amountToman:number;durationDays:number;revision:string;slug:string};
type Latest={id:string;status:string}|null;
export default function TenantSitePayment(){
 const [quote,setQuote]=useState<Quote|null>(null),[latest,setLatest]=useState<Latest>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const [requestKey,setRequestKey]=useState("");
 async function load(){try{const r=await fetch("/api/me/business/website-billing",{cache:"no-store"}),d=await r.json();if(r.ok&&d.ok){setQuote(d.quote?.available?d.quote:null);setLatest(d.latest??null);}}catch{/* checkout remains unavailable */}}
 useEffect(()=>{void load()},[]);
 async function pay(){
  if(!quote||busy)return;
  const key=requestKey||crypto.randomUUID();setRequestKey(key);setBusy(true);setMessage("");
  try{
   const r=await fetch("/api/me/business/website-billing",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({amountToman:quote.amountToman,durationDays:quote.durationDays,slug:quote.slug,revision:quote.revision,requestKey:key})}),d=await r.json();
   if(!r.ok||!d.ok||typeof d.redirectUrl!=="string"||!/^https:\/\/www\.zarinpal\.com\/pg\/StartPay\/A[a-zA-Z0-9]{35}$/.test(d.redirectUrl))throw Error();
   window.location.assign(d.redirectUrl);
  }catch{setMessage("امکان ایجاد پرداخت نبود. پیش از تلاش دوباره وضعیت پرداخت را بررسی کنید.");await load();}finally{setBusy(false);}
 }
 async function reconcile(){if(!latest||busy)return;setBusy(true);try{const r=await fetch("/api/me/business/website-billing",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"reconcile",orderId:latest.id})}),d=await r.json();if(!r.ok||!d.ok)throw Error();setMessage(d.status==="paid"?"پرداخت تأیید شد. وضعیت سایت را تازه کنید.":"نتیجه پرداخت هنوز قطعی نیست.");await load();}catch{setMessage("بررسی پرداخت انجام نشد.")}finally{setBusy(false)}}
 if(!quote&&!latest)return null;
 return <section><h4>اشتراک و پرداخت</h4>{quote&&<><p>{quote.amountToman.toLocaleString("fa-IR")} تومان برای {quote.durationDays.toLocaleString("fa-IR")} روز</p><button className="pill-button dark" type="button" disabled={busy} onClick={()=>void pay()}>پرداخت اشتراک سایت</button></>}{latest?.status==="redirected"&&<button className="pill-button" type="button" disabled={busy} onClick={()=>void reconcile()}>بررسی نتیجه پرداخت قبلی</button>}{message&&<p role="status">{message}</p>}</section>;
}
