const { PrismaClient } = require('@prisma/client');
const { logAudit } = require('../utils/auditLogger');

const prisma = new PrismaClient();

// Helper: fetch hyperparameters (always from DB)
async function getHP() {
  return prisma.hyperparameter.findFirst();
}

// Helper: compute points_remaining for a student given their final bids
async function computePointsRemaining(student, finalBids) {
  const hp = await getHP();
  let spent = 0;
  for (const fb of finalBids) {
    spent += fb.bid_points;
  }
  if (student.thesis_prebid_response) spent += hp.thesis_point_deduction;
  if (student.cis_prebid_response) spent += hp.cis_point_deduction;
  const effective_base = student.base_points - student.penalty_points;
  return effective_base - spent;
}

// GET /student/dashboard
async function getDashboard(req, res) {
  const { student_id } = req.student;
  const student = await prisma.student.findUnique({ where: { student_id } });
  if (!student) return res.status(404).json({ error: 'Student not found' });

  const hp = await getHP();
  const phases = await prisma.biddingPhase.findMany();
  const phaseMap = {};
  for (const p of phases) phaseMap[p.phase_name] = p;

  const areaInterestDone = await prisma.areaInterestResponse.count({ where: { student_id } });
  const prebidDone = await prisma.prebidResponse.count({ where: { student_id } });
  const finalBidDone = await prisma.finalBidResponse.count({ where: { student_id } });

  const finalBids = await prisma.finalBidResponse.findMany({
    where: { student_id },
    include: { course: true },
  });

  let creditsSelected = 0;
  let workshopCreditsUsed = 0;
  let pointsSpent = 0;
  for (const fb of finalBids) {
    creditsSelected += fb.course.credits;
    if (fb.course.course_type === 'WORKSHOP') workshopCreditsUsed += fb.course.credits;
    pointsSpent += fb.bid_points;
  }
  if (student.thesis_prebid_response) {
    creditsSelected += hp.thesis_credit_deduction;
    workshopCreditsUsed += hp.thesis_credit_deduction;
    pointsSpent += hp.thesis_point_deduction;
  }
  if (student.cis_prebid_response) {
    creditsSelected += hp.cis_credit_deduction;
    pointsSpent += hp.cis_point_deduction;
  }
  const pointsRemaining = student.base_points - student.penalty_points - pointsSpent;

  // Allocation results — only if published
  const allocations = await prisma.allocation.findMany({
    where: { student_id, is_published: true },
    include: { course: true },
  });

  return res.json({
    student: {
      name: student.name,
      roll_number: student.roll_number,
      section: student.section,
      is_thesis_eligible: student.is_thesis_eligible,
      base_points: student.base_points,
      penalty_points: student.penalty_points,
      points_remaining: pointsRemaining,
      credits_selected: creditsSelected,
      workshop_credits_used: workshopCreditsUsed,
    },
    phases: {
      AREA_INTEREST: { ...phaseMap['AREA_INTEREST'], submitted: areaInterestDone > 0 },
      PRE_BIDDING: { ...phaseMap['PRE_BIDDING'], submitted: prebidDone > 0 },
      FINAL_BIDDING: { ...phaseMap['FINAL_BIDDING'], submitted: finalBidDone > 0 },
    },
    allocations,
    hyperparameters: hp,
  });
}

// GET /student/area-interest
async function getAreaInterest(req, res) {
  const { student_id } = req.student;
  const responses = await prisma.areaInterestResponse.findMany({
    where: { student_id },
    include: { area: true },
    orderBy: { rank: 'asc' },
  });
  const areas = await prisma.area.findMany();
  return res.json({ responses, areas });
}

