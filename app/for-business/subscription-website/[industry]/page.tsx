import {notFound} from "next/navigation";
import SubscriptionWebsiteLanding,{subscriptionMetadata} from "@/components/SubscriptionWebsiteLanding";
import {websiteIndustries} from "@/lib/subscription-website-seo";
export const dynamicParams=false;
export function generateStaticParams(){return websiteIndustries.map(i=>({industry:i.slug}))}
export async function generateMetadata({params}:{params:Promise<{industry:string}>}){const {industry}=await params;const item=websiteIndustries.find(i=>i.slug===industry);if(!item)notFound();return subscriptionMetadata(item)}
export default async function Page({params}:{params:Promise<{industry:string}>}){const {industry}=await params;const item=websiteIndustries.find(i=>i.slug===industry);if(!item)notFound();return <SubscriptionWebsiteLanding industry={item}/>}
