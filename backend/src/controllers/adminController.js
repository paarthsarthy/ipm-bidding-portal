const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const { logAudit } = require('../utils/auditLogger');
const { runAllocation } = require('../services/allocationService');

const prisma = new PrismaClient();

// ── Dashboard ──────────────────────────────────────────────────────────────

async function getDashboard(req, res) {
  const totalStudents = await prisma.student.count();

  const areaInterestCount = await prisma.student.count({
    where: { area_interest_responses: { some: {} } },
  });
  const prebidCount = await prisma.student.count({
    where: { prebid_responses: { some: {} } },
  });
  const finalBidCount = await prisma.student.count({
    where: { final_bid_submitted_at: { not: null } },
  });

  // Students who have NOT submitted each form
  const notAreaInterest = await prisma.student.findMany({
    where: { area_interest_responses: { none: {} } },
    select: { student_id: true, name: true, roll_number: true },
  });
  const notPrebid = await prisma.student.findMany({
    where: { prebid_responses: { none: {} } },
    select: { student_id: true, name: true, roll_number: true },
  });
  const notFinalBid = await prisma.student.findMany({
    where: { final_bid_submitted_at: null },
    select: { student_id: true, name: true, roll_number: true },
  });

  // Demand heatmap
  const courses = await prisma.course.findMany({ where: { is_active: true } });
  const demandHeatmap = await Promise.all(
    courses.map(async (c) => ({
      ...c,
      demand: await prisma.prebidResponse.count({ where: { course_id: c.course_id, is_interested: true } }),
    }))
  );
  demandHeatmap.sort((a, b) => b.demand - a.demand);

  return res.json({
    total_students: totalStudents,
    response_rates: {
      area_interest: { submitted: areaInterestCount, total: totalStudents },
      pre_bid: { submitted: prebidCount, total: totalStudents },
      final_bid: { submitted: finalBidCount, total: totalStudents },
    },
    not_submitted: { area_interest: notAreaInterest, pre_bid: notPrebid, final_bid: notFinalBid },
    demand_heatmap: demandHeatmap,
  });
}

// ── Phases ────────────────────────────────────────────────────────────────

async function getPhases(req, res) {
  const phases = await prisma.biddingPhase.findMany();
  return res.json({ phases });
}

async function openPhase(req, res) {
  const { id } = req.params;

  // Only one phase open at a time
  const openPhase = await prisma.biddingPhase.findFirst({ where: { is_open: true } });
  if (openPhase && openPhase.phase_id !== id) {
    return res.status(409).json({
      error: `Phase ${openPhase.phase_name} is currently open. Close it first.`,
    });
  }

  const phase = await prisma.biddingPhase.update({
    where: { phase_id: id },
    data: { is_open: true, opened_at: new Date() },
  });

  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'TOGGLE_PHASE_OPEN',
    metadata: { phase_id: id, phase_name: phase.phase_name },
    ipAddress: req.ip,
  });

  // After closing area interest phase, apply penalties to non-respondents
  return res.json({ phase });
}

