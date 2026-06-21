/**
 * src/config/db.pg.js — PostgreSQL adapter (production)
 *
 * Uses the `pg` package Pool for all database operations.
 * Exports { query, connect } matching the same interface as db.sqlite.js
 * so all route files need zero changes.
 *
 * Connection:
 *   DATABASE_URL env var — Render injects this automatically when a PostgreSQL
 *   database is attached to the web service.
 *
 * Schema:
 *   On startup, runs schema.sql via CREATE TABLE IF NOT EXISTS.
 *   Safe to re-run on every deploy.
 *
 * JSONB:
 *   pg automatically parses JSONB columns — no JSON.parse() needed.
 *   common_answers arrives as a JS object directly.
 */

const { Pool } = require('pg');
const fs       = require('fs');
const path     = require('path');

if (!process.env.DATABASE_URL) {
  throw new Error(
    'DATABASE_URL is not set. ' +
    'On Render, attach a PostgreSQL database to your web service and it will be injected automatically. ' +
    'For local development, copy backend/.env.example to backend/.env and set DATABASE_URL.'
  );
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Render PostgreSQL (and most hosted PG) requires SSL
  ssl: process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: false }
    : false,
  // Connection pool sizing — free tier has a limited max_connections
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// ── Schema auto-apply ─────────────────────────────────────────────────────────
// Runs once on startup. CREATE TABLE IF NOT EXISTS makes it idempotent.
(async () => {
  const schemaPath = path.join(__dirname, '../db/schema.sql');
  const schema     = fs.readFileSync(schemaPath, 'utf8');
  try {
    await pool.query(schema);
    console.log('✅ PostgreSQL schema applied');
  } catch (err) {
    console.error('❌ Failed to apply schema:', err.message);
    // Don't crash — table might already exist with slight diff; let routes handle errors
  }
})();

pool.on('connect', () => {
  if (process.env.NODE_ENV !== 'production') {
    console.log('🐘 PostgreSQL client connected');
  }
});

pool.on('error', (err) => {
  console.error('PostgreSQL pool error:', err.message);
});

// ── Exported interface (matches db.sqlite.js exactly) ────────────────────────

/**
 * Run a SQL query and return { rows, rowCount }.
 * Parameters use $1, $2 ... style (native pg syntax).
 */
function query(sql, params = []) {
  return pool.query(sql, params).then(result => ({
    rows:     result.rows,
    rowCount: result.rowCount,
  }));
}

/**
 * Acquire a client from the pool for multi-statement transactions.
 * Returns a client with .query(), .release(), and supports BEGIN/COMMIT/ROLLBACK.
 */
async function connect() {
  const client = await pool.connect();

  return {
    async query(sql, params = []) {
      const result = await client.query(sql, params);
      return { rows: result.rows, rowCount: result.rowCount };
    },
    release() {
      client.release();
    },
  };
}

module.exports = { query, connect };
