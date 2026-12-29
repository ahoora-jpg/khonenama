"use client";
import {useState} from "react";
type Review={business_id:number;revision:string;name:string;snapshot_json:string};
export default function AdminWebsiteLifecycle(){
 const [workflow,setWorkflow]=useState("");
 const [items,setItems]=useState<Review[]>([]),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 async function load(){setBusy(true);try{const r=await fetch("/api/admin/website-lifecycle",{cache:"no-store"}),d=await r.json();if(!r.ok||!d.ok)throw Error();setItems(d.requests);setWorkflow(d.workflow);setMessage("");}catch{setMessage("چرخه آزمایشی در دسترس نیست.");}finally{setBusy(false)}}
 async function decide(item:Review,action:"approve"|"reject"){setBusy(true);try{const r=await fetch("/api/admin/website-lifecycle",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,businessId:item.business_id,revision:item.revision})});if(!r.ok)throw Error();await load();}catch{setMessage("ثبت تصمیم انجام نشد.");}finally{setBusy(false)}}
 return <section><h3>بررسی نسخه ذخیره‌شده سایت</h3><p>{workflow==="paid"?"تأیید اولیه، نشانی را موقتاً رزرو می‌کند؛ انتشار فقط پس از پرداخت تأییدشده امکان‌پذیر است.":"تأیید آزمایشی هفت روزه، بدون دریافت هزینه و فقط روی مسیر خونه‌نما."}</p><button type="button" className="pill-button" disabled={busy} onClick={()=>void load()}>دریافت درخواست‌های بررسی</button>{message&&<p role="status">{message}</p>}{items.map(item=><article key={item.business_id}><h4>{item.name}</h4><details><summary>محتوای تأییدشده مالک</summary><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{item.snapshot_json}</pre></details><button type="button" disabled={busy} onClick={()=>void decide(item,"approve")}>{workflow==="paid"?"تأیید اولیه سایت":"تأیید آزمایشی"}</button><button type="button" disabled={busy} onClick={()=>void decide(item,"reject")}>رد درخواست</button></article>)}</section>
}
