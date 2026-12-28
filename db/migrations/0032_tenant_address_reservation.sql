-- Draft-only: one concurrent pending owner reservation per address, publication uniqueness preserved.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_pending_address_unique ON tenant_website_reviews(slug) WHERE status='pending' AND slug IS NOT NULL;
