-- Apply to BIGLWA_ACCOUNT_DB before enabling BIB. No URLs or cookies stored.
CREATE TABLE IF NOT EXISTS bib_sessions (reservation TEXT PRIMARY KEY, uid TEXT NOT NULL, day TEXT NOT NULL, expires_at INTEGER NOT NULL, session_id TEXT UNIQUE, ended INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS bib_sessions_day_uid ON bib_sessions(day,uid);
CREATE INDEX IF NOT EXISTS bib_sessions_active ON bib_sessions(uid,ended,expires_at);
