import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function DemandDashboard() {
  const [demand, setDemand] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/student/demand-dashboard')
      .then(({ data }) => setDemand(data.demand))
      .catch((err) => {
        const msg = err.response?.data?.error || 'Failed to load demand data';
        setError(msg);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;

  return (
    <Layout>
      <h1 className="text-2xl font-bold text-gray-900 mb-1">Demand Dashboard</h1>
      <p className="text-sm text-gray-500 mb-6">
        Pre-bid interest counts — use this to strategize your final bid.
      </p>

      {error && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <p className="text-yellow-800 text-sm">{error}</p>
        </div>
      )}

      {!error && (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Course</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Area</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-700">Credits</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-700">Type</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-700">Interested</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {demand.map((c) => (
                <tr key={c.course_id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{c.course_name}</td>
                  <td className="px-4 py-3 text-gray-600">{c.area?.area_name}</td>
                  <td className="px-4 py-3 text-center text-gray-600">{c.credits}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={c.section_type === 'TWO_SECTION' ? 'badge-green' : 'badge-gray'}>
                      {c.section_type === 'TWO_SECTION' ? '2-Section' : '1-Section'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`font-bold ${c.interested_count > 80 ? 'text-red-600' : c.interested_count > 40 ? 'text-yellow-600' : 'text-green-600'}`}>
                      {c.interested_count}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Layout>
  );
}
