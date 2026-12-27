-- Independent website image bytes, not marketplace media or public storage.
-- Immutable content-addressed rows. No upload on migration, no public entitlement.
CREATE TABLE IF NOT EXISTS tenant_website_media (
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  id TEXT NOT NULL CHECK(length(id)=64),
  mime TEXT NOT NULL CHECK(mime IN ('image/jpeg','image/png')),
  encoded TEXT NOT NULL CHECK(length(encoded) BETWEEN 1 AND 349528),
  created_at TEXT NOT NULL,
  PRIMARY KEY(business_id,id)
);
-- Application provides no UPDATE or DELETE endpoint. Snapshot retention requires these bytes.
CREATE TRIGGER IF NOT EXISTS tenant_website_media_no_update BEFORE UPDATE ON tenant_website_media
BEGIN SELECT RAISE(ABORT,'immutable website media'); END;
