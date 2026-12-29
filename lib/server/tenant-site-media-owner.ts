import { getOwnedBusiness } from "@/lib/server/business-media";
import { readTenantPresence } from "@/lib/server/tenant-presence";
/** A tenant is derived exclusively from an active owner membership, never client input. */
export async function getWebsiteMediaOwner(request:Request){
  const owned=await getOwnedBusiness(request);
  if(!owned)return null;
  const businessId=Number(owned.business.id);
  const member=await owned.db.prepare("SELECT 1 AS allowed FROM business_members WHERE user_id=? AND business_id=? AND status='active' AND role='owner' LIMIT 1").bind(owned.session.user_id,businessId).first();
  if(!member?.allowed||(await readTenantPresence(owned.db,businessId)).mode==="booth")return null;
  return {db:owned.db,businessId,name:String(owned.business.name)};
}
