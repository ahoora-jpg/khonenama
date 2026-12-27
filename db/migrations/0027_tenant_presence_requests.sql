CREATE TABLE IF NOT EXISTS business_presence_requests (
  business_id INTEGER PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
  requested_mode TEXT NOT NULL CHECK(requested_mode IN ('booth','website','both')),
  updated_at TEXT NOT NULL
);
