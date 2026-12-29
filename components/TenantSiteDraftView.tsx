import {tenantSiteView,type TenantSiteContent,type TenantSiteLocale} from "@/lib/tenant-site-draft";
import {renderTenantSiteHtml} from "@/lib/server/tenant-site-html";
export default function TenantSiteDraftView({content,locale}:{content:TenantSiteContent;locale:TenantSiteLocale}){
 const view=tenantSiteView(content,locale);if(!view)return null;
 return <iframe title="نمای خصوصی سایت با طرح، رنگ و افکت انتخاب‌شده" sandbox="allow-same-origin" srcDoc={renderTenantSiteHtml(view,"",true)} style={{width:"100%",height:660,display:"block",border:"1px solid #aaa",borderRadius:18}}/>
}