async function closePhase(req, res) {
  const { id } = req.params;
  const phase = await prisma.biddingPhase.findUnique({ where: { phase_id: id } });
  if (!phase) return res.status(404).json({ error: 'Phase not found' });

  const updated = await prisma.biddingPhase.update({
    where: { phase_id: id },
    data: { is_open: false, closed_at: new Date() },
  });

  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'TOGGLE_PHASE_CLOSE',
    metadata: { phase_id: id, phase_name: phase.phase_name },
    ipAddress: req.ip,
  });

  // Apply penalties for non-submission when phase closes
  const hp = await prisma.hyperparameter.findFirst();
  if (phase.phase_name === 'AREA_INTEREST') {
    const nonRespondents = await prisma.student.findMany({
      where: { area_interest_responses: { none: {} } },
    });
    for (const s of nonRespondents) {
      await prisma.student.update({
        where: { student_id: s.student_id },
        data: { penalty_points: { increment: hp.area_interest_penalty } },
      });
      await logAudit({
        actorType: 'ADMIN',
        actorId: req.admin.admin_id,
        action: 'AUTO_PENALTY_AREA_INTEREST',
        metadata: { student_id: s.student_id, penalty: hp.area_interest_penalty },
        ipAddress: req.ip,
      });
    }
  }
  if (phase.phase_name === 'PRE_BIDDING') {
    const nonRespondents = await prisma.student.findMany({
      where: { prebid_responses: { none: {} } },
    });
    for (const s of nonRespondents) {
      await prisma.student.update({
        where: { student_id: s.student_id },
        data: { penalty_points: { increment: hp.prebid_penalty } },
      });
      await logAudit({
        actorType: 'ADMIN',
        actorId: req.admin.admin_id,
        action: 'AUTO_PENALTY_PREBID',
        metadata: { student_id: s.student_id, penalty: hp.prebid_penalty },
        ipAddress: req.ip,
      });
    }
  }

  return res.json({ phase: updated });
}

// ── Students ──────────────────────────────────────────────────────────────

async function getStudents(req, res) {
  const { section, thesis_eligible, penalty_flag } = req.query;
  const where = {};
  if (section) where.section = section;
  if (thesis_eligible !== undefined) where.is_thesis_eligible = thesis_eligible === 'true';
  if (penalty_flag === 'true') where.penalty_points = { gt: 0 };

  const students = await prisma.student.findMany({
    where,
    select: {
      student_id: true, roll_number: true, name: true, section: true,
      is_thesis_eligible: true, base_points: true, penalty_points: true,
      final_bid_submitted_at: true,
      _count: {
        select: {
          area_interest_responses: true,
          prebid_responses: true,
        },
      },
    },
  });
  return res.json({ students });
}

async function getStudent(req, res) {
  const { id } = req.params;
  const student = await prisma.student.findUnique({
    where: { student_id: id },
    include: {
      area_interest_responses: { include: { area: true }, orderBy: { rank: 'asc' } },
      prebid_responses: { include: { course: true } },
      final_bid_responses: { include: { course: true } },
    },
  });
  if (!student) return res.status(404).json({ error: 'Student not found' });
  // Never return password_hash
  const { password_hash, ...safe } = student;
  return res.json({ student: safe });
}

async function applyPenalty(req, res) {
  const { id } = req.params;
  const { points, reason, action } = req.body; // action: 'apply' | 'remove'
  if (!points || !reason) return res.status(400).json({ error: 'points and reason required' });

  const delta = action === 'remove' ? -Math.abs(points) : Math.abs(points);
  const student = await prisma.student.update({
    where: { student_id: id },
    data: { penalty_points: { increment: delta } },
  });

  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: action === 'remove' ? 'REMOVE_PENALTY' : 'APPLY_PENALTY',
    metadata: { student_id: id, points, reason },
    ipAddress: req.ip,
  });
  return res.json({ student });
}

async function resetSubmission(req, res) {
  const { id } = req.params;
  const { form } = req.body; // 'area_interest' | 'prebid' | 'final_bid'
  if (!form) return res.status(400).json({ error: 'form field required' });

  if (form === 'area_interest') {
    await prisma.areaInterestResponse.deleteMany({ where: { student_id: id } });
  } else if (form === 'prebid') {
    await prisma.prebidResponse.deleteMany({ where: { student_id: id } });
    await prisma.student.update({
      where: { student_id: id },
      data: { thesis_prebid_response: null, cis_prebid_response: null },
    });
  } else if (form === 'final_bid') {
    await prisma.finalBidResponse.deleteMany({ where: { student_id: id } });
    await prisma.student.update({
      where: { student_id: id },
      data: { final_bid_submitted_at: null },
    });
  } else {
    return res.status(400).json({ error: 'Invalid form name' });
  }

  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'RESET_FORM_SUBMISSION',
    metadata: { student_id: id, form },
    ipAddress: req.ip,
  });
  return res.json({ message: `${form} submission reset for student ${id}` });
}

