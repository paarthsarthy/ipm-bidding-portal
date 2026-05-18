const jwt = require('jsonwebtoken');

const STUDENT_SECRET = process.env.JWT_STUDENT_SECRET;
const ADMIN_SECRET = process.env.JWT_ADMIN_SECRET;
const EXPIRY = process.env.JWT_EXPIRY || '3600';

function signStudentToken(payload) {
  return jwt.sign({ ...payload, role: 'STUDENT' }, STUDENT_SECRET, {
    expiresIn: parseInt(EXPIRY, 10),
  });
}

function signAdminToken(payload) {
  return jwt.sign({ ...payload, role: 'ADMIN' }, ADMIN_SECRET, {
    expiresIn: parseInt(EXPIRY, 10),
  });
}

function verifyStudentToken(token) {
  try {
    const decoded = jwt.verify(token, STUDENT_SECRET);
    if (decoded.role !== 'STUDENT') return null;
    return decoded;
  } catch {
    return null;
  }
}

function verifyAdminToken(token) {
  try {
    const decoded = jwt.verify(token, ADMIN_SECRET);
    if (decoded.role !== 'ADMIN') return null;
    return decoded;
  } catch {
    return null;
  }
}

module.exports = { signStudentToken, signAdminToken, verifyStudentToken, verifyAdminToken };