// POST /student/area-interest
async function submitAreaInterest(req, res) {
  const { student_id } = req.student;
  const { rankings } = req.body; // [{ area_id, rank }]

  const phase = await prisma.biddingPhase.findFirst({ where: { phase_name: 'AREA_INTEREST' } });
  if (!phase || !phase.is_open) {
    return res.status(403).json({ error: 'Area Interest phase is not open' });
  }

  const areas = await prisma.area.findMany();
  if (!rankings || rankings.length !== areas.length) {
    return res.status(400).json({ error: `Must rank all ${areas.length} areas` });
  }
  const ranks = rankings.map((r) => r.rank);
  const uniqueRanks = new Set(ranks);
  if (uniqueRanks.size !== areas.length) {
    return res.status(400).json({ error: 'Duplicate ranks not allowed' });
  }

  // Upsert all rankings in a transaction
  await prisma.$transaction(
    rankings.map(({ area_id, rank }) =>
      prisma.areaInterestResponse.upsert({
        where: { student_id_area_id: { student_id, area_id } },
        update: { rank, submitted_at: new Date() },
        create: { student_id, area_id, rank, submitted_at: new Date() },
      })
    )
  );

  await logAudit({
    actorType: 'STUDENT',
    actorId: student_id,
    action: 'SUBMIT_AREA_INTEREST',
    metadata: { rankings },
    ipAddress: req.ip,
  });
  return res.json({ message: 'Area interest rankings saved' });
}

// GET /student/prebid
async function getPrebid(req, res) {
  const { student_id } = req.student;
  const student = await prisma.student.findUnique({ where: { student_id } });
  const courses = await prisma.course.findMany({ where: { is_active: true }, include: { area: true } });
  const existingResponses = await prisma.prebidResponse.findMany({ where: { student_id } });
  const responseMap = {};
  for (const r of existingResponses) responseMap[r.course_id] = r;

  return res.json({
    courses: courses.map((c) => ({ ...c, my_response: responseMap[c.course_id] || null })),
    thesis_eligible: student.is_thesis_eligible,
    thesis_prebid_response: student.thesis_prebid_response,
    cis_prebid_response: student.cis_prebid_response,
  });
}

// POST /student/prebid
async function submitPrebid(req, res) {
  const { student_id } = req.student;
  const { responses, thesis_response, cis_response } = req.body;
  // responses: [{ course_id, is_interested }]

  const phase = await prisma.biddingPhase.findFirst({ where: { phase_name: 'PRE_BIDDING' } });
  if (!phase || !phase.is_open) {
    return res.status(403).json({ error: 'Pre-Bidding phase is not open' });
  }

  const hp = await getHP();
  const student = await prisma.student.findUnique({ where: { student_id } });

  // Compute total credits if submitting
  let totalCredits = 0;
  let workshopCredits = 0;

  if (thesis_response === true && student.is_thesis_eligible) {
    totalCredits += hp.thesis_credit_deduction;
    workshopCredits += hp.thesis_credit_deduction;
  }
  if (cis_response === true && thesis_response !== true) {
    totalCredits += hp.cis_credit_deduction;
  }

  const courseIds = (responses || []).filter((r) => r.is_interested).map((r) => r.course_id);
  const interestedCourses = await prisma.course.findMany({
    where: { course_id: { in: courseIds }, is_active: true },
  });
  for (const c of interestedCourses) {
    totalCredits += c.credits;
    if (c.course_type === 'WORKSHOP') workshopCredits += c.credits;
  }

  if (totalCredits < hp.min_credits || totalCredits > hp.max_credits) {
    return res.status(400).json({
      error: `Total credits must be between ${hp.min_credits} and ${hp.max_credits}. Got ${totalCredits}.`,
    });
  }
  if (workshopCredits > hp.workshop_credit_cap) {
    return res.status(400).json({
      error: `Workshop credits cannot exceed ${hp.workshop_credit_cap}. Got ${workshopCredits}.`,
    });
  }

  await prisma.$transaction(async (tx) => {
    // Upsert per-course responses
    for (const { course_id, is_interested } of responses || []) {
      await tx.prebidResponse.upsert({
        where: { student_id_course_id: { student_id, course_id } },
        update: { is_interested, submitted_at: new Date() },
        create: { student_id, course_id, is_interested, submitted_at: new Date() },
      });
    }
    // Lock thesis/CIS responses on student record
    await tx.student.update({
      where: { student_id },
      data: {
        thesis_prebid_response: student.is_thesis_eligible ? (thesis_response ?? null) : false,
        cis_prebid_response: thesis_response === true ? false : (cis_response ?? null),
      },
    });
  });

  await logAudit({
    actorType: 'STUDENT',
    actorId: student_id,
    action: 'SUBMIT_PREBID',
    metadata: { responses, thesis_response, cis_response },
    ipAddress: req.ip,
  });
  return res.json({ message: 'Pre-bid responses saved' });
}