async function importStudents(req, res) {
  const { students } = req.body;
  if (!students || !Array.isArray(students)) {
    return res.status(400).json({ error: 'students array required' });
  }
  const hp = await prisma.hyperparameter.findFirst();
  const created = [];
  for (const s of students) {
    const { roll_number, name, email, section, password } = s;
    const password_hash = await bcrypt.hash(password || roll_number, 12);
    const student = await prisma.student.upsert({
      where: { roll_number },
      update: { name, email, section },
      create: { roll_number, name, email, section, password_hash, base_points: hp.base_points },
    });
    created.push(student.student_id);
  }
  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'IMPORT_STUDENTS',
    metadata: { count: created.length },
    ipAddress: req.ip,
  });
  return res.json({ message: `${created.length} students imported` });
}

// ── Courses ───────────────────────────────────────────────────────────────

async function getCourses(req, res) {
  const courses = await prisma.course.findMany({ include: { area: true } });
  return res.json({ courses });
}

async function createCourse(req, res) {
  const data = req.body;
  const course = await prisma.course.create({ data });
  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'CREATE_COURSE',
    metadata: { course_id: course.course_id, course_name: course.course_name },
    ipAddress: req.ip,
  });
  return res.status(201).json({ course });
}

async function updateCourse(req, res) {
  const { id } = req.params;
  const data = req.body;
  const course = await prisma.course.update({ where: { course_id: id }, data });
  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'UPDATE_COURSE',
    metadata: { course_id: id, changes: data },
    ipAddress: req.ip,
  });
  return res.json({ course });
}

async function deleteCourse(req, res) {
  const { id } = req.params;
  await prisma.course.update({ where: { course_id: id }, data: { is_active: false } });
  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'SOFT_DELETE_COURSE',
    metadata: { course_id: id },
    ipAddress: req.ip,
  });
  return res.json({ message: 'Course deactivated' });
}

async function getCourseDemand(req, res) {
  const { id } = req.params;
  const count = await prisma.prebidResponse.count({ where: { course_id: id, is_interested: true } });
  const students = await prisma.prebidResponse.findMany({
    where: { course_id: id, is_interested: true },
    include: { student: { select: { student_id: true, name: true, roll_number: true } } },
  });
  return res.json({ course_id: id, demand_count: count, interested_students: students.map((r) => r.student) });
}

// ── Hyperparameters ───────────────────────────────────────────────────────

async function getHyperparameters(req, res) {
  const hp = await prisma.hyperparameter.findFirst();
  return res.json({ hyperparameters: hp });
}

async function updateHyperparameters(req, res) {
  const data = req.body;
  const hp = await prisma.hyperparameter.updateMany({ data });
  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'UPDATE_HYPERPARAMETERS',
    metadata: { changes: data },
    ipAddress: req.ip,
  });
  return res.json({ message: 'Hyperparameters updated', updated: hp.count });
}

// ── Responses ─────────────────────────────────────────────────────────────

async function getAreaInterestResponses(req, res) {
  const responses = await prisma.areaInterestResponse.findMany({
    include: {
      student: { select: { roll_number: true, name: true } },
      area: true,
    },
    orderBy: [{ student: { roll_number: 'asc' } }, { rank: 'asc' }],
  });
  return res.json({ responses });
}

async function getPrebidResponses(req, res) {
  const responses = await prisma.prebidResponse.findMany({
    include: {
      student: { select: { roll_number: true, name: true } },
      course: true,
    },
  });
  return res.json({ responses });
}

async function getFinalBidResponses(req, res) {
  const responses = await prisma.finalBidResponse.findMany({
    include: {
      student: { select: { roll_number: true, name: true } },
      course: true,
    },
  });
  return res.json({ responses });
}

