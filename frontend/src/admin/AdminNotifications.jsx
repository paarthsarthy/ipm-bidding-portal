import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function AdminNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', body: '', target: 'ALL', student_id: '' });
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(null);
  const [confirmSend, setConfirmSend] = useState(null);

  async function load() {
    try {
      const { data } = await api.get('/admin/notifications');
      setNotifications(data.notifications);
    } catch { toast.error('Failed to load notifications'); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function handleDraft(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/admin/notifications', form);
      toast.success('Notification drafted (not sent)');
      setShowForm(false);
      setForm({ title: '', body: '', target: 'ALL', student_id: '' });
      load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSaving(false); }
  }

  // CRITICAL: The only way to send a notification is by clicking this button.
  // No notification is EVER sent automatically by the system.
  async function handleSend(id) {
    if (confirmSend !== id) { setConfirmSend(id); return; }
    setConfirmSend(null);
    setSending(id);
    try {
      await api.post(`/admin/notifications/${id}/send`);
      toast.success('Notification sent');
      load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed to send'); }
    finally { setSending(null); }
  }

  if (loading) return <Layout isAdmin><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;

  return (
    <Layout isAdmin>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
        <button className="btn-primary" onClick={() => setShowForm(true)}>+ Draft Notification</button>
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-5 text-sm text-blue-800">
        Notifications are <strong>NEVER sent automatically</strong>. Every notification requires you to explicitly click <strong>Send</strong>.
      </div>

      {showForm && (
        <div className="card mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">Draft New Notification</h2>
          <form onSubmit={handleDraft} className="space-y-4">
            <div>
              <label className="label">Title</label>
              <input className="input" value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} required />
            </div>
            <div>
              <label className="label">Body</label>
              <textarea className="input min-h-24" value={form.body}
                onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))} required />
            </div>
            <div className="flex gap-4">
              <div>
                <label className="label">Target</label>
                <select className="input" value={form.target}
                  onChange={(e) => setForm((f) => ({ ...f, target: e.target.value }))}>
                  <option value="ALL">All Students</option>
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="GROUP">Group</option>
                </select>
              </div>
              {form.target === 'INDIVIDUAL' && (
                <div className="flex-1">
                  <label className="label">Student ID</label>
                  <input className="input" value={form.student_id}
                    onChange={(e) => setForm((f) => ({ ...f, student_id: e.target.value }))}
                    placeholder="Student UUID" />
                </div>
              )}
            </div>
            <div className="flex gap-3">
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Drafting…' : 'Save Draft'}</button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-3">
        {notifications.map((n) => (
          <div key={n.notification_id} className={`card ${n.sent_at ? 'border-green-200 bg-green-50' : ''}`}>
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-gray-900">{n.title}</h3>
                  <span className={n.sent_at ? 'badge-green' : 'badge-yellow'}>
                    {n.sent_at ? 'Sent' : 'Draft'}
                  </span>
                  <span className="badge-gray text-xs">{n.target}</span>
                </div>
                <p className="text-sm text-gray-600 mt-1 whitespace-pre-wrap">{n.body}</p>
                <div className="text-xs text-gray-400 mt-2 flex gap-4">
                  <span>Drafted: {new Date(n.created_at).toLocaleString()}</span>
                  {n.sent_at && (
                    <>
                      <span>Sent: {new Date(n.sent_at).toLocaleString()}</span>
                      <span>By: {n.sent_by?.name}</span>
                    </>
                  )}
                </div>
              </div>
              {!n.sent_at && (
                <button
                  onClick={() => handleSend(n.notification_id)}
                  disabled={sending === n.notification_id}
                  className={`btn-primary ml-4 shrink-0 ${confirmSend === n.notification_id ? 'bg-red-600 hover:bg-red-700 animate-pulse' : ''}`}
                >
                  {sending === n.notification_id ? 'Sending…' :
                    confirmSend === n.notification_id ? 'Confirm Send?' : 'Send'}
                </button>
              )}
            </div>
          </div>
        ))}
        {notifications.length === 0 && (
          <p className="text-center text-gray-500 py-12">No notifications yet.</p>
        )}
      </div>
    </Layout>
  );
}
