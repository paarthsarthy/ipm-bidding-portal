import React, { useEffect, useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function FinalBid() {
  const [pageData, setPageData] = useState(null);
  const [bids, setBids] = useState({});   // course_id -> bid_points (number)
  const [thesisOpt, setThesisOpt] = useState(null);
  const [cisOpt, setCisOpt] = useState(null);
  const [phaseOpen, setPhaseOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/student/final-bid'), api.get('/student/dashboard')])
      .then(([fbRes, dashRes]) => {
        const d = fbRes.data;
        setPageData(d);
        const phase = dashRes.data.phases.FINAL_BIDDING;
        setPhaseOpen(phase?.is_open || false);

        // Pre-fill thesis/CIS from LOCKED prebid responses (from DB)
        setThesisOpt(d.student.thesis_prebid_response);
        setCisOpt(d.student.cis_prebid_response);

        // Pre-fill any existing bids
        const bidMap = {};
        for (const c of d.courses) {
          if (c.my_bid) bidMap[c.course_id] = c.my_bid.bid_points;
        }
        setBids(bidMap);
        setSubmitted(Object.keys(bidMap).length > 0 && !phase?.is_open);
      })
      .catch(() => toast.error('Failed to load final bid form'))
      .finally(() => setLoading(false));
  }, []);

  const { totalCredits, workshopCredits, totalPoints } = useMemo(() => {
    if (!pageData) return { totalCredits: 0, workshopCredits: 0, totalPoints: 0 };
    const hp = pageData.hyperparameters;
    let creds = 0, wCreds = 0, pts = 0;

    if (thesisOpt === true) {
      creds += hp.thesis_credit_deduction;
      wCreds += hp.thesis_credit_deduction;
      pts += hp.thesis_point_deduction;
    }
    if (cisOpt === true && thesisOpt !== true) {
      creds += hp.cis_credit_deduction;
      pts += hp.cis_point_deduction;
    }

    for (const c of pageData.courses) {
      if (bids[c.course_id] !== undefined) {
        creds += c.credits;
        if (c.course_type === 'WORKSHOP') wCreds += c.credits;
        pts += c.section_type === 'TWO_SECTION' ? c.auto_deduct_points : (bids[c.course_id] || 0);
      }
    }
    return { totalCredits: creds, workshopCredits: wCreds, totalPoints: pts };
  }, [pageData, bids, thesisOpt, cisOpt]);

  if (loading) return <Layout><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;
  if (!pageData) return null;

  const hp = pageData.hyperparameters;
  const effectivePoints = pageData.student.effective_points;
  const pointsRemaining = effectivePoints - totalPoints;
  const creditOk = totalCredits >= hp.min_credits && totalCredits <= hp.max_credits;
  const workshopOk = workshopCredits <= hp.workshop_credit_cap;
  const pointsOk = totalPoints <= effectivePoints;
  const canSubmit = creditOk && workshopOk && pointsOk && phaseOpen && !submitted;

  const courses = pageData.courses;
  const twoSectionWorkshop = courses.filter((c) => c.course_type === 'WORKSHOP' && c.section_type === 'TWO_SECTION');
  const oneSectionWorkshop = courses.filter((c) => c.course_type === 'WORKSHOP' && c.section_type === 'ONE_SECTION');
  const mandatoryPairs = groupBy(courses.filter((c) => c.is_mandatory_pair), 'mandatory_pair_group');
  const twoSectionAcademic = courses.filter((c) => c.course_type === 'ACADEMIC' && c.section_type === 'TWO_SECTION' && !c.is_mandatory_pair);
  const oneSectionAcademic = courses.filter((c) => c.course_type === 'ACADEMIC' && c.section_type === 'ONE_SECTION' && !c.is_mandatory_pair);

  function toggleCourse(courseId) {
    setBids((prev) => {
      const next = { ...prev };
      if (next[courseId] !== undefined) delete next[courseId];
      else next[courseId] = 0;
      return next;
    });
  }

  function setBid(courseId, value) {
    setBids((prev) => ({ ...prev, [courseId]: value }));
  }

  async function handleSubmit() {
    if (!canSubmit) return;
    setSaving(true);
    try {
      const bidPayload = Object.entries(bids).map(([course_id, bid_points]) => ({ course_id, bid_points }));
      await api.post('/student/final-bid', { bids: bidPayload });
      toast.success('Final bid submitted successfully!');
      setSubmitted(true);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Layout>
      <h1 className="text-2xl font-bold text-gray-900 mb-4">Final Bidding Form</h1>

      {/* Sticky status bar */}
      <div className="sticky top-0 z-10 bg-white border border-gray-200 rounded-xl shadow-sm px-5 py-3 mb-6 flex flex-wrap gap-5">
        <StatItem label="Credits" value={`${totalCredits}`} sub={`${hp.min_credits}–${hp.max_credits}`} ok={creditOk} />
        <StatItem label="Points Remaining" value={pointsRemaining} sub={`of ${effectivePoints}`} ok={pointsOk} />
        <StatItem label="Workshop Credits" value={workshopCredits} sub={`max ${hp.workshop_credit_cap}`} ok={workshopOk} />
      </div>

      {/* Section 1 — Thesis */}
      {pageData.student.is_thesis_eligible && (
        <Section title="Section 1 — UG Thesis">
          <LockedOption
            label="UG Thesis"
            value={thesisOpt}
            locked={thesisOpt !== null}
            onToggle={() => thesisOpt === null && setThesisOpt(!thesisOpt)}
            sub={`4 credits • 200 pts auto-deducted • fills workshop cap`}
            disabled={submitted || !phaseOpen}
          />
        </Section>
      )}

      {/* Section 2 — CIS (hidden if thesis) */}
      {thesisOpt !== true && (
        <Section title="Section 2 — CIS">
          <LockedOption
            label="Corporate Immersion Study (CIS)"
            value={cisOpt}
            locked={cisOpt !== null}
            sub={`2 credits • 100 pts auto-deducted`}
            disabled={submitted || !phaseOpen}
          />
        </Section>
      )}

      {/* Section 3a — Two-section workshops */}
      {twoSectionWorkshop.length > 0 && thesisOpt !== true && (
        <Section title="Section 3a — Workshop Courses (Guaranteed)">
          {twoSectionWorkshop.map((c) => (
            <TwoSectionRow key={c.course_id} course={c}
              selected={bids[c.course_id] !== undefined}
              onToggle={() => toggleCourse(c.course_id)}
              disabled={submitted || !phaseOpen} />
          ))}
        </Section>
      )}

      {/* Section 3b — One-section workshops */}
      {oneSectionWorkshop.length > 0 && thesisOpt !== true && (
        <Section title="Section 3b — Workshop Courses (Competitive)">
          {oneSectionWorkshop.map((c) => (
            <OneSectionRow key={c.course_id} course={c}
              bid={bids[c.course_id]}
              onToggle={() => toggleCourse(c.course_id)}
              onBidChange={(v) => setBid(c.course_id, v)}
              pointsLeft={pointsRemaining}
              disabled={submitted || !phaseOpen} />
          ))}
        </Section>
      )}

      {/* Section 4 — Mandatory pairs */}
      {Object.keys(mandatoryPairs).length > 0 && (
        <Section title="Section 4 — Mandatory Pairs (Select one from each pair)">
          {Object.entries(mandatoryPairs).map(([group, pair]) => (
            <div key={group} className="mb-4">
              <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Pair {group}</p>
              {pair.map((c) => (
                <OneSectionRow key={c.course_id} course={c}
                  bid={bids[c.course_id]}
                  onToggle={() => toggleCourse(c.course_id)}
                  onBidChange={(v) => setBid(c.course_id, v)}
                  pointsLeft={pointsRemaining}
                  disabled={submitted || !phaseOpen} />
              ))}
            </div>
          ))}
        </Section>
      )}

      {/* Section 5a — Two-section academic */}
      {twoSectionAcademic.length > 0 && (
        <Section title="Section 5a — Academic Courses (Guaranteed)">
          {twoSectionAcademic.map((c) => (
            <TwoSectionRow key={c.course_id} course={c}
              selected={bids[c.course_id] !== undefined}
              onToggle={() => toggleCourse(c.course_id)}
              disabled={submitted || !phaseOpen} />
          ))}
        </Section>
      )}

      {/* Section 5b — One-section academic */}
      {oneSectionAcademic.length > 0 && (
        <Section title="Section 5b — Academic Courses (Competitive)">
          {oneSectionAcademic.map((c) => (
            <OneSectionRow key={c.course_id} course={c}
              bid={bids[c.course_id]}
              onToggle={() => toggleCourse(c.course_id)}
              onBidChange={(v) => setBid(c.course_id, v)}
              pointsLeft={pointsRemaining}
              disabled={submitted || !phaseOpen} />
          ))}
        </Section>
      )}

      <button
        className="btn-primary w-full mt-6"
        onClick={handleSubmit}
        disabled={!canSubmit || saving}
      >
        {saving ? 'Submitting…' : submitted ? 'Already Submitted' : 'Submit Final Bid'}
      </button>

      {!creditOk && <p className="text-red-500 text-sm text-center mt-2">Credits out of range ({totalCredits})</p>}
      {!pointsOk && <p className="text-red-500 text-sm text-center mt-2">Not enough points</p>}
      {!workshopOk && <p className="text-red-500 text-sm text-center mt-2">Workshop cap exceeded</p>}
    </Layout>
  );
}

function Section({ title, children }) {
  return (
    <div className="card mb-4">
      <h2 className="font-semibold text-gray-900 mb-3 text-base">{title}</h2>
      {children}
    </div>
  );
}

function StatItem({ label, value, sub, ok }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`font-bold text-lg ${ok ? 'text-gray-900' : 'text-red-600'}`}>{value}</p>
      <p className="text-xs text-gray-400">{sub}</p>
    </div>
  );
}

