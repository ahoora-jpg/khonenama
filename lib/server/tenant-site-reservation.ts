/** Clear abandoned provisional names, never order/receipt/paid entitlement,
 * private draft, or image records. Scope to the requested address or owner. */
export async function releaseStaleTenantReservation(db:any,businessId:number,slug:string,flag:unknown,now:Date){
 const instant=now.toISOString();
 await db.prepare("UPDATE tenant_website_reviews SET status='withdrawn',reviewed_at=? WHERE status='pending' AND (business_id=? OR slug=?) AND julianday(owner_approved_at)<=julianday(?,'-7 days')").bind(instant,businessId,slug,instant).run();
 if(flag!=="paid")return;
 // An expired, never-ordered reservation may be released. Any order, including
 // a redirected, failed or uncertain payment, preserves the address for manual
 // reconciliation; any historical paid entitlement preserves customer data.
 await db.prepare("DELETE FROM tenant_website_publications WHERE (business_id=? OR slug=?) AND julianday(expires_at)<=julianday(?) AND NOT EXISTS(SELECT 1 FROM tenant_website_orders o WHERE o.business_id=tenant_website_publications.business_id) AND NOT EXISTS(SELECT 1 FROM tenant_website_entitlements e WHERE e.business_id=tenant_website_publications.business_id) AND NOT EXISTS(SELECT 1 FROM tenant_website_reviews r WHERE r.business_id=tenant_website_publications.business_id AND r.status='pending')").bind(businessId,slug,instant).run();
}
