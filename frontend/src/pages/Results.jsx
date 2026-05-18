import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function Results() {
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/student/allocation')
      .then(({ data }) => setAllocations(data.allocations))
      .catch((err) => setError(err.response?.data?.error || 'Failed to load results'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Layout><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;

  if (error) {
    return (
      <Layout>
        <div className="max-w-lg">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Allocation Results</h1>
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-5 text-center">
            <p className="text-yellow-800 font-medium">Results Not Yet Published</p>
            <p className="text-yellow-700 text-sm mt-1">
              Check back after the admin publishes allocation results.
            </p>
          </div>
        </div>
      </Layout>
    );
  }

  const allocated = allocations.filter((a) => a.status === 'ALLOCATED');
  const makeup = allocations.filter((a) => a.status === 'MAKEUP_ROUND');
  const totalCredits = allocated.reduce((s, a) => s + a.course.credits, 0);

  return (
    <Layout>
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold text-gray-900 mb-1">Allocation Results</h1>
        <p className="text-sm text-gray-500 mb-6">Your final course allocation for Term 7.</p>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="card text-center">
            <p className="text-xs text-gray-500">Courses Allocated</p>
            <p className="text-3xl font-bold text-green-600 mt-1">{allocated.length}</p>
          </div>
          <div className="card text-center">
            <p className="text-xs text-gray-500">Total Credits</p>
            <p className="text-3xl font-bold text-blue-700 mt-1">{totalCredits}</p>
          </div>
        </div>

        <h2 className="font-semibold text-gray-900 mb-3">Allocated Courses</h2>
        <div className="card mb-5">
          {allocated.length === 0 && <p className="text-gray-500 text-sm text-center py-4">No courses allocated.</p>}
          <div className="space-y-3">
            {allocated.map((a) => (
              <div key={a.allocation_id} className="flex items-center justify-between border-b border-gray-100 pb-3 last:border-0 last:pb-0">
                <div>
                  <p className="font-medium text-gray-900">{a.course.course_name}</p>
                  <p className="text-xs text-gray-500">{a.course.area?.area_name} · {a.course.credits} credits</p>
                </div>
                <span className="badge-green">Allocated</span>
              </div>
            ))}
          </div>
        </div>

        {makeup.length > 0 && (
          <>
            <h2 className="font-semibold text-gray-900 mb-3">Makeup Round</h2>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
              <p className="text-amber-800 font-medium text-sm mb-2">
                The following courses were cancelled (below minimum enrollment). You are in the makeup round.
              </p>
              {makeup.map((a) => (
                <div key={a.allocation_id} className="flex items-center justify-between py-1">
                  <p className="text-sm text-amber-900">{a.course.course_name}</p>
                  <span className="badge-yellow">Makeup Round</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