// GET /student/demand-dashboard
async function getDemandDashboard(req, res) {
  const preBidPhase = await prisma.biddingPhase.findFirst({ where: { phase_name: 'PRE_BIDDING' } });
  if (!preBidPhase || preBidPhase.is_open) {
    return res.status(403).json({ error: 'Demand dashboard is only visible after pre-bid phase closes' });
  }

  const courses = await prisma.course.findMany({
    where: { is_active: true },
    include: { area: true },
  });

  const demandData = await Promise.all(
    courses.map(async (course) => {
      const count = await prisma.prebidResponse.count({
        where: { course_id: course.course_id, is_interested: true },
      });
      return { ...course, interested_count: count };
    })
  );

  demandData.sort((a, b) => b.interested_count - a.interested_count);
  return res.json({ demand: demandData });
}

// GET /student/final-bid
async function getFinalBid(req, res) {
  const { student_id } = req.student;
  const student = await prisma.student.findUnique({ where: { student_id } });
  const hp = await getHP();
  const courses = await prisma.course.findMany({
    where: { is_active: true },
    include: { area: true },
  });
  const existingBids = await prisma.finalBidResponse.findMany({ where: { student_id } });
  const bidMap = {};
  for (const b of existingBids) bidMap[b.course_id] = b;

  const effectivePoints = student.base_points - student.penalty_points;

  return res.json({
    courses: courses.map((c) => ({ ...c, my_bid: bidMap[c.course_id] || null })),
    student: {
      effective_points: effectivePoints,
      thesis_prebid_response: student.thesis_prebid_response,
      cis_prebid_response: student.cis_prebid_response,
      is_thesis_eligible: student.is_thesis_eligible,
    },
    hyperparameters: hp,
  });
}

