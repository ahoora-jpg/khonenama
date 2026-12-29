import {env} from "cloudflare:workers";
import {withTenantAction} from "@/lib/server/tenant-site-limits";
import {getWebsiteMediaOwner} from "@/lib/server/tenant-site-media-owner";
import {websiteBillingResponse} from "@/lib/server/tenant-site-billing";
import {paymentProvider} from "@/lib/server/payment-provider";
function handle(request:Request){return websiteBillingResponse(request,env,paymentProvider(env as any),getWebsiteMediaOwner);}
export const GET=handle;
export function POST(request:Request){return withTenantAction(request,getWebsiteMediaOwner,"billing-write",owner=>websiteBillingResponse(request,env,paymentProvider(env as any),async()=>owner));}
