-- Bounded, tenant-scoped counters. No records are seeded.
CREATE TABLE IF NOT EXISTS tenant_website_action_limits (
 business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 action TEXT NOT NULL CHECK(action IN ('draft-write','media-upload','media-delete','media-read','lifecycle-write','billing-write')),
 minute INTEGER NOT NULL, requests INTEGER NOT NULL CHECK(requests>=1),
 PRIMARY KEY(business_id,action)
);
-- Keep verified and pending provider records; rate-limit repeated verification,
-- including calls from a previously issued callback token.
ALTER TABLE tenant_website_orders ADD COLUMN verify_attempt_at TEXT;
-- Only the explicitly guarded unpaid-reservation cleanup removes publication rows.
-- Carry the release to the existing review record in the same SQLite transaction.
CREATE TRIGGER IF NOT EXISTS tenant_website_release_unpaid_review AFTER DELETE ON tenant_website_publications
BEGIN
 UPDATE tenant_website_reviews SET status='withdrawn',reviewed_at=OLD.expires_at
 WHERE business_id=OLD.business_id AND slug=OLD.slug AND status='approved';
END;
