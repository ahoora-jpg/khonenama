-- Separate, immutable-by-editor snapshot. No row is provisioned by this migration.
-- Future operator workflow must record both separate approvals and expiry.
CREATE TABLE IF NOT EXISTS tenant_website_publications (
  business_id INTEGER PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE CHECK(length(slug) BETWEEN 2 AND 80),
  snapshot_json TEXT NOT NULL,
  owner_approved_at TEXT NOT NULL,
  operator_approved_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  starts_at TEXT NOT NULL,
  entitlement_status TEXT NOT NULL CHECK(entitlement_status IN ('pilot_active','revoked')),
  CHECK(julianday(starts_at) IS NOT NULL AND julianday(expires_at)>julianday(starts_at)),
  CHECK(julianday(owner_approved_at) IS NOT NULL),
  CHECK(julianday(operator_approved_at) IS NOT NULL),
  CHECK(julianday(expires_at) > julianday(owner_approved_at)),
  CHECK(julianday(expires_at) > julianday(operator_approved_at))
);

-- Bounded fixed-window usage: one row per active tenant plus singleton shared row.
CREATE TABLE IF NOT EXISTS tenant_website_traffic (scope INTEGER PRIMARY KEY, minute INTEGER NOT NULL, requests INTEGER NOT NULL);
