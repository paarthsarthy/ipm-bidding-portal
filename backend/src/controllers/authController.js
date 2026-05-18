const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { signStudentToken, signAdminToken } = require('../utils/jwt');
const { logAudit } = require('../utils/auditLogger');

const prisma = new PrismaClient();

async function studentLogin(req, res) {
  const { roll_number, password } = req.body;
  if (!roll_number || !password) {
    return res.status(400).json({ error: 'roll_number and password are required' });
  }
  const student = await prisma.student.findUnique({ where: { roll_number } });
  if (!student) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const valid = await bcrypt.compare(password, student.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = signStudentToken({
    student_id: student.student_id,
    roll_number: student.roll_number,
    name: student.name,
  });
  await logAudit({
    actorType: 'STUDENT',
    actorId: student.student_id,
    action: 'STUDENT_LOGIN',
    metadata: { roll_number },
    ipAddress: req.ip,
  });
  return res.json({ token, student: { student_id: student.student_id, name: student.name, roll_number: student.roll_number, section: student.section } });
}

async function adminLogin(req, res) {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'username and password are required' });
  }
  const admin = await prisma.admin.findUnique({ where: { username } });
  if (!admin) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const valid = await bcrypt.compare(password, admin.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = signAdminToken({
    admin_id: admin.admin_id,
    username: admin.username,
    name: admin.name,
  });
  await logAudit({
    actorType: 'ADMIN',
    actorId: admin.admin_id,
    action: 'ADMIN_LOGIN',
    metadata: { username },
    ipAddress: req.ip,
  });
  return res.json({ token, admin: { admin_id: admin.admin_id, name: admin.name, username: admin.username } });
}

async function getMe(req, res) {
  // req.student or req.admin is populated by the respective middleware
  if (req.student) {
    return res.json({ role: 'STUDENT', ...req.student });
  }
  if (req.admin) {
    return res.json({ role: 'ADMIN', ...req.admin });
  }
  return res.status(401).json({ error: 'Not authenticated' });
}

module.exports = { studentLogin, adminLogin, getMe };
