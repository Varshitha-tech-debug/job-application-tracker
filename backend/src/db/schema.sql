-- =============================================================
-- Job Application Tracker — PostgreSQL Schema
-- Auto-applied by src/config/db.js on first run (CREATE TABLE IF NOT EXISTS)
-- =============================================================

-- Users
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Profiles (one-to-one with users)
-- common_answers stored as JSONB — parsed natively by PostgreSQL
CREATE TABLE IF NOT EXISTS profiles (
  id             SERIAL PRIMARY KEY,
  user_id        INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  first_name     TEXT,
  last_name      TEXT,
  phone          TEXT,
  linkedin_url   TEXT,
  resume_url     TEXT,
  common_answers JSONB NOT NULL DEFAULT '{}',
  updated_at     TIMESTAMPTZ DEFAULT NOW()
);

-- Applications
CREATE TABLE IF NOT EXISTS applications (
  id           SERIAL PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company      TEXT NOT NULL,
  role         TEXT NOT NULL,
  job_url      TEXT,
  status       TEXT NOT NULL DEFAULT 'applied'
                 CHECK (status IN ('applied','oa_test','interview','offer','rejected')),
  applied_date DATE NOT NULL DEFAULT CURRENT_DATE,
  last_updated TIMESTAMPTZ DEFAULT NOW(),
  notes        TEXT
);

CREATE INDEX IF NOT EXISTS idx_applications_user_id ON applications(user_id);

-- Status History
CREATE TABLE IF NOT EXISTS status_history (
  id             SERIAL PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  status         TEXT NOT NULL,
  changed_at     TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_status_history_application_id ON status_history(application_id);