// ── Allocation ────────────────────────────────────────────────────────────

async function previewAllocation(req, res) {
  const finalPhase = await prisma.biddingPhase.findFirst({ where: { phase_name: 'FINAL_BIDDING' } });
  if (!finalPhase || finalPhase.is_open) {
    return res.status(403).json({ error: 'Final Bidding phase must be closed before running allocation' });
  }

  const existingConfirmed = await prisma.allocation.count({ where: { is_published: false } });
  if (existingConfirmed > 0) {
    // Confirmed allocation exists — check if published
    const published = await prisma.allocation.count({ where: { is_published: true } });
    if (published > 0) {
      return res.status(409).json({ error: 'Allocation has already been confirmed and published. Contact developer to reset.' });
    }
  }

  const result = await runAllocation({ dryRun: true });
  return res.json({ preview: result });
}

async function confirmAllocation(req, res) {
  const finalPhase = await prisma.biddingPhase.findFirst({ where: { phase_name: 'FINAL_BIDDING' } });
  if (!finalPhase || finalPhase.is_open) {
    return res.status(403).json({ error: 'Final Bidding phase must be closed before confirming allocation' });
  }

  const published = await prisma.allocation.count({ where: { is_published: true } });
  if (published > 0) {
    return res.status(409).json({ error: 'Allocation already confirmed. Contact developer to reset.' });
  }

  const result = await runAllocation({ dryRun: false });

  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'CONFIRM_ALLOCATION',
    metadata: { summary: result.summary },
    ipAddress: req.ip,
  });
  return res.json({ message: 'Allocation confirmed and written to database', result });
}

async function getAllocations(req, res) {
  const allocations = await prisma.allocation.findMany({
    include: {
      student: { select: { roll_number: true, name: true } },
      course: true,
    },
  });
  return res.json({ allocations });
}

async function getMakeupRound(req, res) {
  const makeupStudents = await prisma.allocation.findMany({
    where: { status: 'MAKEUP_ROUND' },
    include: {
      student: { select: { roll_number: true, name: true } },
      course: { select: { course_name: true, credits: true } },
    },
  });
  return res.json({ makeup_round: makeupStudents });
}

// ── Notifications ─────────────────────────────────────────────────────────

async function getNotifications(req, res) {
  const notifications = await prisma.notification.findMany({
    include: { sent_by: { select: { name: true, username: true } } },
    orderBy: { created_at: 'desc' },
  });
  return res.json({ notifications });
}

async function draftNotification(req, res) {
  const { title, body, target, student_id } = req.body;
  if (!title || !body || !target) {
    return res.status(400).json({ error: 'title, body, and target are required' });
  }
  const notification = await prisma.notification.create({
    data: {
      title,
      body,
      target,
      student_id: target === 'INDIVIDUAL' ? student_id : null,
      sent_by_admin_id: req.admin.admin_id,
      // sent_at intentionally null — not sent yet
    },
  });
  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'DRAFT_NOTIFICATION',
    metadata: { notification_id: notification.notification_id, title },
    ipAddress: req.ip,
  });
  return res.status(201).json({ notification });
}

// CRITICAL: This is the ONLY route that marks a notification as sent.
// Notifications are NEVER sent automatically anywhere else in the system.
async function sendNotification(req, res) {
  const { id } = req.params;
  const notification = await prisma.notification.findUnique({ where: { notification_id: id } });
  if (!notification) return res.status(404).json({ error: 'Notification not found' });
  if (notification.sent_at) return res.status(409).json({ error: 'Notification already sent' });

  const updated = await prisma.notification.update({
    where: { notification_id: id },
    data: {
      sent_at: new Date(), // Server-side timestamp
      sent_by_admin_id: req.admin.admin_id,
    },
  });

  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'SEND_NOTIFICATION',
    metadata: { notification_id: id, title: notification.title, target: notification.target },
    ipAddress: req.ip,
  });
  return res.json({ notification: updated });
}

