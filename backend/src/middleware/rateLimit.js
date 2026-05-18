const rateLimit = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many failed login attempts. Please try again in 15 minutes.',
    retryAfter: 15 * 60,
  },
  keyGenerator: (req) => {
    // Key by IP + username/roll_number to prevent cross-account hammering
    const identifier = req.body?.roll_number || req.body?.username || 'unknown';
    return `${req.ip}:${identifier}`;
  },
});

module.exports = { loginLimiter };
