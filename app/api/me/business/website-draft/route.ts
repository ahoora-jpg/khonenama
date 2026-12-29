import { tenantActionGate } from "@/lib/server/tenant-site-limits";
import { getWebsiteMediaOwner } from "@/lib/server/tenant-site-media-owner";
import { defaultSiteContent, normalizeStoredTenantSiteContent, normalizeTenantSiteDraftInput, stampTenantCatalog } from "@/lib/tenant-site-draft";
import { readTenantSiteDraft, saveTenantSiteDraftVersion } from "@/lib/server/tenant-site-draft";
import { ownsTenantGallery } from "@/lib/server/tenant-site-media";
const headers = { "Cache-Control":"private, no-store" };
function reply(body: unknown, status=200) { return Response.json(body,{status,headers}); }

export async function GET(request: Request) {
  const owned = await getWebsiteMediaOwner(request);
  if (!owned) return reply({ok:false,error:"OWNER_REQUIRED"},403);
  const businessId=owned.businessId;
  try {
    const draft=await readTenantSiteDraft(owned.db,businessId,defaultSiteContent(owned.name),normalizeStoredTenantSiteContent);
    return reply({ok:true,draft});
  } catch {
    return reply({ok:false,error:"LOAD_FAILED"},500);
  }
}
export async function PUT(request: Request) {
  const owned = await getWebsiteMediaOwner(request);
  if (!owned) return reply({ok:false,error:"OWNER_REQUIRED"},403);
  const businessId=owned.businessId;
  const blocked=await tenantActionGate(owned,"draft-write");if(blocked)return blocked;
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
    const previous=await readTenantSiteDraft(owned.db,businessId,defaultSiteContent(owned.name),normalizeStoredTenantSiteContent);
    const expected=request.headers.get("If-Match");
    if(expected!==(previous.updatedAt??"new"))return reply({ok:false,error:"STALE_DRAFT"},409);
    const content=stampTenantCatalog(requested,previous.content,new Date().toISOString());
    const draft=await saveTenantSiteDraftVersion(owned.db,businessId,content,previous.updatedAt);
    if(!draft)return reply({ok:false,error:"STALE_DRAFT"},409);
    return reply({ok:true,draft});
  } catch(error) {
    if(error instanceof SyntaxError) return reply({ok:false,error:"INVALID_REQUEST"},400);
    return reply({ok:false,error:"SAVE_FAILED"},500);
  }
}
