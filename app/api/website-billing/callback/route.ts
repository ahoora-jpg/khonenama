import {env} from "cloudflare:workers";
import {paymentProvider} from "@/lib/server/payment-provider";
import {verifyWebsiteCheckout,websitePaymentsEnabled} from "@/lib/server/tenant-site-billing";
export async function GET(request:Request){
 const query=new URL(request.url).searchParams;
 let status="pending";
 try{if(websitePaymentsEnabled(env))status=await verifyWebsiteCheckout((env as any).DB,query.get("order"),query.get("token"),query.get("Authority"),paymentProvider(env as any));}catch{/* fail closed */}
 return new Response(null,{status:303,headers:{Location:"https://khonenama.ir/website-billing/result?status="+encodeURIComponent(status),"Cache-Control":"no-store","Referrer-Policy":"no-referrer"}});
}
