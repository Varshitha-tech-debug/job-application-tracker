/**
 * tests/env.setup.js
 *
 * Runs BEFORE any module is imported (Jest setupFiles).
 * Sets environment variables so db.js uses an in-memory SQLite database
 * instead of the real data file — tests are fully isolated from production data.
 */
process.env.DB_PATH       = ':memory:';
process.env.JWT_SECRET    = 'test-super-secret-key-for-jest-only';
process.env.JWT_EXPIRES_IN = '7d';
process.env.NODE_ENV      = 'test';
process.env.PORT          = '5001'; // avoid clashing with a running dev server
process.env.ALLOWED_ORIGINS = 'http://localhost:5173';
