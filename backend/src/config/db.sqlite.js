/**
 * src/config/db.sqlite.js — SQLite adapter (used in tests only)
 *
 * Wraps better-sqlite3 in a pg-compatible interface:
 *   pool.query(sql, params) → { rows, rowCount }
 *   pool.connect()          → client with BEGIN/COMMIT/ROLLBACK + release()
 *
 * Migration note: this file is ONLY loaded when NODE_ENV=test or DB_PATH is set.
 * Production uses db.pg.js (real PostgreSQL via pg package).
 *
 * SQLite differences handled here:
 *  - Parameters use ? instead of $1,$2 — we convert automatically
 *  - INSERT doesn't return rows   — we fetch the inserted row after
 *  - JSONB is TEXT                — routes already use JSON.stringify
 *  - Sync API                     — wrapped in resolved Promises
 */

const Database = require('better-sqlite3');
const fs       = require('fs');
const path     = require('path');

// Database file lives next to this file
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../data/job_tracker.db');

// Ensure data directory exists
if (DB_PATH !== ':memory:') {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
}

const db = new Database(DB_PATH);

// Enable WAL mode: better concurrent read performance
db.pragma('journal_mode = WAL');
// CRITICAL: enforce foreign keys on every connection
db.pragma('foreign_keys = ON');

// Apply schema on startup — use the SQLite-compatible schema
// (the main schema.sql is now PostgreSQL; tests use an inline schema below)
const SQLITE_SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TEXT DEFAULT (datetime('now'))
);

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

CREATE TABLE IF NOT EXISTS status_history (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  status         TEXT NOT NULL,
  changed_at     TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_status_history_application_id ON status_history(application_id);
`;

const statements = SQLITE_SCHEMA.split(';').map(s => s.trim()).filter(Boolean);
for (const stmt of statements) {
  try { db.prepare(stmt).run(); } catch (_) { /* IF NOT EXISTS makes this safe */ }
}

// ─── pg-compatibility shim ───────────────────────────────────────

/**
 * Convert pg-style $1,$2 placeholders to SQLite ? placeholders.
 */
function convertPlaceholders(sql) {
  return sql.replace(/\$\d+/g, '?');
}

/**
 * Execute a SQL statement and return { rows, rowCount } like pg does.
 */
function query(sql, params = []) {
  const converted = convertPlaceholders(sql);

  // Detect RETURNING clause — SQLite doesn't support it natively
  const returningMatch = converted.match(/RETURNING\s+([\s\S]+)$/i);

  if (returningMatch) {
    const sqlWithout = converted.replace(/RETURNING[\s\S]+$/i, '').trim();
    const isInsert   = /^\s*INSERT/i.test(sqlWithout);
    const isUpdate   = /^\s*UPDATE/i.test(sqlWithout);

    let table = '';
    const insertMatch = sqlWithout.match(/INSERT\s+INTO\s+(\w+)/i);
    const updateMatch = sqlWithout.match(/UPDATE\s+(\w+)/i);
    if (insertMatch) table = insertMatch[1];
    if (updateMatch) table = updateMatch[1];

    const stmt   = db.prepare(sqlWithout);
    const result = stmt.run(...params);

    if (isInsert) {
      const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(result.lastInsertRowid);
      if (row && row.common_answers) {
        try { row.common_answers = JSON.parse(row.common_answers); } catch (_) {}
      }
      return Promise.resolve({ rows: row ? [row] : [], rowCount: result.changes });
    }

    if (isUpdate) {
      const whereMatch = sqlWithout.match(/WHERE\s+([\s\S]+)$/i);
      if (whereMatch && table) {
        const selectSql = `SELECT * FROM ${table} WHERE ${convertPlaceholders(whereMatch[1])}`;
        const setClauses = (sqlWithout.match(/SET\s+([\s\S]+?)\s+WHERE/i) || ['',''])[1];
        const setCount   = (setClauses.match(/\?/g) || []).length;
        const whereParams = params.slice(setCount);
        const row = db.prepare(selectSql).get(...whereParams);
        if (row && row.common_answers) {
          try { row.common_answers = JSON.parse(row.common_answers); } catch (_) {}
        }
        return Promise.resolve({ rows: row ? [row] : [], rowCount: result.changes });
      }
      return Promise.resolve({ rows: [], rowCount: result.changes });
    }
  }

  // Plain SELECT
  if (/^\s*SELECT/i.test(converted)) {
    const rows = db.prepare(converted).all(...params);
    rows.forEach(row => {
      if (row.common_answers && typeof row.common_answers === 'string') {
        try { row.common_answers = JSON.parse(row.common_answers); } catch (_) {}
      }
    });
    return Promise.resolve({ rows, rowCount: rows.length });
  }

  // INSERT without RETURNING, UPDATE, DELETE
  const result = db.prepare(converted).run(...params);
  return Promise.resolve({ rows: [], rowCount: result.changes });
}

/**
 * Transaction client — mimics pg's client.query / BEGIN / COMMIT / ROLLBACK / release
 */
function connect() {
  let txStarted = false;

  const client = {
    query(sql, params = []) {
      const upper = sql.trim().toUpperCase();
      if (upper === 'BEGIN')    { db.prepare('BEGIN').run();    txStarted = true; return Promise.resolve({ rows: [] }); }
      if (upper === 'COMMIT')   { db.prepare('COMMIT').run();   txStarted = false; return Promise.resolve({ rows: [] }); }
      if (upper === 'ROLLBACK') { db.prepare('ROLLBACK').run(); txStarted = false; return Promise.resolve({ rows: [] }); }
      return query(sql, params);
    },
    release() {
      if (txStarted) { try { db.prepare('ROLLBACK').run(); } catch (_) {} txStarted = false; }
    }
  };

  return Promise.resolve(client);
}

module.exports = { query, connect };
