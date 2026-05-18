import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/dashboard')
      .then(({ data }) => setData(data))
      .catch(() => toast.error('Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout isAdmin><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;
  if (!data) return null;

  const { total_students, response_rates: rr, not_submitted: ns, demand_heatmap } = data;

  return (
    <Layout isAdmin>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Admin Dashboard</h1>

      {/* Response rate cards */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Area Interest', data: rr.area_interest },
          { label: 'Pre-Bid', data: rr.pre_bid },
          { label: 'Final Bid', data: rr.final_bid },
        ].map(({ label, data: d }) => (
          <div key={label} className="card">
            <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
            <p className="text-3xl font-bold text-gray-900 mt-2">{d.submitted}<span className="text-lg text-gray-400">/{d.total}</span></p>
            <div className="w-full bg-gray-100 rounded-full h-2 mt-2">
              <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${(d.submitted / d.total) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>

      {/* Non-submitters */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Not submitted Area Interest', students: ns.area_interest },
          { label: 'Not submitted Pre-Bid', students: ns.pre_bid },
          { label: 'Not submitted Final Bid', students: ns.final_bid },
        ].map(({ label, students }) => (
          <div key={label} className="card">
            <p className="text-xs font-semibold text-gray-500 uppercase mb-2">{label}</p>
            {students.length === 0 ? (
              <p className="text-green-600 text-sm">All submitted ✓</p>
            ) : (
              <ul className="space-y-1 max-h-40 overflow-y-auto">
                {students.map((s) => (
                  <li key={s.student_id}>
                    <Link to={`/admin/students/${s.student_id}`} className="text-sm text-blue-600 hover:underline">
                      {s.roll_number} — {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      {/* Demand heatmap */}
      <h2 className="text-lg font-semibold text-gray-900 mb-3">Demand Heatmap</h2>
      <div className="card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-gray-700">Course</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">Interested</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">Max Seats</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {demand_heatmap.slice(0, 20).map((c) => (
              <tr key={c.course_id} className="hover:bg-gray-50">
                <td className="px-4 py-2 font-medium text-gray-900">{c.course_name}</td>
                <td className="px-4 py-2 text-center">
                  <span className={`font-bold ${c.demand > c.max_seats ? 'text-red-600' : 'text-green-600'}`}>
                    {c.demand}
                  </span>
                </td>
                <td className="px-4 py-2 text-center text-gray-500">{c.max_seats}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
