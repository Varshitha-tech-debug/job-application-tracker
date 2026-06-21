/**
 * tests/helpers.js
 *
 * Shared utilities for all test suites:
 *  - clearDb()           — wipe all tables between tests (keeps schema)
 *  - registerUser()      — POST /auth/register
 *  - loginUser()         — POST /auth/login
 *  - registerAndLogin()  — register + login in one call, returns { token, user }
 *  - authHeader()        — returns { Authorization: 'Bearer <token>' }
 */

const request = require('supertest');
const app     = require('../src/index');
const db      = require('../src/config/db');

/**
 * Wipe all rows from every table.
 * Called in beforeEach so each test starts with a clean slate.
 * Deletion order respects foreign key constraints (children before parents).
 */
async function clearDb() {
  await db.query('DELETE FROM status_history');
  await db.query('DELETE FROM applications');
  await db.query('DELETE FROM profiles');
  await db.query('DELETE FROM users');
}

async function registerUser(email = 'test@example.com', password = 'password123') {
  return request(app)
    .post('/auth/register')
    .send({ email, password });
}

async function loginUser(email = 'test@example.com', password = 'password123') {
  const res = await request(app)
    .post('/auth/login')
    .send({ email, password });
  return { token: res.body.token, user: res.body.user, res };
}

/**
 * Register a new user and immediately log them in.
 * Returns { token, user } ready for authenticated requests.
 */
async function registerAndLogin(email = 'test@example.com', password = 'password123') {
  await registerUser(email, password);
  return loginUser(email, password);
}

/** Builds the Authorization header object for supertest .set() */
function authHeader(token) {
  return { Authorization: `Bearer ${token}` };
}

module.exports = { clearDb, registerUser, loginUser, registerAndLogin, authHeader, app };
