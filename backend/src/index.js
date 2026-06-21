/**
 * src/index.js
 *
 * Express application entry point.
 * Wires together: middleware → routes → error handler → server start.
 */

require('dotenv').config(); // load .env before anything else accesses process.env

const express = require('express');
const cors = require('cors');

// Import route modules (db.js auto-initializes when first imported by routes)
const authRoutes        = require('./routes/auth');
const profileRoutes     = require('./routes/profile');
const applicationRoutes = require('./routes/applications');
const demoRoutes        = require('./routes/demo');

const app = express();

// ------------------------------------------------------------------
// CORS Configuration
// Origins are read from env so you don't hardcode localhost in prod.
// chrome-extension://<ID> is how extensions appear as the Origin header.
// ------------------------------------------------------------------
const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173')
  .split(',')
  .map(o => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no Origin header (curl, Postman, mobile apps)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true, // allow cookies if needed in the future
  })
);

// ------------------------------------------------------------------
// Body Parsing
// express.json() parses incoming requests with Content-Type: application/json
// Limit set to 1mb to prevent oversized payload attacks
// ------------------------------------------------------------------
app.use(express.json({ limit: '1mb' }));

// ------------------------------------------------------------------
// Routes
// ------------------------------------------------------------------
app.use('/auth', authRoutes);
app.use('/profile', profileRoutes);
app.use('/applications', applicationRoutes);
app.use('/demo', demoRoutes);

// Health check endpoint — useful for uptime monitors and deployment checks
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ------------------------------------------------------------------
// 404 Handler — catches requests to undefined routes
// ------------------------------------------------------------------
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// ------------------------------------------------------------------
// Global Error Handler
// Express treats middleware with 4 params as error handlers.
// Any route that calls next(err) lands here.
// ------------------------------------------------------------------
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ------------------------------------------------------------------
// Start Server
// require.main === module means "was this file run directly?" (node src/index.js)
// When Jest requires this file, we skip listen() so no port is bound.
// ------------------------------------------------------------------
const PORT = process.env.PORT || 5000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`   Health: http://localhost:${PORT}/health`);
  });
}

module.exports = app; // export for Supertest
