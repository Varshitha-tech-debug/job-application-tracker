/**
 * tests/auth.test.js
 *
 * Integration tests for POST /auth/register and POST /auth/login.
 * Uses an in-memory SQLite DB (set in tests/env.setup.js).
 */

const request = require('supertest');
const { clearDb, app } = require('./helpers');

beforeEach(clearDb);

// ─── POST /auth/register ─────────────────────────────────────────────────────

describe('POST /auth/register', () => {
  it('creates a new user and returns 201 + JWT token', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'varsha@example.com', password: 'securepass123' });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body).toHaveProperty('user');
    expect(res.body.user.email).toBe('varsha@example.com');
    // token should be a 3-part JWT string
    expect(res.body.token.split('.').length).toBe(3);
  });

  it('returns 409 when email is already registered', async () => {
    const payload = { email: 'dup@example.com', password: 'password123' };
    await request(app).post('/auth/register').send(payload);
    const res = await request(app).post('/auth/register').send(payload);

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already registered/i);
  });

  it('returns 400 for an invalid email format', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'not-an-email', password: 'password123' });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('errors');
  });

  it('returns 400 when password is shorter than 8 characters', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send({ email: 'short@example.com', password: 'abc' });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('errors');
  });

  it('auto-creates an empty profile row on register', async () => {
    // GET /profile right after register using the returned token
    const reg = await request(app)
      .post('/auth/register')
      .send({ email: 'profile-check@example.com', password: 'password123' });

    const profileRes = await request(app)
      .get('/profile')
      .set('Authorization', `Bearer ${reg.body.token}`);

    expect(profileRes.status).toBe(200);
    expect(profileRes.body).toHaveProperty('profile');
  });
});

// ─── POST /auth/login ─────────────────────────────────────────────────────────

describe('POST /auth/login', () => {
  beforeEach(async () => {
    // Seed a user to log in as
    await request(app)
      .post('/auth/register')
      .send({ email: 'login@example.com', password: 'mypassword99' });
  });

  it('returns 200 + JWT token for valid credentials', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'login@example.com', password: 'mypassword99' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.email).toBe('login@example.com');
  });

  it('returns 401 for wrong password', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'login@example.com', password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid credentials/i);
  });

  it('returns 401 for unknown email (same error as wrong password — no user enumeration)', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'nobody@example.com', password: 'doesntmatter' });

    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid credentials/i);
  });

  it('returns 400 when email field is missing', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ password: 'password123' });

    expect(res.status).toBe(400);
  });
});

// ─── Auth middleware ──────────────────────────────────────────────────────────

describe('JWT middleware', () => {
  it('rejects requests to protected routes with no token (401)', async () => {
    const res = await request(app).get('/applications');
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/token/i);
  });

  it('rejects requests with a malformed token (401)', async () => {
    const res = await request(app)
      .get('/applications')
      .set('Authorization', 'Bearer this.is.not.a.valid.token');
    expect(res.status).toBe(401);
  });
});
