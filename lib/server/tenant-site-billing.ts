import type { PaymentProvider } from "./payment-provider";
const noStore={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};
const respond=(body:unknown,status=200)=>Response.json(body,{status,headers:noStore});
const authority=(v:unknown):v is string=>typeof v==="string"&&/^A[a-zA-Z0-9]{35}$/.test(v);
const idValid=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const hash=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("");
const count=(r:any)=>Number(r?.meta?.changes??r?.changes);
export function websitePaymentsEnabled(settings:any){return settings?.TENANT_WEBSITE_WORKFLOW==="paid"&&settings.TENANT_WEBSITE_PAYMENTS==="enabled";}
export async function activeWebsitePaidUntil(db:any,id:number,instant:string):Promise<string|null>{
 try{const row=await db.prepare("SELECT paid_until FROM tenant_website_entitlements WHERE business_id=? AND julianday(paid_until)>julianday(?)").bind(id,instant).first();return typeof row?.paid_until==="string"?row.paid_until:null;}
 catch{return null;}
}
async function approvedSite(db:any,id:number,instant:string){
 return await db.prepare("SELECT p.slug,r.revision FROM tenant_website_publications p JOIN tenant_website_reviews r ON r.business_id=p.business_id AND r.slug=p.slug JOIN businesses b ON b.id=p.business_id JOIN business_presence_requests m ON m.business_id=p.business_id WHERE p.business_id=? AND p.revoked_at IS NULL AND p.entitlement_status='pilot_active' AND r.status='approved' AND b.status IN ('draft','published') AND m.requested_mode IN ('website','both') AND (julianday(p.expires_at)>julianday(?) OR EXISTS(SELECT 1 FROM tenant_website_entitlements e WHERE e.business_id=p.business_id))").bind(id,instant).first();
}
export async function websiteQuote(db:any,businessId:number,settings:any,provider:PaymentProvider|null,now=new Date()){
 if(!websitePaymentsEnabled(settings)||provider?.code!=="zarinpal")return {available:false,reason:"PAYMENTS_DISABLED"};
 const instant=now.toISOString(),site=await approvedSite(db,businessId,instant);
 if(!site)return {available:false,reason:"SITE_REVIEW_REQUIRED"};
 const offer=await db.prepare("SELECT amount_toman,duration_days FROM tenant_website_offer WHERE id=1 AND enabled=1").bind().first();
 if(!offer)return {available:false,reason:"PRICE_NOT_CONFIGURED"};
 return {available:true,amountToman:Number(offer.amount_toman),durationDays:Number(offer.duration_days),slug:String(site.slug),revision:String(site.revision)};
}
async function readJson(request:Request){
 if(!request.headers.get("content-type")?.startsWith("application/json"))return null;
 const reader=request.body?.getReader();if(!reader)return null;
 let length=0,raw="";const decoder=new TextDecoder();
 for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>2048){await reader.cancel();return null;}raw+=decoder.decode(value,{stream:true});}
 try{return JSON.parse(raw+decoder.decode());}catch{return null;}
}
type Owner={db:any;businessId:number};
export async function websiteBillingResponse(request:Request,settings:any,provider:PaymentProvider|null,resolveOwner:(request:Request)=>Promise<Owner|null>,now=new Date()):Promise<Response>{
 try{
  const owner=await resolveOwner(request);if(!owner)return respond({ok:false,error:"OWNER_REQUIRED"},403);
  const {db,businessId}=owner;const quote=await websiteQuote(db,businessId,settings,provider,now);
  const latest=await db.prepare("SELECT id,status FROM tenant_website_orders WHERE business_id=? ORDER BY created_at DESC LIMIT 1").bind(businessId).first();
  if(request.method==="GET")return respond({ok:true,quote,latest:latest??null,paidUntil:await activeWebsitePaidUntil(db,businessId,now.toISOString())});
  if(request.method!=="POST")return respond({ok:false,error:"INVALID_METHOD"},405);
  const body=await readJson(request);
  if(body?.action==="reconcile"&&Object.keys(body).sort().join(",")==="action,orderId"&&idValid(body.orderId)){
    if(!websitePaymentsEnabled(settings)||!provider)return respond({ok:false,error:"PAYMENTS_DISABLED"},409);
    const row=await db.prepare("SELECT * FROM tenant_website_orders WHERE id=? AND business_id=?").bind(body.orderId,businessId).first();
    if(!row)return respond({ok:false,error:"NOT_FOUND"},404);
    return respond({ok:true,status:await verifyWebsiteOrder(db,row,provider,now)});
  }
  if(!quote.available||!provider)return respond({ok:false,error:quote.reason??"UNAVAILABLE"},409);
  if(!body||Object.keys(body).sort().join(",")!=="amountToman,durationDays,requestKey,revision,slug"||!idValid(body.requestKey)||body.slug!==quote.slug||body.revision!==quote.revision||body.amountToman!==quote.amountToman||body.durationDays!==quote.durationDays)return respond({ok:false,error:"QUOTE_CHANGED"},409);
  const previous=await db.prepare("SELECT id,status,authority,amount_toman,duration_days,slug,revision FROM tenant_website_orders WHERE business_id=? AND request_key=?").bind(businessId,body.requestKey).first();
  if(previous){
   if(previous.amount_toman!==quote.amountToman||previous.duration_days!==quote.durationDays||previous.slug!==quote.slug||previous.revision!==quote.revision)return respond({ok:false,error:"REQUEST_KEY_REUSED"},409);
   return previous.status==="redirected"&&authority(previous.authority)?respond({ok:true,redirectUrl:"https://www.zarinpal.com/pg/StartPay/"+previous.authority}):respond({ok:false,error:"ORDER_ALREADY_EXISTS"},409);
  }
  const id=crypto.randomUUID(),token=crypto.randomUUID().replaceAll("-","")+crypto.randomUUID().replaceAll("-",""),instant=now.toISOString();
  // Recheck the approved, reserved address and exact server price atomically.
  const result=await db.prepare("INSERT OR IGNORE INTO tenant_website_orders(id,business_id,slug,revision,request_key,amount_toman,duration_days,callback_hash,provider,status,created_at) SELECT ?,?,?,?,?,?,?,?,'zarinpal','created',? WHERE EXISTS(SELECT 1 FROM tenant_website_offer WHERE id=1 AND enabled=1 AND amount_toman=? AND duration_days=?) AND EXISTS(SELECT 1 FROM tenant_website_publications p JOIN tenant_website_reviews r ON r.business_id=p.business_id AND r.slug=p.slug JOIN businesses b ON b.id=p.business_id JOIN business_presence_requests m ON m.business_id=p.business_id WHERE p.business_id=? AND p.slug=? AND r.revision=? AND p.revoked_at IS NULL AND p.entitlement_status='pilot_active' AND r.status='approved' AND b.status IN ('draft','published') AND m.requested_mode IN ('website','both') AND (julianday(p.expires_at)>julianday(?) OR EXISTS(SELECT 1 FROM tenant_website_entitlements e WHERE e.business_id=p.business_id))) AND NOT EXISTS(SELECT 1 FROM tenant_website_orders WHERE business_id=? AND status IN ('created','redirected') AND julianday(created_at)>julianday(?,'-30 minutes'))").bind(id,businessId,quote.slug,quote.revision,body.requestKey,quote.amountToman,quote.durationDays,await hash(token),instant,quote.amountToman,quote.durationDays,businessId,quote.slug,quote.revision,instant,businessId,instant).run();
  if(count(result)!==1)return respond({ok:false,error:"QUOTE_CHANGED"},409);
  try{
   const gateway=await provider.request({amountRial:quote.amountToman!*10,callbackUrl:"https://khonenama.ir/api/website-billing/callback?order="+id+"&token="+token,description:"خونه‌نما؛ اشتراک سایت "+quote.slug});
   if(!authority(gateway.authority))throw Error("INVALID_AUTHORITY");
   if(count(await db.prepare("UPDATE tenant_website_orders SET status='redirected',authority=? WHERE id=? AND status='created'").bind(gateway.authority,id).run())!==1)throw Error("ORDER_CHANGED");
   return respond({ok:true,redirectUrl:"https://www.zarinpal.com/pg/StartPay/"+gateway.authority},201);
  }catch{await db.prepare("UPDATE tenant_website_orders SET status='failed' WHERE id=? AND status='created'").bind(id).run();return respond({ok:false,error:"PAYMENT_REQUEST_FAILED"},502);}
 }catch{return respond({ok:false,error:"PAYMENTS_UNAVAILABLE"},503);}
}
export async function verifyWebsiteCheckout(db:any,id:unknown,token:unknown,submittedAuthority:unknown,provider:PaymentProvider|null,now=new Date()):Promise<string>{
 if(!idValid(id)||typeof token!=="string"||!/^[a-f0-9]{64}$/.test(token)||!authority(submittedAuthority))return "invalid";
 const row=await db.prepare("SELECT * FROM tenant_website_orders WHERE id=?").bind(id).first();
 if(!row||row.callback_hash!==await hash(token)||row.authority!==submittedAuthority)return "invalid";
 return verifyWebsiteOrder(db,row,provider,now);
}
async function verifyWebsiteOrder(db:any,row:any,provider:PaymentProvider|null,now:Date):Promise<string>{
 const id=String(row.id);
 if(row.status==="verified")return "paid";
 if(row.status!=="redirected"||!provider||provider.code!==row.provider)return "pending";
 // Browser status, reference, amount and business_id are not trusted. Verify
 // directly with Zarinpal against the exact amount saved before redirect.
 // Coalesce repeated browser/admin requests; keep pending retryable and never delete receipts.
 const claim=await db.prepare("UPDATE tenant_website_orders SET verify_attempt_at=? WHERE id=? AND status='redirected' AND (verify_attempt_at IS NULL OR julianday(verify_attempt_at)<=julianday(?,'-10 seconds'))").bind(now.toISOString(),id,now.toISOString()).run();
 if(count(claim)!==1)return "pending";
 let proof;try{proof=await provider.verify(row.authority,row.amount_toman*10);}catch{return "pending";}
 if(!proof.verified||typeof proof.reference!=="string"||!/^[0-9]{1,30}$/.test(proof.reference))return "pending";
 try{
  const result=await db.prepare("UPDATE tenant_website_orders SET status='verified',reference=?,verified_at=? WHERE id=? AND status='redirected' AND NOT EXISTS(SELECT 1 FROM tenant_website_orders WHERE reference=? AND id!=?) AND NOT EXISTS(SELECT 1 FROM billing_receipts WHERE provider='zarinpal' AND reference=?)").bind(proof.reference,now.toISOString(),id,proof.reference,id,proof.reference).run();
  if(count(result)===1)return "paid";
  const current=await db.prepare("SELECT status FROM tenant_website_orders WHERE id=?").bind(id).first();
  return current?.status==="verified"?"paid":"pending";
 }catch{return "pending";}
}
