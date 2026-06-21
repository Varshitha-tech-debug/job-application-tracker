/**
 * src/config/db.js — SQLite adapter
 *
 * Wraps better-sqlite3 in a pg-compatible interface:
 *   pool.query(sql, params) → { rows, rowCount }
 *   pool.connect()          → client with BEGIN/COMMIT/ROLLBACK + release()
 *
 * This means ALL route files stay unchanged — they still call pool.query()
 * and pool.connect() exactly as written for PostgreSQL.
 *
 * Migration note: to switch to PostgreSQL later, replace this file only.
 * The rest of the codebase is DB-agnostic.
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
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);

// Enable WAL mode: better concurrent read performance
db.pragma('journal_mode = WAL');
// CRITICAL: enforce foreign keys on every connection
db.pragma('foreign_keys = ON');

// Apply schema on startup (CREATE TABLE IF NOT EXISTS — safe to re-run)
const schema = fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8');
// Run each statement separately (SQLite can't exec multiple at once via exec for PRAGMA)
const statements = schema.split(';').map(s => s.trim()).filter(Boolean);
for (const stmt of statements) {
  try { db.prepare(stmt).run(); } catch (_) { /* IF NOT EXISTS makes this safe */ }
}

console.log('✅ SQLite database ready at', DB_PATH);

// ─── pg-compatibility shim ───────────────────────────────────────

/**
 * Convert pg-style $1,$2 placeholders to SQLite ? placeholders.
 * pg:     INSERT INTO users VALUES ($1, $2)
 * sqlite: INSERT INTO users VALUES (?, ?)
 */
function convertPlaceholders(sql) {
  return sql.replace(/\$\d+/g, '?');
}

/**
 * Execute a SQL statement and return { rows, rowCount } like pg does.
 * Handles SELECT, INSERT (with RETURNING), UPDATE, DELETE.
 */
function query(sql, params = []) {
  const converted = convertPlaceholders(sql);

  // Detect RETURNING clause — SQLite doesn't support it natively
  const returningMatch = converted.match(/RETURNING\s+([\s\S]+)$/i);

  if (returningMatch) {
    // Strip RETURNING and figure out the table + id
    const sqlWithout = converted.replace(/RETURNING[\s\S]+$/i, '').trim();
    const isInsert   = /^\s*INSERT/i.test(sqlWithout);
    const isUpdate   = /^\s*UPDATE/i.test(sqlWithout);

    // Extract table name for re-fetching
    let table = '';
    const insertMatch = sqlWithout.match(/INSERT\s+INTO\s+(\w+)/i);
    const updateMatch = sqlWithout.match(/UPDATE\s+(\w+)/i);
    if (insertMatch) table = insertMatch[1];
    if (updateMatch) table = updateMatch[1];

    const stmt   = db.prepare(sqlWithout);
    const result = stmt.run(...params);

    if (isInsert) {
      const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(result.lastInsertRowid);
      // Parse common_answers JSON if present
      if (row && row.common_answers) {
        try { row.common_answers = JSON.parse(row.common_answers); } catch (_) {}
      }
      return Promise.resolve({ rows: row ? [row] : [], rowCount: result.changes });
    }

    if (isUpdate) {
      // For UPDATE ... WHERE id = ? AND user_id = ?, re-fetch by extracting WHERE conditions
      // Simple approach: grab the last modified row using changes
      // We'll select using the WHERE clause params (last two are usually id, user_id)
      const whereMatch = sqlWithout.match(/WHERE\s+([\s\S]+)$/i);
      if (whereMatch && table) {
        // Re-select with same WHERE
        const selectSql = `SELECT * FROM ${table} WHERE ${convertPlaceholders(whereMatch[1])}`;
        // Params for WHERE — strip SET params, keep WHERE params
        // Heuristic: WHERE params start after SET params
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
 * Routes use this for multi-statement transactions.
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
      // Roll back any uncommitted transaction on release (safety net)
      if (txStarted) { try { db.prepare('ROLLBACK').run(); } catch (_) {} txStarted = false; }
    }
  };

  return Promise.resolve(client);
}

module.exports = { query, connect };
