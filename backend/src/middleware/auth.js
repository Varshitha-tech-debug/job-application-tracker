/**
 * src/middleware/auth.js
 *
 * Express middleware that validates a JWT from the Authorization header.
 * Usage: router.get('/protected', authenticateToken, (req, res) => { ... })
 *
 * On success: attaches decoded payload to req.user and calls next()
 * On failure: returns 401 immediately — the route handler never runs
 */

const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
  // Authorization header format: "Bearer <token>"
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // grab the part after "Bearer "

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) {
      // err.name === 'TokenExpiredError' or 'JsonWebTokenError'
      // We intentionally return the same 401 for both — don't reveal WHY it failed
      // (security: an attacker shouldn't know if a token is expired vs forged)
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    // decoded = { id: 3, email: 'varsha@example.com', iat: ..., exp: ... }
    req.user = decoded; // downstream handlers use req.user.id to scope DB queries
    next();
  });
}

module.exports = { authenticateToken };
