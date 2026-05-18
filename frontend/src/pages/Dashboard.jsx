import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

function PhaseCard({ name, label, phase, submitted }) {
  const status = phase?.is_open ? 'Open' : phase?.closed_at ? 'Closed' : 'Not Started';
  const color = phase?.is_open ? 'green' : phase?.closed_at ? 'gray' : 'yellow';
  return (
    <div className="card">
      <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
      <div className="flex items-center justify-between mt-2">
        <span className={`badge-${color}`}>{status}</span>
        {submitted && <span className="badge-green">Submitted</span>}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/student/dashboard')
      .then(({ data }) => setData(data))
      .catch(() => toast.error('Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;
  if (!data) return null;

  const { student, phases, allocations, hyperparameters: hp } = data;
  const areaPhase = phases.AREA_INTEREST;
  const preBidPhase = phases.PRE_BIDDING;
  const finalPhase = phases.FINAL_BIDDING;

  return (
    <Layout>
      <h1 className="text-2xl font-bold text-gray-900 mb-1">Welcome, {student.name}</h1>
      <p className="text-gray-500 text-sm mb-6">
        {student.roll_number} · Section {student.section}
      </p>

      {student.penalty_points > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-start gap-3">
          <span className="text-red-500 text-lg">⚠️</span>
          <div>
            <p className="text-red-800 font-semibold">Penalty Applied</p>
            <p className="text-red-700 text-sm">
              You have {student.penalty_points} penalty points deducted from your balance.
            </p>
          </div>
        </div>
      )}

      {/* Points summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="card text-center">
          <p className="text-xs text-gray-500">Base Points</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{student.base_points}</p>
        </div>
        <div className="card text-center">
          <p className="text-xs text-gray-500">Penalties</p>
          <p className="text-2xl font-bold text-red-600 mt-1">-{student.penalty_points}</p>
        </div>
        <div className="card text-center">
          <p className="text-xs text-gray-500">Points Remaining</p>
          <p className="text-2xl font-bold text-blue-700 mt-1">{student.points_remaining}</p>
        </div>
        <div className="card text-center">
          <p className="text-xs text-gray-500">Credits Selected</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            {student.credits_selected}
            <span className="text-sm text-gray-400 ml-1">/ {hp.min_credits}–{hp.max_credits}</span>
          </p>
        </div>
      </div>

      {/* Phase cards */}
      <h2 className="text-lg font-semibold text-gray-900 mb-3">Phase Status</h2>
      <div className="grid grid-cols-3 gap-4 mb-6">
        <PhaseCard name="AREA_INTEREST" label="Area Interest" phase={areaPhase} submitted={areaPhase?.submitted} />
        <PhaseCard name="PRE_BIDDING" label="Pre-Bidding" phase={preBidPhase} submitted={preBidPhase?.submitted} />
        <PhaseCard name="FINAL_BIDDING" label="Final Bidding" phase={finalPhase} submitted={finalPhase?.submitted} />
      </div>

      {/* Quick links */}
      <h2 className="text-lg font-semibold text-gray-900 mb-3">Quick Actions</h2>
      <div className="flex flex-wrap gap-3 mb-6">
        {areaPhase?.is_open && !areaPhase?.submitted && (
          <Link to="/area-interest" className="btn-primary">Submit Area Interest →</Link>
        )}
        {preBidPhase?.is_open && !preBidPhase?.submitted && (
          <Link to="/pre-bid" className="btn-primary">Submit Pre-Bid →</Link>
        )}
        {finalPhase?.is_open && !finalPhase?.submitted && (
          <Link to="/final-bid" className="btn-primary">Submit Final Bid →</Link>
        )}
        {!preBidPhase?.is_open && preBidPhase?.closed_at && (
          <Link to="/demand" className="btn-secondary">View Demand Dashboard →</Link>
        )}
      </div>

      {/* Allocation results */}
      {allocations?.length > 0 && (
        <>
          <h2 className="text-lg font-semibold text-gray-900 mb-3">Allocation Results</h2>
          <div className="card">
            <div className="space-y-2">
              {allocations.map((a) => (
                <div key={a.allocation_id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                  <div>
                    <p className="font-medium text-gray-900">{a.course.course_name}</p>
                    <p className="text-xs text-gray-500">{a.course.credits} credits</p>
                  </div>
                  <span className={`badge-${a.status === 'ALLOCATED' ? 'green' : a.status === 'MAKEUP_ROUND' ? 'yellow' : 'red'}`}>
                    {a.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </Layout>
  );
}