// ── Audit Log ─────────────────────────────────────────────────────────────

async function getAuditLog(req, res) {
  const { actor_type, action, from, to, student_id } = req.query;
  const where = {};
  if (actor_type) where.actor_type = actor_type;
  if (action) where.action = { contains: action, mode: 'insensitive' };
  if (student_id) where.actor_id = student_id;
  if (from || to) {
    where.timestamp = {};
    if (from) where.timestamp.gte = new Date(from);
    if (to) where.timestamp.lte = new Date(to);
  }

  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { timestamp: 'desc' },
    take: 500,
  });
  return res.json({ logs });
}

// ── Export ────────────────────────────────────────────────────────────────

async function exportData(req, res) {
  const { type } = req.params;

  let csv = '';
  if (type === 'area-interest') {
    const rows = await prisma.areaInterestResponse.findMany({
      include: { student: { select: { roll_number: true, name: true } }, area: true },
      orderBy: [{ student: { roll_number: 'asc' } }, { rank: 'asc' }],
    });
    csv = 'roll_number,name,area_name,rank\n';
    csv += rows.map((r) => `${r.student.roll_number},${r.student.name},${r.area.area_name},${r.rank}`).join('\n');
  } else if (type === 'prebid') {
    const rows = await prisma.prebidResponse.findMany({
      include: { student: { select: { roll_number: true, name: true } }, course: true },
    });
    csv = 'roll_number,name,course_name,is_interested\n';
    csv += rows.map((r) => `${r.student.roll_number},${r.student.name},${r.course.course_name},${r.is_interested}`).join('\n');
  } else if (type === 'finalbid') {
    const rows = await prisma.finalBidResponse.findMany({
      include: { student: { select: { roll_number: true, name: true } }, course: true },
    });
    csv = 'roll_number,name,course_name,bid_points,is_auto_deduct\n';
    csv += rows.map((r) => `${r.student.roll_number},${r.student.name},${r.course.course_name},${r.bid_points},${r.is_auto_deduct}`).join('\n');
  } else if (type === 'allocations') {
    const rows = await prisma.allocation.findMany({
      include: { student: { select: { roll_number: true, name: true } }, course: true },
    });
    csv = 'roll_number,name,course_name,status,allocated_at\n';
    csv += rows.map((r) => `${r.student.roll_number},${r.student.name},${r.course.course_name},${r.status},${r.allocated_at.toISOString()}`).join('\n');
  } else {
    return res.status(400).json({ error: 'Invalid export type' });
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${type}.csv"`);
  return res.send(csv);
}

// ── Areas ────────────────────────────────────────────────────────────────

async function getAreas(req, res) {
  const areas = await prisma.area.findMany();
  return res.json({ areas });
}

// ── Publish Results ────────────────────────────────────────────────────────

async function publishResults(req, res) {
  await prisma.allocation.updateMany({ data: { is_published: true } });
  await logAudit({
    actorType: 'ADMIN',
    actorId: req.admin.admin_id,
    action: 'PUBLISH_RESULTS',
    metadata: {},
    ipAddress: req.ip,
  });
  return res.json({ message: 'Allocation results published to students' });
}

module.exports = {
  getDashboard, getPhases, openPhase, closePhase,
  getStudents, getStudent, applyPenalty, resetSubmission, importStudents,
  getCourses, createCourse, updateCourse, deleteCourse, getCourseDemand,
  getHyperparameters, updateHyperparameters,
  getAreaInterestResponses, getPrebidResponses, getFinalBidResponses,
  previewAllocation, confirmAllocation, getAllocations, getMakeupRound,
  getNotifications, draftNotification, sendNotification,
  getAuditLog, exportData, getAreas, publishResults,
};
