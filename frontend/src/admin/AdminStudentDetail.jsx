import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function AdminStudentDetail() {
  const { id } = useParams();
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [penaltyForm, setPenaltyForm] = useState({ points: '', reason: '', action: 'apply' });
  const [resetForm, setResetForm] = useState('');
  const [savingPenalty, setSavingPenalty] = useState(false);
  const [savingReset, setSavingReset] = useState(false);

  async function load() {
    try {
      const { data } = await api.get(`/admin/students/${id}`);
      setStudent(data.student);
    } catch { toast.error('Failed to load student'); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [id]);

  async function applyPenalty(e) {
    e.preventDefault();
    setSavingPenalty(true);
    try {
      await api.patch(`/admin/students/${id}/penalty`, penaltyForm);
      toast.success('Penalty updated');
      load();
      setPenaltyForm({ points: '', reason: '', action: 'apply' });
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSavingPenalty(false); }
  }

  async function resetSubmission() {
    if (!resetForm) return;
    setSavingReset(true);
    try {
      await api.patch(`/admin/students/${id}/reset-submission`, { form: resetForm });
      toast.success(`${resetForm} reset`);
      load();
      setResetForm('');
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSavingReset(false); }
  }

  if (loading) return <Layout isAdmin><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;
  if (!student) return null;

  return (
    <Layout isAdmin>
      <div className="mb-4">
        <Link to="/admin/students" className="text-blue-600 hover:underline text-sm">← Back to Students</Link>
      </div>

      <h1 className="text-2xl font-bold text-gray-900 mb-1">{student.name}</h1>
      <p className="text-gray-500 text-sm mb-6">{student.roll_number} · Section {student.section}</p>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="card text-center">
          <p className="text-xs text-gray-500">Base Points</p>
          <p className="text-2xl font-bold">{student.base_points}</p>
        </div>
        <div className="card text-center">
          <p className="text-xs text-gray-500">Penalty Points</p>
          <p className="text-2xl font-bold text-red-600">{student.penalty_points}</p>
        </div>
        <div className="card text-center">
          <p className="text-xs text-gray-500">Effective Points</p>
          <p className="text-2xl font-bold text-blue-700">{student.base_points - student.penalty_points}</p>
        </div>
      </div>

      {/* Area interest */}
      {student.area_interest_responses?.length > 0 && (
        <div className="card mb-4">
          <h2 className="font-semibold text-gray-900 mb-3">Area Interest Rankings</h2>
          <ol className="space-y-1">
            {student.area_interest_responses.map((r) => (
              <li key={r.response_id} className="text-sm text-gray-700">
                {r.rank}. {r.area.area_name}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Final bids */}
      {student.final_bid_responses?.length > 0 && (
        <div className="card mb-4">
          <h2 className="font-semibold text-gray-900 mb-3">Final Bid Responses</h2>
          <div className="space-y-2">
            {student.final_bid_responses.map((r) => (
              <div key={r.response_id} className="flex justify-between text-sm">
                <span className="text-gray-800">{r.course.course_name}</span>
                <span className="font-medium text-gray-900">{r.bid_points} pts{r.is_auto_deduct && ' (auto)'}</span>
              </div>
            ))}
          </div>
          {student.final_bid_submitted_at && (
            <p className="text-xs text-gray-500 mt-2">Submitted: {new Date(student.final_bid_submitted_at).toLocaleString()}</p>
          )}
        </div>
      )}

      {/* Penalty form */}
      <div className="card mb-4">
        <h2 className="font-semibold text-gray-900 mb-3">Apply / Remove Penalty</h2>
        <form onSubmit={applyPenalty} className="space-y-3">
          <div className="flex gap-3">
            <select className="input w-32" value={penaltyForm.action}
              onChange={(e) => setPenaltyForm((f) => ({ ...f, action: e.target.value }))}>
              <option value="apply">Apply</option>
              <option value="remove">Remove</option>
            </select>
            <input className="input w-28" type="number" min="1" placeholder="Points"
              value={penaltyForm.points}
              onChange={(e) => setPenaltyForm((f) => ({ ...f, points: e.target.value }))} required />
            <input className="input flex-1" type="text" placeholder="Reason (required)"
              value={penaltyForm.reason}
              onChange={(e) => setPenaltyForm((f) => ({ ...f, reason: e.target.value }))} required />
            <button type="submit" disabled={savingPenalty} className="btn-primary shrink-0">
              {savingPenalty ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>

      {/* Reset submission */}
      <div className="card bg-red-50 border-red-200">
        <h2 className="font-semibold text-red-900 mb-2">Emergency: Reset Form Submission</h2>
        <p className="text-red-700 text-xs mb-3">This deletes the student's submission and cannot be undone. Use only in exceptional cases.</p>
        <div className="flex gap-3">
          <select className="input w-48" value={resetForm} onChange={(e) => setResetForm(e.target.value)}>
            <option value="">Select form…</option>
            <option value="area_interest">Area Interest</option>
            <option value="prebid">Pre-Bid</option>
            <option value="final_bid">Final Bid</option>
          </select>
          <button onClick={resetSubmission} disabled={!resetForm || savingReset} className="btn-danger">
            {savingReset ? 'Resetting…' : 'Reset Submission'}
          </button>
        </div>
      </div>
    </Layout>
  );
}
