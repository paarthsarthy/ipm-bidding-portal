/**
 * Allocation Algorithm — IIM Indore Term 7 Bidding Portal
 *
 * Spec §8: Run after Final Bidding closes. Supports dry-run (no DB writes).
 *
 * Step-by-step:
 * 1. Fetch all final_bid_responses joined with courses, students, prebid_responses, area_interest_responses.
 * 2. For each TWO_SECTION course: allocate ALL students who said Yes. No competition.
 * 3. Check enrollment threshold: < 10% of batch → CANCELLED → makeup round.
 * 4. For ONE_SECTION courses (not cancelled): sort by bid DESC. Top max_seats → ALLOCATED.
 * 5. Tiebreaking at boundary: pre-bid group → area_interest rank → area GPA → submitted_at ASC.
 * 6. Write results to allocations table (only if !dryRun).
 */

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function runAllocation({ dryRun = true }) {
  const hp = await prisma.hyperparameter.findFirst();
  const totalStudents = await prisma.student.count();
  const minEnrollment = Math.ceil((hp.min_enrollment_pct / 100) * totalStudents);

  const courses = await prisma.course.findMany({ where: { is_active: true }, include: { area: true } });
  const students = await prisma.student.findMany();
  const finalBids = await prisma.finalBidResponse.findMany({ include: { course: true } });
  const prebidResponses = await prisma.prebidResponse.findMany();
  const areaInterestResponses = await prisma.areaInterestResponse.findMany();

  // Build lookup maps
  const prebidMap = {}; // student_id → { course_id → is_interested, filled: bool }
  for (const s of students) prebidMap[s.student_id] = { filled: false };
  for (const r of prebidResponses) {
    if (!prebidMap[r.student_id]) prebidMap[r.student_id] = { filled: false };
    prebidMap[r.student_id][r.course_id] = r.is_interested;
    prebidMap[r.student_id].filled = true;
  }

  const areaRankMap = {}; // student_id → { area_id → rank }
  for (const r of areaInterestResponses) {
    if (!areaRankMap[r.student_id]) areaRankMap[r.student_id] = {};
    areaRankMap[r.student_id][r.area_id] = r.rank;
  }

  // Group final bids by course
  const bidsByCourse = {}; // course_id → [{ student_id, bid_points, submitted_at }]
  for (const fb of finalBids) {
    if (!bidsByCourse[fb.course_id]) bidsByCourse[fb.course_id] = [];
    bidsByCourse[fb.course_id].push({
      student_id: fb.student_id,
      bid_points: fb.bid_points,
      submitted_at: fb.submitted_at,
    });
  }

  const studentMap = {};
  for (const s of students) studentMap[s.student_id] = s;

  const allocationResults = []; // { student_id, course_id, status }
  const cancelledCourses = [];
  const summary = { allocated: 0, rejected: 0, cancelled_courses: 0, makeup_round: 0 };

  for (const course of courses) {
    const bids = bidsByCourse[course.course_id] || [];

    if (bids.length === 0) continue;

    // Check cancellation threshold
    if (bids.length < minEnrollment) {
      cancelledCourses.push(course.course_id);
      for (const bid of bids) {
        allocationResults.push({ student_id: bid.student_id, course_id: course.course_id, status: 'MAKEUP_ROUND' });
        summary.makeup_round++;
      }
      summary.cancelled_courses++;
      continue;
    }

    if (course.section_type === 'TWO_SECTION') {
      // All interested students get allocated — no competition
      for (const bid of bids) {
        allocationResults.push({ student_id: bid.student_id, course_id: course.course_id, status: 'ALLOCATED' });
        summary.allocated++;
      }
    } else {
      // ONE_SECTION: competitive allocation
      const sorted = sortBidsCompetitive(bids, course, prebidMap, areaRankMap, studentMap);
      const maxSeats = course.max_seats;

      let seatsFilled = 0;
      let i = 0;

      while (i < sorted.length && seatsFilled < maxSeats) {
        const currentBid = sorted[i].bid_points;
        // Find all candidates with the same bid at this boundary
        const tiedGroup = sorted.filter((b) => b.bid_points === currentBid);
        const tiedStart = sorted.findIndex((b) => b.bid_points === currentBid);

        if (seatsFilled + tiedGroup.length <= maxSeats) {
          // All tied candidates fit
          for (const bid of tiedGroup) {
            allocationResults.push({ student_id: bid.student_id, course_id: course.course_id, status: 'ALLOCATED' });
            seatsFilled++;
            summary.allocated++;
          }
          i += tiedGroup.length;
        } else {
          // Need tiebreaking — apply sub-routine
          const remainingSeats = maxSeats - seatsFilled;
          const tiedSorted = applyTiebreaking(tiedGroup, course, prebidMap, areaRankMap, studentMap);
          for (let j = 0; j < tiedSorted.length; j++) {
            const status = j < remainingSeats ? 'ALLOCATED' : 'REJECTED';
            allocationResults.push({ student_id: tiedSorted[j].student_id, course_id: course.course_id, status });
            if (status === 'ALLOCATED') summary.allocated++;
            else summary.rejected++;
          }
          i += tiedGroup.length;
          seatsFilled = maxSeats; // done
        }
      }

      // Any remaining = REJECTED
      for (; i < sorted.length; i++) {
        allocationResults.push({ student_id: sorted[i].student_id, course_id: course.course_id, status: 'REJECTED' });
        summary.rejected++;
      }
    }
  }

  if (!dryRun) {
    // Write to DB in batches
    await prisma.$transaction(async (tx) => {
      for (const result of allocationResults) {
        await tx.allocation.upsert({
          where: {
            allocation_id: `${result.student_id}_${result.course_id}`,
          },
          update: { status: result.status, allocated_at: new Date() },
          create: {
            student_id: result.student_id,
            course_id: result.course_id,
            status: result.status,
            allocated_at: new Date(),
            is_published: false,
          },
        });
      }

      // Update student points_remaining (deduct for ALLOCATED courses)
      const allocatedByStudent = {};
      for (const r of allocationResults.filter((r) => r.status === 'ALLOCATED')) {
        if (!allocatedByStudent[r.student_id]) allocatedByStudent[r.student_id] = [];
        allocatedByStudent[r.student_id].push(r.course_id);
      }

      for (const [student_id, courseIds] of Object.entries(allocatedByStudent)) {
        const allocatedCourses = courses.filter((c) => courseIds.includes(c.course_id));
        const allocatedBids = finalBids.filter(
          (fb) => fb.student_id === student_id && courseIds.includes(fb.course_id)
        );
        let totalSpent = 0;
        for (const fb of allocatedBids) totalSpent += fb.bid_points;
        const student = studentMap[student_id];
        if (student.thesis_prebid_response) totalSpent += hp.thesis_point_deduction;
        if (student.cis_prebid_response) totalSpent += hp.cis_point_deduction;
        // No explicit points_remaining column — computed on read; no update needed.
      }
    });
  }

  return {
    allocations: allocationResults,
    cancelled_courses: cancelledCourses,
    summary,
    dry_run: dryRun,
  };
}

