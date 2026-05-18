const express = require('express');
const router = express.Router();
const { studentLogin, adminLogin, getMe } = require('../controllers/authController');
const { loginLimiter } = require('../middleware/rateLimit');
const authStudent = require('../middleware/authStudent');
const authAdmin = require('../middleware/authAdmin');

router.post('/student/login', loginLimiter, studentLogin);
router.post('/admin/login', loginLimiter, adminLogin);

// /auth/me — works for both student and admin tokens
router.get('/me', (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ error: 'Not authenticated' });
  // Try student first, then admin
  const { verifyStudentToken, verifyAdminToken } = require('../utils/jwt');
  const token = authHeader.slice(7);
  const studentPayload = verifyStudentToken(token);
  if (studentPayload) {
    req.student = studentPayload;
    return getMe(req, res, next);
  }
  const adminPayload = verifyAdminToken(token);
  if (adminPayload) {
    req.admin = adminPayload;
    return getMe(req, res, next);
  }
  return res.status(401).json({ error: 'Invalid token' });
});

module.exports = router;
