import { getOwnedBusiness } from "@/lib/server/business-media";
import { readTenantPresence } from "@/lib/server/tenant-presence";
import { defaultSiteContent, normalizeStoredTenantSiteContent, normalizeTenantSiteDraftInput, stampTenantCatalog } from "@/lib/tenant-site-draft";
import { readTenantSiteDraft, saveTenantSiteDraft } from "@/lib/server/tenant-site-draft";
import { ownsTenantGallery } from "@/lib/server/tenant-site-media";
const headers = { "Cache-Control":"private, no-store" };
function reply(body: unknown, status=200) { return Response.json(body,{status,headers}); }

export async function GET(request: Request) {
  const owned = await getOwnedBusiness(request);
  if (!owned) return reply({ok:false,error:"UNAUTHENTICATED"},401);
  const businessId=Number(owned.business.id);
  if ((await readTenantPresence(owned.db,businessId)).mode === "booth") return reply({ok:false,error:"WEBSITE_NOT_REQUESTED"},403);
  try {
    const draft=await readTenantSiteDraft(owned.db,businessId,defaultSiteContent(owned.business.name),normalizeStoredTenantSiteContent);
    return reply({ok:true,draft});
  } catch {
    return reply({ok:false,error:"LOAD_FAILED"},500);
  }
}
export async function PUT(request: Request) {
  const owned = await getOwnedBusiness(request);
  if (!owned) return reply({ok:false,error:"UNAUTHENTICATED"},401);
  const businessId=Number(owned.business.id);
  if ((await readTenantPresence(owned.db,businessId)).mode === "booth") return reply({ok:false,error:"WEBSITE_NOT_REQUESTED"},403);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({ok:false,error:"INVALID_REQUEST"},400);
  const reader=request.body?.getReader();
  if (!reader) return reply({ok:false,error:"INVALID_REQUEST"},400);
  let length=0,input="";
  const decoder=new TextDecoder();
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done) break;
      length+=value.byteLength;
      if(length>64000){await reader.cancel();return reply({ok:false,error:"TOO_LARGE"},413);}
      input+=decoder.decode(value,{stream:true});
    }
    input+=decoder.decode();
    const requested=normalizeTenantSiteDraftInput(JSON.parse(input));
    if(!requested) return reply({ok:false,error:"INVALID_CONTENT"},400);
    if(!await ownsTenantGallery(owned.db,businessId,requested.gallery))return reply({ok:false,error:"INVALID_GALLERY"},400);
    const previous=await readTenantSiteDraft(owned.db,businessId,defaultSiteContent(owned.business.name),normalizeStoredTenantSiteContent);
    if(JSON.stringify(previous.content.gallery)!==JSON.stringify(requested.gallery)||(previous.content.addressSlug??"")!==(requested.addressSlug??"")){
      const member=await owned.db.prepare("SELECT 1 AS allowed FROM business_members WHERE user_id=? AND business_id=? AND status=\x27active\x27 AND role=\x27owner\x27 LIMIT 1").bind(owned.session.user_id,businessId).first();
      if(!member?.allowed)return reply({ok:false,error:"OWNER_REQUIRED"},403);
    }
    const content=stampTenantCatalog(requested,previous.content,new Date().toISOString());
    const draft=await saveTenantSiteDraft(owned.db,businessId,content);
    return reply({ok:true,draft});
  } catch(error) {
    if(error instanceof SyntaxError) return reply({ok:false,error:"INVALID_REQUEST"},400);
    return reply({ok:false,error:"SAVE_FAILED"},500);
  }
}
