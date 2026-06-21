/**
 * routes/demo.js
 * 
 * One-click demo login for recruiters — creates a demo account pre-loaded
 * with sample applications so they can explore the full app immediately.
 * 
 * POST /demo/login → returns JWT + seeds 8 sample applications
 */
const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const db      = require('../config/db');

const router = express.Router();

const DEMO_EMAIL    = 'demo@jobtracker.app';
const DEMO_PASSWORD = 'demo1234';

const SAMPLE_APPS = [
  { company: 'Google',    role: 'SWE Intern 2025',           status: 'interview', notes: 'Referred by alumni',    days_ago: 14 },
  { company: 'Microsoft', role: 'Product Intern',            status: 'oa_test',   notes: 'Online assessment sent', days_ago: 10 },
  { company: 'Atlassian', role: 'Backend Engineer Intern',   status: 'offer',     notes: '🎉 Got the offer!',      days_ago: 30 },
  { company: 'Amazon',    role: 'SDE Intern',                status: 'applied',   notes: 'Via campus portal',      days_ago: 3  },
  { company: 'Flipkart',  role: 'Software Dev Intern',       status: 'rejected',  notes: 'Did not clear OA',       days_ago: 20 },
  { company: 'Stripe',    role: 'Frontend Intern',           status: 'applied',   notes: 'Dream company!',         days_ago: 1  },
  { company: 'Notion',    role: 'Full Stack Intern',         status: 'interview', notes: '2nd round scheduled',    days_ago: 7  },
  { company: 'Linear',    role: 'Software Engineer Intern',  status: 'applied',   notes: '',                       days_ago: 2  },
];

router.post('/login', async (req, res) => {
  try {
    // Find or create demo user
    let { rows } = await db.query('SELECT * FROM users WHERE email = $1', [DEMO_EMAIL]);
    let user = rows[0];

    if (!user) {
      const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
      const result = await db.query(
        'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email, created_at',
        [DEMO_EMAIL, hash]
      );
      user = result.rows[0];

      // Seed profile
      await db.query(
        `INSERT INTO profiles (user_id, first_name, last_name, phone, linkedin_url, common_answers)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [user.id, 'Demo', 'User', '+91 98765 43210',
         'https://linkedin.com/in/demo',
         JSON.stringify({ why_cs: 'Passionate about building impactful products.', strength: 'Quick learner and strong problem-solver.' })]
      );

      // Seed applications
      for (const app of SAMPLE_APPS) {
        const date = new Date();
        date.setDate(date.getDate() - app.days_ago);
        const dateStr = date.toISOString().slice(0, 10);

        const appResult = await db.query(
          `INSERT INTO applications (user_id, company, role, status, applied_date, notes)
           VALUES ($1, $2, $3, $4, COALESCE($5, date('now')), $6) RETURNING id`,
          [user.id, app.company, app.role, app.status, dateStr, app.notes]
        );
        await db.query(
          'INSERT INTO status_history (application_id, status) VALUES ($1, $2)',
          [appResult.rows[0].id, app.status]
        );
      }
    }

    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, email: user.email }, demo: true });
  } catch (err) {
    console.error('Demo login error:', err);
    res.status(500).json({ error: 'Demo setup failed' });
  }
});

module.exports = router;