function LockedOption({ label, value, locked, sub, disabled }) {
  return (
    <div className="flex items-start justify-between py-2">
      <div>
        <p className="text-sm font-medium text-gray-900">{label}</p>
        <p className="text-xs text-gray-500">{sub}</p>
        {locked && <span className="badge-yellow text-xs mt-1">Locked from Pre-Bid</span>}
      </div>
      <div className="flex gap-4 mt-1">
        <span className="text-sm font-semibold text-gray-700">{value === true ? 'Yes' : value === false ? 'No' : '—'}</span>
      </div>
    </div>
  );
}

function TwoSectionRow({ course, selected, onToggle, disabled }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
      <div>
        <p className="text-sm font-medium text-gray-900">{course.course_name}</p>
        <p className="text-xs text-gray-500">{course.credits} cr · {course.auto_deduct_points} pts auto-deducted · Guaranteed</p>
      </div>
      <input type="checkbox" checked={selected} onChange={onToggle} disabled={disabled} className="w-4 h-4 accent-blue-600" />
    </div>
  );
}

function OneSectionRow({ course, bid, onToggle, onBidChange, pointsLeft, disabled }) {
  const selected = bid !== undefined;
  return (
    <div className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0">
      <input type="checkbox" checked={selected} onChange={onToggle} disabled={disabled} className="w-4 h-4 accent-blue-600 shrink-0" />
      <div className="flex-1">
        <p className="text-sm font-medium text-gray-900">{course.course_name}</p>
        <p className="text-xs text-gray-500">{course.credits} cr · min {course.min_bid_points} pts · Competitive</p>
      </div>
      {selected && (
        <input
          type="number"
          min={course.min_bid_points}
          max={pointsLeft + (bid || 0)}
          value={bid || ''}
          onChange={(e) => onBidChange(parseInt(e.target.value, 10) || 0)}
          disabled={disabled}
          className="input w-24 text-right text-sm"
          placeholder="pts"
        />
      )}
    </div>
  );
}

function groupBy(arr, key) {
  return arr.reduce((acc, item) => {
    const k = item[key];
    if (!acc[k]) acc[k] = [];
    acc[k].push(item);
    return acc;
  }, {});
}
