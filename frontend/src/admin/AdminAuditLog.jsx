import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function AdminAuditLog() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ actor_type: '', action: '', from: '', to: '' });

  async function load() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.actor_type) params.set('actor_type', filters.actor_type);
      if (filters.action) params.set('action', filters.action);
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      const { data } = await api.get(`/admin/audit-log?${params.toString()}`);
      setLogs(data.logs);
    } catch { toast.error('Failed to load audit log'); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  function handleExport() {
    window.open(`${import.meta.env.VITE_API_URL || ''}/api/admin/export/audit-log`, '_blank');
  }

  return (
    <Layout isAdmin>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-gray-900">Audit Log</h1>
        <button className="btn-secondary text-sm" onClick={handleExport}>Export CSV</button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <select className="input w-36" value={filters.actor_type}
          onChange={(e) => setFilters((f) => ({ ...f, actor_type: e.target.value }))}>
          <option value="">All Actors</option>
          <option value="STUDENT">Student</option>
          <option value="ADMIN">Admin</option>
        </select>
        <input className="input w-48" placeholder="Filter by action…" value={filters.action}
          onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value }))} />
        <input className="input w-44" type="datetime-local" value={filters.from}
          onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))} />
        <input className="input w-44" type="datetime-local" value={filters.to}
          onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))} />
        <button className="btn-primary" onClick={load}>Apply</button>
        <button className="btn-secondary" onClick={() => { setFilters({ actor_type: '', action: '', from: '', to: '' }); }}>Clear</button>
      </div>

      {loading ? (
        <div className="text-center py-20 text-gray-500">Loading…</div>
      ) : (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-xs">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Timestamp</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Actor</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Action</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">IP</th>
                <th className="text-left px-4 py-3 font-semibold text-gray-700">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {logs.map((log) => (
                <tr key={log.log_id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 text-gray-600 whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-4 py-2">
                    <span className={log.actor_type === 'ADMIN' ? 'badge-yellow' : 'badge-gray'}>
                      {log.actor_type}
                    </span>
                  </td>
                  <td className="px-4 py-2 font-mono text-gray-800">{log.action}</td>
                  <td className="px-4 py-2 text-gray-500">{log.ip_address}</td>
                  <td className="px-4 py-2 text-gray-500 max-w-xs truncate">
                    {JSON.stringify(log.metadata)}
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr><td colSpan={5} className="text-center py-8 text-gray-400">No log entries found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </Layout>
  );
}
