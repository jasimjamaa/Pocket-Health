CREATE TABLE IF NOT EXISTS threads (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 50),
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 10000),
  owner_uuid TEXT NOT NULL,
  posted_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS replies (
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES replies(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 10000),
  owner_uuid TEXT NOT NULL,
  posted_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS replies_by_thread ON replies(thread_id, posted_at);
