/**
 * src/routes/profile.js
 *
 * Protected routes — JWT required on all.
 * GET /profile  — fetch the current user's profile
 * PUT /profile  — update profile (partial update, common_answers are merged)
 */

const express = require('express');
const { body, validationResult } = require('express-validator');
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const pool = db;
const router = express.Router();

router.use(authenticateToken);

// ------------------------------------------------------------------
// GET /profile
// ------------------------------------------------------------------
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, first_name, last_name, phone, linkedin_url, resume_url,
              common_answers, updated_at
       FROM profiles
       WHERE user_id = $1`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    res.json({ profile: rows[0] });
  } catch (err) {
    console.error('GET /profile error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ------------------------------------------------------------------
// PUT /profile
// Partial update — only fields sent in the request body are changed.
// Uses an explicit SELECT → UPDATE/INSERT pattern so it works
// identically on SQLite and PostgreSQL without relying on
// ON CONFLICT ... excluded pseudo-table syntax.
// common_answers are deep-merged in JS (new keys added, old keys kept).
// ------------------------------------------------------------------
router.put(
  '/',
  [
    body('linkedin_url').optional().isURL().withMessage('linkedin_url must be a valid URL'),
    body('resume_url').optional().isURL().withMessage('resume_url must be a valid URL'),
    body('phone').optional().isMobilePhone().withMessage('phone must be a valid phone number'),
    body('common_answers').optional().isObject().withMessage('common_answers must be a JSON object'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { first_name, last_name, phone, linkedin_url, resume_url, common_answers } = req.body;

    try {
      // Fetch the existing profile row to merge values
      const existing = await pool.query(
        'SELECT * FROM profiles WHERE user_id = $1',
        [req.user.id]
      );
      const existingRow     = existing.rows[0];
      const existingAnswers = existingRow?.common_answers || {};

      // Merge common_answers — new keys added, old keys kept, updated keys overwritten
      const mergedAnswers = { ...existingAnswers, ...(common_answers || {}) };

      // COALESCE in JS: only replace a field when a new value was explicitly sent
      const newFirstName   = (first_name   !== undefined && first_name   !== '') ? first_name   : (existingRow?.first_name   ?? null);
      const newLastName    = (last_name    !== undefined && last_name    !== '') ? last_name    : (existingRow?.last_name    ?? null);
      const newPhone       = (phone        !== undefined && phone        !== '') ? phone        : (existingRow?.phone        ?? null);
      const newLinkedinUrl = (linkedin_url !== undefined && linkedin_url !== '') ? linkedin_url : (existingRow?.linkedin_url ?? null);
      const newResumeUrl   = (resume_url   !== undefined && resume_url   !== '') ? resume_url   : (existingRow?.resume_url   ?? null);

      let profileRow;

      if (!existingRow) {
        // No profile row yet (edge case — register normally creates one)
        const { rows } = await pool.query(
          `INSERT INTO profiles (user_id, first_name, last_name, phone, linkedin_url, resume_url, common_answers, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, datetime('now'))
           RETURNING id, first_name, last_name, phone, linkedin_url, resume_url, common_answers, updated_at`,
          [req.user.id, newFirstName, newLastName, newPhone, newLinkedinUrl, newResumeUrl, JSON.stringify(mergedAnswers)]
        );
        profileRow = rows[0];
      } else {
        // Update the existing profile row
        const { rows } = await pool.query(
          `UPDATE profiles SET
             first_name     = $1,
             last_name      = $2,
             phone          = $3,
             linkedin_url   = $4,
             resume_url     = $5,
             common_answers = $6,
             updated_at     = datetime('now')
           WHERE user_id = $7
           RETURNING id, first_name, last_name, phone, linkedin_url, resume_url, common_answers, updated_at`,
          [newFirstName, newLastName, newPhone, newLinkedinUrl, newResumeUrl, JSON.stringify(mergedAnswers), req.user.id]
        );
        profileRow = rows[0];
      }

      res.json({ message: 'Profile updated', profile: profileRow });
    } catch (err) {
      console.error('PUT /profile error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

module.exports = router;
