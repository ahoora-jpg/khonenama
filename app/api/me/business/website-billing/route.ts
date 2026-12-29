import {env} from "cloudflare:workers";
import {getWebsiteMediaOwner} from "@/lib/server/tenant-site-media-owner";
import {websiteBillingResponse} from "@/lib/server/tenant-site-billing";
import {paymentProvider} from "@/lib/server/payment-provider";
function handle(request:Request){return websiteBillingResponse(request,env,paymentProvider(env as any),getWebsiteMediaOwner);}
export const GET=handle;
export const POST=handle;
