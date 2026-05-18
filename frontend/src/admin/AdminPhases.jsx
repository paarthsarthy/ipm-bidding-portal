import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function AdminPhases() {
  const [phases, setPhases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(null); // phase_id being confirmed

  useEffect(() => { load(); }, []);

  async function load() {
    try {
      const { data } = await api.get('/admin/phases');
      setPhases(data.phases);
    } catch { toast.error('Failed to load phases'); }
    finally { setLoading(false); }
  }

  async function toggle(phase, action) {
    if (confirming !== `${phase.phase_id}-${action}`) {
      setConfirming(`${phase.phase_id}-${action}`);
      return;
    }
    setConfirming(null);
    try {
      const url = action === 'open' ? `/admin/phases/${phase.phase_id}/open` : `/admin/phases/${phase.phase_id}/close`;
      await api.patch(url);
      toast.success(`${phase.phase_name} ${action === 'open' ? 'opened' : 'closed'}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed');
    }
  }

  const LABELS = { AREA_INTEREST: 'Area Interest', PRE_BIDDING: 'Pre-Bidding', FINAL_BIDDING: 'Final Bidding' };

  if (loading) return <Layout isAdmin><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;

  return (
    <Layout isAdmin>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Phase Control</h1>
      <p className="text-sm text-gray-500 mb-6">Only one phase may be open at a time.</p>

      <div className="space-y-4">
        {phases.map((p) => (
          <div key={p.phase_id} className="card flex items-start justify-between">
            <div>
              <h2 className="font-semibold text-gray-900 text-lg">{LABELS[p.phase_name]}</h2>
              <div className="mt-1 flex gap-3 text-xs text-gray-500">
                {p.opened_at && <span>Opened: {new Date(p.opened_at).toLocaleString()}</span>}
                {p.closed_at && <span>Closed: {new Date(p.closed_at).toLocaleString()}</span>}
              </div>
              {p.admin_note && <p className="text-xs text-gray-500 mt-1 italic">{p.admin_note}</p>}
            </div>
            <div className="flex items-center gap-3">
              <span className={p.is_open ? 'badge-green' : 'badge-gray'}>
                {p.is_open ? 'Open' : 'Closed'}
              </span>
              {p.is_open ? (
                <button
                  className={`btn-danger text-sm ${confirming === `${p.phase_id}-close` ? 'animate-pulse' : ''}`}
                  onClick={() => toggle(p, 'close')}
                >
                  {confirming === `${p.phase_id}-close` ? 'Click again to confirm close' : 'Close Phase'}
                </button>
              ) : (
                <button
                  className={`btn-primary text-sm ${confirming === `${p.phase_id}-open` ? 'animate-pulse' : ''}`}
                  onClick={() => toggle(p, 'open')}
                >
                  {confirming === `${p.phase_id}-open` ? 'Click again to confirm open' : 'Open Phase'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </Layout>
  );
}