/**
 * Sort bids for ONE_SECTION competitive allocation.
 * Primary: bid_points DESC. Ties handled by applyTiebreaking.
 */
function sortBidsCompetitive(bids, course, prebidMap, areaRankMap, studentMap) {
  return [...bids].sort((a, b) => b.bid_points - a.bid_points);
}

/**
 * Tiebreaking sub-routine (§8.1).
 * Tier 1: pre-bid group (Filled+Yes=1, Filled+No=2, Not filled=3)
 * Tier 2: area_interest rank for course's area (lower = better; not filled = worst)
 * Tier 3: area_wise_gpa (skipped if area has no historical courses)
 * Tier 4: final_bid_submitted_at ASC (earlier = better)
 */
function applyTiebreaking(tiedGroup, course, prebidMap, areaRankMap, studentMap) {
  return [...tiedGroup].sort((a, b) => {
    // Tier 1
    const groupA = getPrebidGroup(a.student_id, course.course_id, prebidMap);
    const groupB = getPrebidGroup(b.student_id, course.course_id, prebidMap);
    if (groupA !== groupB) return groupA - groupB;

    // Tier 2
    const rankA = areaRankMap[a.student_id]?.[course.area_id] ?? 999;
    const rankB = areaRankMap[b.student_id]?.[course.area_id] ?? 999;
    if (rankA !== rankB) return rankA - rankB;

    // Tier 3 — skip if area has no historical courses (handled by the area flag, but we don't have GPA data here)
    // GPA is an uploaded file input; skipped in base implementation

    // Tier 4: submitted_at ASC
    const tsA = new Date(a.submitted_at).getTime();
    const tsB = new Date(b.submitted_at).getTime();
    return tsA - tsB;
  });
}

/**
 * Returns prebid group for a student+course:
 * 1 = filled form AND said Yes
 * 2 = filled form AND said No
 * 3 = did not fill form
 */
function getPrebidGroup(student_id, course_id, prebidMap) {
  const entry = prebidMap[student_id];
  if (!entry || !entry.filled) return 3;
  if (entry[course_id] === true) return 1;
  return 2;
}

module.exports = { runAllocation };
