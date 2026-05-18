const { verifyStudentToken } = require('../utils/jwt');

module.exports = function authStudent(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }
  const token = authHeader.slice(7);
  const payload = verifyStudentToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired student token' });
  }
  req.student = payload;
  next();
};
