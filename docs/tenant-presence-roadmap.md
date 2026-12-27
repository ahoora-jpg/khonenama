# Optional standalone websites for Khonenama
The existing `businesses.id` and active owner/manager membership are the tenant boundary. Current profiles already have logo/cover/gallery, public URL, quotes, analytics and subscription capabilities. Current free/pro/premium booth plans are unchanged.

## Stage 1 (this PR)
Three independent preferences: booth only, website only, or both. Default is booth, no automatic paid upgrade. Owner records a non-binding request, visible to authenticated administrator; owner can cancel by selecting booth. New applicants choose on registration: website-only keeps the underlying business record in draft, so a public booth is not created by onboarding. No invoices, prices, provisioned website, entitlement, domain or changes to directory visibility. Existing public URLs, search, data and billing remain unchanged.

## Stage 2
Build a common standalone website renderer, separate from the directory view, with existing tenant ID, content, galleries, service and price fields, themes and contact settings. Owner-only editing; public host resolution requires explicit website entitlement and verified domain ownership; no tenant IDs supplied by clients. Include first-party independent website metrics and prevent private data leaking across tenants. Website-only onboarding does not require a published directory listing; keep it that way through activation. Keep directory visibility separate from website entitlement. Do not copy all public site pages or expose draft/suspended tenants. Keep one canonical per content/channel and prevent duplicate indexation.
 
## Stage 3
Define higher website tariff and optional combined package with the owner, separate from current booth plans; show fees, terms, setup, renewals and cancellation before payment. Only enable charge/automatic provisioning with explicit approval. Roll out to a consenting pilot, test two independent tenant sessions, domain claims, downgrade and expiry, then production. 
Ahoora Studio could later reuse the architecture as a distinct offering, not an automatic change to its existing marketing website.
