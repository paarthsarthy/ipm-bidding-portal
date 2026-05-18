import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

const FIELD_META = [
  { key: 'min_credits', label: 'Minimum Credits', desc: 'Minimum credits a student must select' },
  { key: 'max_credits', label: 'Maximum Credits', desc: 'Maximum credits a student can select' },
  { key: 'points_per_credit', label: 'Points per Credit', desc: 'Used to compute base allocation' },
  { key: 'base_points', label: 'Base Points', desc: 'Auto-computed: min_credits × points_per_credit' },
  { key: 'workshop_credit_cap', label: 'Workshop Credit Cap', desc: 'Max workshop credits per student' },
  { key: 'thesis_credit_deduction', label: 'Thesis Credit Deduction', desc: 'Credits consumed if thesis opted' },
  { key: 'thesis_point_deduction', label: 'Thesis Point Deduction', desc: 'Points deducted if thesis opted' },
  { key: 'cis_credit_deduction', label: 'CIS Credit Deduction', desc: 'Credits consumed if CIS opted' },
  { key: 'cis_point_deduction', label: 'CIS Point Deduction', desc: 'Points deducted if CIS opted' },
  { key: 'area_interest_penalty', label: 'Area Interest Penalty', desc: 'Points deducted for missing area form' },
  { key: 'prebid_penalty', label: 'Pre-Bid Penalty', desc: 'Points deducted for missing pre-bid form' },
  { key: 'min_enrollment_pct', label: 'Min Enrollment %', desc: '% of batch needed to float a course' },
];

export default function AdminHyperparameters() {
  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    api.get('/admin/hyperparameters')
      .then(({ data }) => { setOriginal(data.hyperparameters); setForm({ ...data.hyperparameters }); })
      .catch(() => toast.error('Failed to load'))
      .finally(() => setLoading(false));
  }, []);

  function getChanges() {
    if (!original || !form) return [];
    return FIELD_META.filter((f) => form[f.key] !== original[f.key])
      .map((f) => ({ label: f.label, from: original[f.key], to: form[f.key] }));
  }

  async function handleSave() {
    setSaving(true);
    setConfirm(false);
    try {
      const changes = {};
      for (const f of FIELD_META) {
        if (form[f.key] !== original[f.key]) changes[f.key] = form[f.key];
      }
      await api.patch('/admin/hyperparameters', changes);
      setOriginal({ ...form });
      toast.success('Hyperparameters saved');
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSaving(false); }
  }

  if (loading) return <Layout isAdmin><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;

  const changes = getChanges();

  return (
    <Layout isAdmin>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Hyperparameters</h1>
      <p className="text-sm text-gray-500 mb-6">All business logic reads from these values. Changes take effect immediately.</p>

      {changes.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-5">
          <p className="text-amber-800 text-sm font-medium mb-2">Unsaved changes:</p>
          <ul className="space-y-1">
            {changes.map((c) => (
              <li key={c.label} className="text-amber-700 text-sm">
                {c.label}: {c.from} → <strong>{c.to}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="card mb-6">
        <div className="grid grid-cols-2 gap-5">
          {FIELD_META.map(({ key, label, desc }) => (
            <div key={key}>
              <label className="label">{label}</label>
              <input
                className="input"
                type="number"
                value={form[key] ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, [key]: parseInt(e.target.value, 10) }))}
              />
              <p className="text-xs text-gray-400 mt-1">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      {!confirm ? (
        <button className="btn-primary" onClick={() => setConfirm(true)} disabled={changes.length === 0}>
          Save Changes ({changes.length})
        </button>
      ) : (
        <div className="flex gap-3 items-center">
          <span className="text-sm text-gray-700">Confirm saving {changes.length} change(s)?</span>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Confirm'}</button>
          <button className="btn-secondary" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      )}
    </Layout>
  );
}
