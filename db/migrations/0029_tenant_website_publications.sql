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
  CHECK(julianday(owner_approved_at) IS NOT NULL),
  CHECK(julianday(operator_approved_at) IS NOT NULL),
  CHECK(julianday(expires_at) > julianday(owner_approved_at)),
  CHECK(julianday(expires_at) > julianday(operator_approved_at))
);
