import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function AdminResponses() {
  const [tab, setTab] = useState('area-interest');
  const [data, setData] = useState({ 'area-interest': null, prebid: null, 'final-bid': null });
  const [loading, setLoading] = useState(false);

  async function loadTab(t) {
    if (data[t]) return;
    setLoading(true);
    try {
      const endpoints = {
        'area-interest': '/admin/responses/area-interest',
        'prebid': '/admin/responses/prebid',
        'final-bid': '/admin/responses/final-bid',
      };
      const { data: d } = await api.get(endpoints[t]);
      setData((prev) => ({ ...prev, [t]: d }));
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }

  useEffect(() => { loadTab(tab); }, [tab]);

  function exportCSV(type) {
    window.open(`${import.meta.env.VITE_API_URL || ''}/api/admin/export/${type}`, '_blank');
  }

  const tabs = [
    { id: 'area-interest', label: 'Area Interest' },
    { id: 'prebid', label: 'Pre-Bid' },
    { id: 'final-bid', label: 'Final Bid' },
  ];

  return (
    <Layout isAdmin>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-gray-900">Responses</h1>
        <button className="btn-secondary text-sm"
          onClick={() => exportCSV(tab === 'area-interest' ? 'area-interest' : tab === 'prebid' ? 'prebid' : 'finalbid')}>
          Export CSV
        </button>
      </div>

      <div className="flex gap-1 border-b border-gray-200 mb-5">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {loading && <div className="text-center py-12 text-gray-500">Loading…</div>}

      {!loading && tab === 'area-interest' && data['area-interest'] && (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Roll No.</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Name</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Area</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-700">Rank</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data['area-interest'].responses.map((r) => (
                <tr key={r.response_id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 font-mono text-xs">{r.student?.roll_number}</td>
                  <td className="px-4 py-2 text-gray-800">{r.student?.name}</td>
                  <td className="px-4 py-2 text-gray-700">{r.area?.area_name}</td>
                  <td className="px-4 py-2 text-center font-bold text-gray-900">{r.rank}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'prebid' && data['prebid'] && (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Roll No.</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Course</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-700">Interested</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data['prebid'].responses.map((r) => (
                <tr key={r.response_id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 font-mono text-xs">{r.student?.roll_number}</td>
                  <td className="px-4 py-2 text-gray-800">{r.course?.course_name}</td>
                  <td className="px-4 py-2 text-center">{r.is_interested ? '✓' : '✗'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'final-bid' && data['final-bid'] && (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Roll No.</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Course</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-700">Bid Points</th>
                <th className="text-center px-4 py-3 font-semibold text-gray-700">Auto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data['final-bid'].responses.map((r) => (
                <tr key={r.response_id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 font-mono text-xs">{r.student?.roll_number}</td>
                  <td className="px-4 py-2 text-gray-800">{r.course?.course_name}</td>
                  <td className="px-4 py-2 text-center font-bold text-gray-900">{r.bid_points}</td>
                  <td className="px-4 py-2 text-center">{r.is_auto_deduct ? '✓' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Layout>
  );
}
