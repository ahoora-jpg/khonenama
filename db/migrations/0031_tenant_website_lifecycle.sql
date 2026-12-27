-- Unapplied pilot-only lifecycle. Approval transition and publication are one SQLite statement.
CREATE TABLE IF NOT EXISTS tenant_website_reviews (
 business_id INTEGER PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
 revision TEXT NOT NULL, snapshot_json TEXT NOT NULL, draft_updated_at TEXT NOT NULL,
 owner_approved_at TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('pending','approved','rejected','withdrawn')),
 reviewed_at TEXT, starts_at TEXT, expires_at TEXT, slug TEXT
);
CREATE TRIGGER IF NOT EXISTS tenant_website_review_publish AFTER UPDATE OF status ON tenant_website_reviews
WHEN OLD.status='pending' AND NEW.status='approved'
BEGIN
 INSERT INTO tenant_website_publications(business_id,slug,snapshot_json,owner_approved_at,operator_approved_at,expires_at,revoked_at,starts_at,entitlement_status)
 VALUES(NEW.business_id,NEW.slug,NEW.snapshot_json,NEW.owner_approved_at,NEW.reviewed_at,NEW.expires_at,NULL,NEW.starts_at,'pilot_active')
 ON CONFLICT(business_id) DO UPDATE SET slug=excluded.slug,snapshot_json=excluded.snapshot_json,owner_approved_at=excluded.owner_approved_at,operator_approved_at=excluded.operator_approved_at,expires_at=excluded.expires_at,revoked_at=NULL,starts_at=excluded.starts_at,entitlement_status='pilot_active';
END;

CREATE TRIGGER IF NOT EXISTS tenant_website_revoke_withdraw AFTER UPDATE OF revoked_at ON tenant_website_publications
WHEN NEW.revoked_at IS NOT NULL
BEGIN
 UPDATE tenant_website_reviews SET status='withdrawn',reviewed_at=NEW.revoked_at WHERE business_id=NEW.business_id AND status='pending';
END;
CREATE TRIGGER IF NOT EXISTS tenant_website_booth_revoke AFTER UPDATE OF requested_mode ON business_presence_requests
WHEN NEW.requested_mode='booth'
BEGIN
 UPDATE tenant_website_publications SET revoked_at=NEW.updated_at,entitlement_status='revoked' WHERE business_id=NEW.business_id AND revoked_at IS NULL;
 UPDATE tenant_website_reviews SET status='withdrawn',reviewed_at=NEW.updated_at WHERE business_id=NEW.business_id AND status='pending';
END;
