CREATE TABLE IF NOT EXISTS tenant_website_drafts (
  business_id INTEGER PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
  content_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
