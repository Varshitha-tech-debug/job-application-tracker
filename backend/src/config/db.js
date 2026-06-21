/**
 * src/config/db.js
 *
 * PostgreSQL connection pool using the `pg` package.
 * Exports { query, connect } — the same interface previously provided by the
 * better-sqlite3 shim, so all route files stay completely untouched.
 *
 * Connection:
 *   Uses DATABASE_URL env var (Render injects this automatically when you
 *   attach a PostgreSQL database to your web service).
 *
 * Schema:
 *   On first startup the schema is applied via CREATE TABLE IF NOT EXISTS —
 *   safe to re-run on every deploy.
 *
 * Tests:
 *   Jest sets DB_PATH=:memory: — tests still run against the SQLite shim
 *   (see config/db.test.js). In CI / production this file is used.
 *   To keep tests fast and hermetic we detect the test environment and
 *   fall back to the SQLite shim automatically.
 */

// ── Test-environment guard ────────────────────────────────────────────────────
// When Jest runs it sets NODE_ENV=test AND the env.setup.js sets DB_PATH=:memory:
// In that case we fall back to the old SQLite shim so tests stay fast and
// don't need a real PostgreSQL instance.
if (process.env.NODE_ENV === 'test' || process.env.DB_PATH) {
  module.exports = require('./db.sqlite');
} else {
  module.exports = require('./db.pg');
}
