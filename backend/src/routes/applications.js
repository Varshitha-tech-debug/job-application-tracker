/**
 * src/routes/applications.js
 *
 * Protected CRUD routes for job applications.
 *
 * GET    /applications          — list all for current user
 * POST   /applications          — create new application
 * GET    /applications/:id      — get one + status history
 * PUT    /applications/:id      — update (status change triggers history insert)
 * DELETE /applications/:id      — delete
 *
 * Scoping by user_id on EVERY query is critical — it ensures users
 * can only access their own data even if they guess another user's application ID.
 */

const express = require('express');
const { body, param, validationResult } = require('express-validator');
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const pool = db;

// All application routes require authentication
router.use(authenticateToken);

const VALID_STATUSES = ['applied', 'oa_test', 'interview', 'offer', 'rejected'];

// ------------------------------------------------------------------
// GET /applications
// Returns all applications for the logged-in user, newest first.
// ------------------------------------------------------------------
router.get('/', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, company, role, job_url, status, applied_date, last_updated, notes
       FROM applications
       WHERE user_id = $1
       ORDER BY last_updated DESC`,
      [req.user.id]
    );

    res.json({ applications: rows });
  } catch (err) {
    console.error('GET /applications error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ------------------------------------------------------------------
// POST /applications
// Create a new application + insert its first status_history entry.
// The first history entry is inserted here so the timeline starts
// from day 1 — not from the first status change.
// ------------------------------------------------------------------
router.post(
  '/',
  [
    body('company').notEmpty().trim().withMessage('Company name is required'),
    body('role').notEmpty().trim().withMessage('Role is required'),
    body('job_url').optional().isURL().withMessage('job_url must be a valid URL'),
    body('status')
      .optional()
      .isIn(VALID_STATUSES)
      .withMessage(`status must be one of: ${VALID_STATUSES.join(', ')}`),
    body('applied_date').optional().isISO8601().withMessage('applied_date must be YYYY-MM-DD'),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { company, role, job_url, status = 'applied', applied_date, notes } = req.body;

    // Use a transaction: application row + first history entry must both succeed
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Insert the application
      const { rows } = await client.query(
        `INSERT INTO applications (user_id, company, role, job_url, status, applied_date, notes)
         VALUES ($1, $2, $3, $4, $5, COALESCE($6, date('now')), $7)
         RETURNING *`,
        [req.user.id, company, role, job_url || null, status, applied_date || null, notes || null]
      );
      const application = rows[0];

      // 2. Insert the initial status history entry
      await client.query(
        `INSERT INTO status_history (application_id, status) VALUES ($1, $2)`,
        [application.id, status]
      );

      await client.query('COMMIT');
      res.status(201).json({ message: 'Application created', application });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('POST /applications error:', err);
      res.status(500).json({ error: 'Server error' });
    } finally {
      client.release(); // always return the client to the pool
    }
  }
);

// ------------------------------------------------------------------
// GET /applications/:id
// Returns a single application plus its full status history.
// The WHERE clause always includes user_id — prevents IDOR attacks
// (Insecure Direct Object Reference: user A accessing user B's data by ID).
// ------------------------------------------------------------------
router.get(
  '/:id',
  [param('id').isInt({ min: 1 }).withMessage('Invalid application ID')],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      // Fetch application (scoped to user)
      const appResult = await pool.query(
        `SELECT id, company, role, job_url, status, applied_date, last_updated, notes
         FROM applications
         WHERE id = $1 AND user_id = $2`,
        [req.params.id, req.user.id]
      );

      if (appResult.rows.length === 0) {
        return res.status(404).json({ error: 'Application not found' });
      }

      // Fetch status timeline
      const historyResult = await pool.query(
        `SELECT status, changed_at
         FROM status_history
         WHERE application_id = $1
         ORDER BY changed_at ASC`,
        [req.params.id]
      );

      res.json({
        application: appResult.rows[0],
        history: historyResult.rows,
      });
    } catch (err) {
      console.error('GET /applications/:id error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// ------------------------------------------------------------------
// PUT /applications/:id
// Update application. If status changes, auto-insert history entry.
// Uses a transaction so both updates succeed or both fail.
// ------------------------------------------------------------------
router.put(
  '/:id',
  [
    param('id').isInt({ min: 1 }),
    body('company').optional().notEmpty().trim(),
    body('role').optional().notEmpty().trim(),
    body('job_url').optional().isURL(),
    body('status').optional().isIn(VALID_STATUSES),
    body('notes').optional(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { company, role, job_url, status, notes } = req.body;
    const applicationId = req.params.id;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 1. Fetch current application (verify ownership + get current status)
      const current = await client.query(
        'SELECT * FROM applications WHERE id = $1 AND user_id = $2',
        [applicationId, req.user.id]
      );

      if (current.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Application not found' });
      }

      const currentApp = current.rows[0];

      // 2. Update the application row using COALESCE to keep existing values
      //    for any fields not included in the request body
      const { rows } = await client.query(
        `UPDATE applications SET
           company      = COALESCE($1, company),
           role         = COALESCE($2, role),
           job_url      = COALESCE($3, job_url),
           status       = COALESCE($4, status),
           notes        = COALESCE($5, notes),
           last_updated = datetime('now')
         WHERE id = $6 AND user_id = $7
         RETURNING *`,
        [
          company || null,
          role || null,
          job_url || null,
          status || null,
          notes !== undefined ? notes : null,
          applicationId,
          req.user.id,
        ]
      );

      // 3. If status changed, record it in history
      if (status && status !== currentApp.status) {
        await client.query(
          'INSERT INTO status_history (application_id, status) VALUES ($1, $2)',
          [applicationId, status]
        );
      }

      await client.query('COMMIT');
      res.json({ message: 'Application updated', application: rows[0] });
    } catch (err) {
      await client.query('ROLLBACK');
      console.error('PUT /applications/:id error:', err);
      res.status(500).json({ error: 'Server error' });
    } finally {
      client.release();
    }
  }
);

// ------------------------------------------------------------------
// DELETE /applications/:id
// ON DELETE CASCADE in the schema handles status_history cleanup.
// ------------------------------------------------------------------
router.delete(
  '/:id',
  [param('id').isInt({ min: 1 })],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const { rowCount } = await pool.query(
        'DELETE FROM applications WHERE id = $1 AND user_id = $2',
        [req.params.id, req.user.id]
      );

      if (rowCount === 0) {
        return res.status(404).json({ error: 'Application not found' });
      }

      res.json({ message: 'Application deleted' });
    } catch (err) {
      console.error('DELETE /applications/:id error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

module.exports = router;
