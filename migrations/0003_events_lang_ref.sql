-- Additive only, like 0002: old code keeps working against this schema (its
-- INSERTs name their columns, and the new ones are nullable). Apply it BEFORE
-- deploying the code that uses it: that code's INSERT names lang and ref, and
-- fails (the view is then not logged) until they exist. ALTER TABLE ... ADD
-- COLUMN cannot be repeated, so run this file once.

-- The browser's primary language, the first subtag of Accept-Language if it is
-- two letters ('ko'); NULL otherwise and for old rows.
ALTER TABLE visits ADD COLUMN lang TEXT;

-- An outreach tag from ?ref=, kept only if it matches ^[a-z0-9-]{1,32}$; NULL
-- otherwise and for old rows.
ALTER TABLE visits ADD COLUMN ref TEXT;

-- Events: what a reader did on a page, carried by the read beacon. Labels from
-- the fixed lists in analytics/events.js, never values; see analytics/visit.js.
CREATE TABLE IF NOT EXISTS events (
  id      INTEGER PRIMARY KEY,   -- rowid; no AUTOINCREMENT (cheaper writes)
  ts      TEXT    NOT NULL,      -- hour of the beacon, UTC, "YYYY-MM-DDTHH:00Z"
  path    TEXT    NOT NULL,      -- page path, no query string
  country TEXT,                  -- ISO 3166-1 alpha-2
  org     TEXT,                  -- network (AS) organisation name
  asn     INTEGER,               -- network (AS) number
  device  TEXT,                  -- 'mobile' | 'desktop'
  kind    TEXT    NOT NULL,      -- 'sim' | 'out' | 'copy' | 'section'
  label   TEXT    NOT NULL       -- from the list for its kind, e.g. 'trap-burst', 'arxiv', 'citation', 'introduction'
);

CREATE INDEX IF NOT EXISTS events_ts ON events (ts);