// POST /student/final-bid
async function submitFinalBid(req, res) {
  const { student_id } = req.student;
  // Timestamp is ALWAYS server-side — ignore any client-supplied timestamp
  const serverTimestamp = new Date();

  const phase = await prisma.biddingPhase.findFirst({ where: { phase_name: 'FINAL_BIDDING' } });
  if (!phase || !phase.is_open) {
    return res.status(403).json({ error: 'Final Bidding phase is not open' });
  }

  const { bids } = req.body; // [{ course_id, bid_points }]
  if (!bids || !Array.isArray(bids)) {
    return res.status(400).json({ error: 'bids array is required' });
  }

  const hp = await getHP();
  const student = await prisma.student.findUnique({ where: { student_id } });

  // Read thesis/CIS from DB — NEVER from client
  const thesisLocked = student.thesis_prebid_response;
  const cisLocked = student.cis_prebid_response;

  let totalCredits = 0;
  let workshopCredits = 0;
  let totalPointsSpent = 0;

  if (thesisLocked === true) {
    totalCredits += hp.thesis_credit_deduction;
    workshopCredits += hp.thesis_credit_deduction;
    totalPointsSpent += hp.thesis_point_deduction;
  }
  if (cisLocked === true && thesisLocked !== true) {
    totalCredits += hp.cis_credit_deduction;
    totalPointsSpent += hp.cis_point_deduction;
  }

  const courseIds = bids.map((b) => b.course_id);
  const courses = await prisma.course.findMany({
    where: { course_id: { in: courseIds }, is_active: true },
  });
  const courseMap = {};
  for (const c of courses) courseMap[c.course_id] = c;

  const finalBidData = [];

  for (const bid of bids) {
    const course = courseMap[bid.course_id];
    if (!course) return res.status(400).json({ error: `Course ${bid.course_id} not found or inactive` });

    const bidPoints = parseInt(bid.bid_points, 10);
    if (isNaN(bidPoints) || bidPoints < 0) {
      return res.status(400).json({ error: `Invalid bid_points for course ${course.course_name}` });
    }

    // ONE_SECTION competitive: min bid enforced
    if (course.section_type === 'ONE_SECTION' && !course.is_mandatory_pair) {
      if (bidPoints < course.min_bid_points) {
        return res.status(400).json({
          error: `Bid for ${course.course_name} must be at least ${course.min_bid_points} points`,
        });
      }
    }

    // TWO_SECTION: auto-deduct, ignore client bid
    const isAutoDeduct = course.section_type === 'TWO_SECTION';
    const effectiveBid = isAutoDeduct ? course.auto_deduct_points : bidPoints;

    totalCredits += course.credits;
    if (course.course_type === 'WORKSHOP') workshopCredits += course.credits;
    totalPointsSpent += effectiveBid;

    finalBidData.push({
      course_id: bid.course_id,
      bid_points: effectiveBid,
      is_auto_deduct: isAutoDeduct,
    });
  }

  // Server-side constraint validation
  if (totalCredits < hp.min_credits || totalCredits > hp.max_credits) {
    return res.status(400).json({
      error: `Total credits must be between ${hp.min_credits} and ${hp.max_credits}. Got ${totalCredits}.`,
    });
  }
  if (workshopCredits > hp.workshop_credit_cap) {
    return res.status(400).json({
      error: `Workshop credits cannot exceed ${hp.workshop_credit_cap}. Got ${workshopCredits}.`,
    });
  }
  const effectivePoints = student.base_points - student.penalty_points;
  if (totalPointsSpent > effectivePoints) {
    return res.status(400).json({
      error: `Total points bid (${totalPointsSpent}) exceeds available points (${effectivePoints})`,
    });
  }

  await prisma.$transaction(async (tx) => {
    for (const data of finalBidData) {
      await tx.finalBidResponse.upsert({
        where: { student_id_course_id: { student_id, course_id: data.course_id } },
        update: { bid_points: data.bid_points, is_auto_deduct: data.is_auto_deduct, submitted_at: serverTimestamp },
        create: { student_id, course_id: data.course_id, bid_points: data.bid_points, is_auto_deduct: data.is_auto_deduct, submitted_at: serverTimestamp },
      });
    }
    // Record final bid timestamp server-side
    await tx.student.update({
      where: { student_id },
      data: { final_bid_submitted_at: serverTimestamp },
    });
  });

  await logAudit({
    actorType: 'STUDENT',
    actorId: student_id,
    action: 'SUBMIT_FINAL_BID',
    metadata: { bids: finalBidData, total_credits: totalCredits, total_points_spent: totalPointsSpent },
    ipAddress: req.ip,
  });
  return res.json({ message: 'Final bid submitted', submitted_at: serverTimestamp });
}

// GET /student/allocation
async function getAllocation(req, res) {
  const { student_id } = req.student;
  const allocations = await prisma.allocation.findMany({
    where: { student_id, is_published: true },
    include: { course: { include: { area: true } } },
  });
  if (allocations.length === 0) {
    return res.status(403).json({ error: 'Allocation results not yet published' });
  }
  return res.json({ allocations });
}

module.exports = {
  getDashboard,
  getAreaInterest,
  submitAreaInterest,
  getPrebid,
  submitPrebid,
  getDemandDashboard,
  getFinalBid,
  submitFinalBid,
  getAllocation,
};
