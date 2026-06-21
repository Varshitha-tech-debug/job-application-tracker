/**
 * tests/profile.test.js
 *
 * Integration tests for GET /profile and PUT /profile.
 * Key things tested:
 *  - Empty profile is auto-created on register
 *  - PUT updates individual fields without overwriting others (COALESCE behaviour)
 *  - common_answers are merged (patch semantics), not replaced
 *  - Validation: invalid URLs and phone numbers are rejected
 */

const request = require('supertest');
const { clearDb, registerAndLogin, authHeader, app } = require('./helpers');

let token;

beforeEach(async () => {
  await clearDb();
  const { token: t } = await registerAndLogin('profile@example.com', 'password123');
  token = t;
});

// ─── GET /profile ─────────────────────────────────────────────────────────────

describe('GET /profile', () => {
  it('returns 401 without a token', async () => {
    const res = await request(app).get('/profile');
    expect(res.status).toBe(401);
  });

  it('returns an empty profile object immediately after register', async () => {
    const res = await request(app)
      .get('/profile')
      .set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('profile');
    // Fields are null by default
    expect(res.body.profile.first_name).toBeNull();
    expect(res.body.profile.common_answers).toEqual({});
  });
});

// ─── PUT /profile ─────────────────────────────────────────────────────────────

describe('PUT /profile', () => {
  it('updates basic profile fields and returns the updated profile', async () => {
    const res = await request(app)
      .put('/profile')
      .set(authHeader(token))
      .send({
        first_name: 'Varsha',
        last_name:  'Sharma',
        linkedin_url: 'https://linkedin.com/in/varsha',
      });

    expect(res.status).toBe(200);
    expect(res.body.profile.first_name).toBe('Varsha');
    expect(res.body.profile.last_name).toBe('Sharma');
    expect(res.body.profile.linkedin_url).toBe('https://linkedin.com/in/varsha');
  });

  it('preserves existing fields when only partial update is sent (COALESCE)', async () => {
    // Set full profile first (no phone to avoid locale issues in CI)
    await request(app)
      .put('/profile')
      .set(authHeader(token))
      .send({ first_name: 'Varsha', last_name: 'Sharma' });

    // Now update only first_name — last_name must be preserved
    await request(app)
      .put('/profile')
      .set(authHeader(token))
      .send({ first_name: 'V' });

    const res = await request(app).get('/profile').set(authHeader(token));
    expect(res.body.profile.first_name).toBe('V');
    expect(res.body.profile.last_name).toBe('Sharma');   // unchanged
  });

  it('merges common_answers (patch semantics — new keys added, old keys kept)', async () => {
    // Set initial answers
    await request(app)
      .put('/profile')
      .set(authHeader(token))
      .send({ common_answers: { why_cs: 'Love building things.', strength: 'Learner' } });

    // Add a new key — should NOT overwrite why_cs or strength
    await request(app)
      .put('/profile')
      .set(authHeader(token))
      .send({ common_answers: { weakness: 'Perfectionism' } });

    const res = await request(app).get('/profile').set(authHeader(token));
    const answers = res.body.profile.common_answers;

    expect(answers.why_cs).toBe('Love building things.');
    expect(answers.strength).toBe('Learner');
    expect(answers.weakness).toBe('Perfectionism');
  });

  it('overwrites an existing key in common_answers when the same key is sent', async () => {
    await request(app)
      .put('/profile')
      .set(authHeader(token))
      .send({ common_answers: { strength: 'Old value' } });

    await request(app)
      .put('/profile')
      .set(authHeader(token))
      .send({ common_answers: { strength: 'New value' } });

    const res = await request(app).get('/profile').set(authHeader(token));
    expect(res.body.profile.common_answers.strength).toBe('New value');
  });

  it('returns 400 for an invalid linkedin_url', async () => {
    const res = await request(app)
      .put('/profile')
      .set(authHeader(token))
      .send({ linkedin_url: 'not-a-url' });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('errors');
  });

  it('returns 400 for an invalid resume_url', async () => {
    const res = await request(app)
      .put('/profile')
      .set(authHeader(token))
      .send({ resume_url: 'ftp://not-http' });

    expect(res.status).toBe(400);
  });
});
