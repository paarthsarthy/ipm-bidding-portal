import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function PreBid() {
  const [data, setData] = useState(null);
  const [hp, setHp] = useState(null);
  const [thesisResponse, setThesisResponse] = useState(null);
  const [cisResponse, setCisResponse] = useState(null);
  const [courseResponses, setCourseResponses] = useState({});
  const [phaseOpen, setPhaseOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/student/prebid'), api.get('/student/dashboard')])
      .then(([prebidRes, dashRes]) => {
        const d = prebidRes.data;
        setData(d);
        setHp(dashRes.data.hyperparameters);
        const phase = dashRes.data.phases.PRE_BIDDING;
        setPhaseOpen(phase?.is_open || false);

        // Pre-fill from existing responses
        setThesisResponse(d.thesis_prebid_response);
        setCisResponse(d.cis_prebid_response);
        const map = {};
        for (const c of d.courses) {
          if (c.my_response) map[c.course_id] = c.my_response.is_interested;
        }
        setCourseResponses(map);
        setSubmitted(Object.keys(map).length > 0 && !phase?.is_open);
      })
      .catch(() => toast.error('Failed to load pre-bid form'))
      .finally(() => setLoading(false));
  }, []);

  function computeCredits() {
    if (!data || !hp) return { total: 0, workshop: 0 };
    let total = 0, workshop = 0;
    if (thesisResponse === true) { total += hp.thesis_credit_deduction; workshop += hp.thesis_credit_deduction; }
    if (cisResponse === true && thesisResponse !== true) total += hp.cis_credit_deduction;
    for (const c of data.courses) {
      if (courseResponses[c.course_id] === true) {
        total += c.credits;
        if (c.course_type === 'WORKSHOP') workshop += c.credits;
      }
    }
    return { total, workshop };
  }

  const { total: totalCredits, workshop: workshopCredits } = computeCredits();
  const creditOk = hp && totalCredits >= hp.min_credits && totalCredits <= hp.max_credits;
  const workshopOk = hp && workshopCredits <= hp.workshop_credit_cap;

  async function handleSubmit() {
    if (!creditOk || !workshopOk) return;
    setSaving(true);
    try {
      const responses = Object.entries(courseResponses).map(([course_id, is_interested]) => ({
        course_id, is_interested,
      }));
      await api.post('/student/prebid', { responses, thesis_response: thesisResponse, cis_response: cisResponse });
      toast.success('Pre-bid submitted!');
      setSubmitted(true);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Layout><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;

  const courses = data?.courses || [];
  const academicCourses = courses.filter((c) => c.course_type === 'ACADEMIC');
  const workshopCourses = courses.filter((c) => c.course_type === 'WORKSHOP');

  return (
    <Layout>
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold text-gray-900 mb-1">Pre-Bidding Form</h1>
        <p className="text-sm text-gray-500 mb-4">Indicate interest for the courses you want to bid for.</p>

        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-5">
          <p className="text-red-800 font-semibold text-sm">
            ⚠️ Binding Declaration: Thesis and CIS responses here CANNOT be changed in Final Bidding.
          </p>
        </div>

        {/* Sticky credit counter */}
        <div className="sticky top-0 z-10 bg-white border border-gray-200 rounded-lg px-4 py-3 mb-5 shadow-sm flex gap-6">
          <div>
            <span className="text-xs text-gray-500">Credits</span>
            <span className={`ml-2 font-bold text-lg ${creditOk ? 'text-green-600' : 'text-red-600'}`}>
              {totalCredits}
            </span>
            <span className="text-xs text-gray-400 ml-1">(need {hp?.min_credits}–{hp?.max_credits})</span>
          </div>
          <div>
            <span className="text-xs text-gray-500">Workshop</span>
            <span className={`ml-2 font-bold text-lg ${workshopOk ? 'text-green-600' : 'text-red-600'}`}>
              {workshopCredits}
            </span>
            <span className="text-xs text-gray-400 ml-1">(max {hp?.workshop_credit_cap})</span>
          </div>
        </div>

        {/* Thesis */}
        {data?.thesis_eligible && (
          <div className="card mb-4">
            <h2 className="font-semibold text-gray-900 mb-3">UG Thesis</h2>
            <div className="flex gap-4">
              {[true, false].map((v) => (
                <label key={String(v)} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="thesis"
                    checked={thesisResponse === v}
                    onChange={() => setThesisResponse(v)}
                    disabled={submitted || !phaseOpen}
                    className="w-4 h-4 text-blue-600"
                  />
                  <span>{v ? 'Yes' : 'No'}</span>
                </label>
              ))}
            </div>
            {thesisResponse === true && (
              <p className="text-xs text-blue-600 mt-2">4 credits + 200 pts auto-deducted. Uses full workshop cap.</p>
            )}
          </div>
        )}

        {/* CIS */}
        {thesisResponse !== true && (
          <div className="card mb-4">
            <h2 className="font-semibold text-gray-900 mb-3">CIS (Corporate Immersion Study)</h2>
            <div className="flex gap-4">
              {[true, false].map((v) => (
                <label key={String(v)} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="cis"
                    checked={cisResponse === v}
                    onChange={() => setCisResponse(v)}
                    disabled={submitted || !phaseOpen}
                    className="w-4 h-4 text-blue-600"
                  />
                  <span>{v ? 'Yes' : 'No'}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Courses */}
        <div className="card mb-4">
          <h2 className="font-semibold text-gray-900 mb-3">Academic Courses</h2>
          <div className="space-y-2">
            {academicCourses.map((c) => (
              <CourseToggle key={c.course_id} course={c} value={courseResponses[c.course_id]}
                onChange={(v) => setCourseResponses((prev) => ({ ...prev, [c.course_id]: v }))}
                disabled={submitted || !phaseOpen} />
            ))}
          </div>
        </div>

        {workshopCourses.length > 0 && thesisResponse !== true && (
          <div className="card mb-4">
            <h2 className="font-semibold text-gray-900 mb-3">Workshop Courses</h2>
            <div className="space-y-2">
              {workshopCourses.map((c) => (
                <CourseToggle key={c.course_id} course={c} value={courseResponses[c.course_id]}
                  onChange={(v) => setCourseResponses((prev) => ({ ...prev, [c.course_id]: v }))}
                  disabled={submitted || !phaseOpen} />
              ))}
            </div>
          </div>
        )}

        {phaseOpen && !submitted && (
          <button
            className="btn-primary w-full"
            onClick={handleSubmit}
            disabled={saving || !creditOk || !workshopOk}
          >
            {saving ? 'Submitting…' : 'Submit Pre-Bid'}
          </button>
        )}
        {!creditOk && <p className="text-red-600 text-sm text-center mt-2">Credits out of range ({totalCredits})</p>}
        {!workshopOk && <p className="text-red-600 text-sm text-center mt-2">Workshop credit cap exceeded</p>}
        {submitted && <p className="text-green-600 text-sm text-center mt-2">✓ Pre-bid submitted</p>}
      </div>
    </Layout>
  );
}

function CourseToggle({ course, value, onChange, disabled }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
      <div>
        <p className="text-sm font-medium text-gray-900">{course.course_name}</p>
        <p className="text-xs text-gray-500">{course.area?.area_name} · {course.credits} credits · {course.section_type}</p>
      </div>
      <div className="flex gap-3">
        {[true, false].map((v) => (
          <label key={String(v)} className="flex items-center gap-1 cursor-pointer text-sm">
            <input
              type="radio"
              checked={value === v}
              onChange={() => onChange(v)}
              disabled={disabled}
              className="w-3.5 h-3.5"
            />
            {v ? 'Yes' : 'No'}
          </label>
        ))}
      </div>
    </div>
  );
}
