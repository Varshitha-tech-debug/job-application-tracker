/**
 * src/routes/auth.js
 *
 * Public routes — no JWT required.
 * POST /auth/register  — create account, return token
 * POST /auth/login     — verify credentials, return token
 */

const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const pool = require('../config/db');

const router = express.Router();

// ------------------------------------------------------------------
// Helper: sign a JWT for a user row
// Centralised so register and login both issue tokens the same way.
// ------------------------------------------------------------------
function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email }, // payload — keep it small
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

// ------------------------------------------------------------------
// POST /auth/register
// ------------------------------------------------------------------
router.post(
  '/register',
  // Validation rules run before the handler
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  ],
  async (req, res) => {
    // Check validation results
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
      // 1. Check if email is already registered
      const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        return res.status(409).json({ error: 'Email already registered' });
      }

      // 2. Hash the password
      //    saltRounds=12 is the industry sweet spot: ~250ms on modern hardware.
      //    Too low (< 10) = brute-forceable. Too high (> 14) = login feels slow.
      const password_hash = await bcrypt.hash(password, 12);

      // 3. Insert user
      const { rows } = await pool.query(
        'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, created_at',
        [email, password_hash]
      );
      const user = rows[0];

      // 4. Create an empty profile row for the new user (so GET /profile always works)
      await pool.query('INSERT INTO profiles (user_id) VALUES ($1)', [user.id]);

      // 5. Issue JWT
      const token = signToken(user);

      res.status(201).json({
        message: 'Account created',
        token,
        user: { id: user.id, email: user.email, created_at: user.created_at },
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// ------------------------------------------------------------------
// POST /auth/login
// ------------------------------------------------------------------
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty().withMessage('Password required'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
      // 1. Look up user by email
      const { rows } = await pool.query(
        'SELECT id, email, password_hash FROM users WHERE email = $1',
        [email]
      );

      // Security: same error for "email not found" and "wrong password"
      // This prevents user enumeration (attacker can't tell which one failed)
      if (rows.length === 0) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const user = rows[0];

      // 2. Compare provided password with stored hash
      const match = await bcrypt.compare(password, user.password_hash);
      if (!match) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      // 3. Issue JWT
      const token = signToken(user);

      res.json({
        message: 'Login successful',
        token,
        user: { id: user.id, email: user.email },
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

module.exports = router;
