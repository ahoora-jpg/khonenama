-- Separate website product. No tariff, order, receipt or entitlement is seeded.
CREATE TABLE IF NOT EXISTS tenant_website_offer (
 id INTEGER PRIMARY KEY CHECK(id=1),
 amount_toman INTEGER NOT NULL CHECK(amount_toman BETWEEN 1 AND 100000000),
 duration_days INTEGER NOT NULL CHECK(duration_days BETWEEN 1 AND 366),
 enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS tenant_website_orders (
 id TEXT PRIMARY KEY, business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 slug TEXT NOT NULL, revision TEXT NOT NULL, request_key TEXT NOT NULL,
 amount_toman INTEGER NOT NULL CHECK(amount_toman BETWEEN 1 AND 100000000),
 duration_days INTEGER NOT NULL CHECK(duration_days BETWEEN 1 AND 366),
 callback_hash TEXT NOT NULL, provider TEXT NOT NULL CHECK(provider='zarinpal'),
 authority TEXT UNIQUE, reference TEXT UNIQUE,
 status TEXT NOT NULL CHECK(status IN ('created','redirected','verified','failed')),
 created_at TEXT NOT NULL, verified_at TEXT,
 UNIQUE(business_id,request_key),
 CHECK(status!='verified' OR (reference IS NOT NULL AND verified_at IS NOT NULL AND authority IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS tenant_website_entitlements (
 business_id INTEGER PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
 paid_until TEXT NOT NULL, updated_at TEXT NOT NULL, last_order_id TEXT NOT NULL UNIQUE REFERENCES tenant_website_orders(id)
);
-- One transaction advances the purchased term once, using the order's immutable
-- amount and duration. The existing booth billing plans are never touched.
CREATE TRIGGER IF NOT EXISTS tenant_website_paid_once AFTER UPDATE OF status ON tenant_website_orders
WHEN OLD.status='redirected' AND NEW.status='verified'
BEGIN
 INSERT INTO tenant_website_entitlements(business_id,paid_until,updated_at,last_order_id)
 VALUES(NEW.business_id,strftime('%Y-%m-%dT%H:%M:%fZ',NEW.verified_at,'+'||NEW.duration_days||' days'),NEW.verified_at,NEW.id)
 ON CONFLICT(business_id) DO UPDATE SET
 paid_until=strftime('%Y-%m-%dT%H:%M:%fZ',CASE WHEN julianday(tenant_website_entitlements.paid_until)>julianday(NEW.verified_at) THEN tenant_website_entitlements.paid_until ELSE NEW.verified_at END,'+'||NEW.duration_days||' days'),
 updated_at=NEW.verified_at,last_order_id=NEW.id;
 UPDATE tenant_website_publications SET starts_at=CASE WHEN OLD.verified_at IS NULL AND (SELECT last_order_id FROM tenant_website_entitlements WHERE business_id=NEW.business_id)=NEW.id AND NOT EXISTS(SELECT 1 FROM tenant_website_orders WHERE business_id=NEW.business_id AND status=\x27verified\x27 AND id!=NEW.id) THEN NEW.verified_at ELSE starts_at END,expires_at=(SELECT paid_until FROM tenant_website_entitlements WHERE business_id=NEW.business_id)
 WHERE business_id=NEW.business_id AND slug=NEW.slug AND revoked_at IS NULL AND entitlement_status='pilot_active';
END;
