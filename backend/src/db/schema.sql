-- =============================================================
-- Job Application Tracker — SQLite Schema
-- Auto-applied by src/config/db.js on first run (no manual step needed)
-- =============================================================

-- Users
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TEXT DEFAULT (datetime('now'))
);

-- Profiles (one-to-one with users)
-- common_answers stored as JSON string, parsed in JS
CREATE TABLE IF NOT EXISTS profiles (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_name     TEXT,
  last_name      TEXT,
  phone          TEXT,
  linkedin_url   TEXT,
  resume_url     TEXT,
  common_answers TEXT NOT NULL DEFAULT '{}',
  updated_at     TEXT DEFAULT (datetime('now'))
);

-- Applications
CREATE TABLE IF NOT EXISTS applications (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company      TEXT NOT NULL,
  role         TEXT NOT NULL,
  job_url      TEXT,
  status       TEXT NOT NULL DEFAULT 'applied'
                 CHECK (status IN ('applied','oa_test','interview','offer','rejected')),
  applied_date TEXT NOT NULL DEFAULT (date('now')),
  last_updated TEXT DEFAULT (datetime('now')),
  notes        TEXT
);

CREATE INDEX IF NOT EXISTS idx_applications_user_id ON applications(user_id);

-- Status History
CREATE TABLE IF NOT EXISTS status_history (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  status         TEXT NOT NULL,
  changed_at     TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_status_history_application_id ON status_history(application_id);

-- Enable foreign key enforcement (SQLite disables it by default)
PRAGMA foreign_keys = ON;
