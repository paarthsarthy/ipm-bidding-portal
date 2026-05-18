import React, { useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function AdminAllocate() {
  const [preview, setPreview] = useState(null);
  const [running, setRunning] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [publishing, setPublishing] = useState(false);

  async function runPreview() {
    setRunning(true);
    try {
      const { data } = await api.post('/admin/allocate/preview');
      setPreview(data.preview);
      toast.success('Preview generated — review before confirming');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to run preview');
    } finally { setRunning(false); }
  }

  async function confirmAllocation() {
    if (!confirming) { setConfirming(true); return; }
    setConfirming(false);
    setRunning(true);
    try {
      await api.post('/admin/allocate/confirm');
      toast.success('Allocation confirmed and written to database');
      setConfirmed(true);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to confirm');
    } finally { setRunning(false); }
  }

  async function publishResults() {
    setPublishing(true);
    try {
      await api.post('/admin/allocations/publish');
      toast.success('Results published to students');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to publish');
    } finally { setPublishing(false); }
  }

  return (
    <Layout isAdmin>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Allocation Engine</h1>
      <p className="text-sm text-gray-500 mb-6">Only available after Final Bidding is closed.</p>

      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
        <p className="text-amber-800 text-sm">
          <strong>Step 1:</strong> Run Preview to see results without writing to DB.<br />
          <strong>Step 2:</strong> Review carefully.<br />
          <strong>Step 3:</strong> Confirm Allocation — this writes to the database and cannot be undone.
        </p>
      </div>

      <div className="flex gap-3 mb-8">
        <button className="btn-primary" onClick={runPreview} disabled={running || confirmed}>
          {running ? 'Running…' : 'Run Preview'}
        </button>
        {preview && !confirmed && (
          <button
            className={`btn-danger ${confirming ? 'animate-pulse' : ''}`}
            onClick={confirmAllocation}
            disabled={running}
          >
            {confirming ? 'Click again to confirm (cannot undo)' : 'Confirm Allocation'}
          </button>
        )}
        {confirmed && (
          <button className="btn-primary" onClick={publishResults} disabled={publishing}>
            {publishing ? 'Publishing…' : 'Publish Results to Students'}
          </button>
        )}
      </div>

      {preview && (
        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-4 gap-4">
            {[
              { label: 'Allocated', value: preview.summary.allocated, color: 'text-green-600' },
              { label: 'Rejected', value: preview.summary.rejected, color: 'text-red-600' },
              { label: 'Makeup Round', value: preview.summary.makeup_round, color: 'text-yellow-600' },
              { label: 'Cancelled Courses', value: preview.summary.cancelled_courses, color: 'text-red-600' },
            ].map(({ label, value, color }) => (
              <div key={label} className="card text-center">
                <p className="text-xs text-gray-500">{label}</p>
                <p className={`text-3xl font-bold mt-1 ${color}`}>{value}</p>
              </div>
            ))}
          </div>

          {/* Cancelled courses */}
          {preview.cancelled_courses?.length > 0 && (
            <div className="card bg-red-50 border-red-200">
              <h3 className="font-semibold text-red-900 mb-2">Cancelled Courses ({preview.cancelled_courses.length})</h3>
              <p className="text-xs text-red-700">These courses did not meet minimum enrollment threshold.</p>
              <ul className="mt-2 space-y-1">
                {preview.cancelled_courses.map((id) => (
                  <li key={id} className="text-sm text-red-800 font-mono">{id}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Allocation table */}
          <div className="card overflow-hidden p-0">
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
              <h3 className="font-semibold text-gray-900 text-sm">Allocation Results ({preview.allocations?.length} records)</h3>
            </div>
            <div className="max-h-96 overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="text-left px-4 py-2 font-semibold text-gray-700">Student</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-700">Course</th>
                    <th className="text-center px-4 py-2 font-semibold text-gray-700">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {preview.allocations?.map((a, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-4 py-1.5 font-mono text-xs text-gray-700">{a.student_id.slice(0, 8)}…</td>
                      <td className="px-4 py-1.5 text-gray-800 text-xs">{a.course_id.slice(0, 8)}…</td>
                      <td className="px-4 py-1.5 text-center">
                        <span className={`badge-${a.status === 'ALLOCATED' ? 'green' : a.status === 'MAKEUP_ROUND' ? 'yellow' : 'red'} text-xs`}>
                          {a.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
