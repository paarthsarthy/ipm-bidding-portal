import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

const EMPTY_COURSE = {
  course_name: '', area_id: '', credits: 3, course_type: 'ACADEMIC',
  section_type: 'ONE_SECTION', is_mandatory_pair: false, mandatory_pair_group: null,
  min_bid_points: 0, auto_deduct_points: 0, max_seats: 80, is_active: true,
};

export default function AdminCourses() {
  const [courses, setCourses] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_COURSE);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [demandCourse, setDemandCourse] = useState(null);

  async function load() {
    try {
      const [cRes, aRes] = await Promise.all([api.get('/admin/courses'), api.get('/admin/areas')]);
      setCourses(cRes.data.courses);
      setAreas(aRes.data.areas);
    } catch { toast.error('Failed to load'); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editId) {
        await api.patch(`/admin/courses/${editId}`, form);
        toast.success('Course updated');
      } else {
        await api.post('/admin/courses', form);
        toast.success('Course created');
      }
      setShowForm(false);
      setEditId(null);
      setForm(EMPTY_COURSE);
      load();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSaving(false); }
  }

  async function toggleActive(course) {
    try {
      await api.patch(`/admin/courses/${course.course_id}`, { is_active: !course.is_active });
      toast.success(`Course ${course.is_active ? 'deactivated' : 'activated'}`);
      load();
    } catch { toast.error('Failed'); }
  }

  async function viewDemand(courseId) {
    try {
      const { data } = await api.get(`/admin/courses/${courseId}/demand`);
      setDemandCourse(data);
    } catch { toast.error('Failed to load demand'); }
  }

  if (loading) return <Layout isAdmin><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;

  return (
    <Layout isAdmin>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-gray-900">Courses</h1>
        <button className="btn-primary" onClick={() => { setForm(EMPTY_COURSE); setEditId(null); setShowForm(true); }}>
          + Add Course
        </button>
      </div>

      {showForm && (
        <div className="card mb-6">
          <h2 className="font-semibold text-gray-900 mb-4">{editId ? 'Edit Course' : 'New Course'}</h2>
          <form onSubmit={handleSave} className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="label">Course Name</label>
              <input className="input" value={form.course_name}
                onChange={(e) => setForm((f) => ({ ...f, course_name: e.target.value }))} required />
            </div>
            <div>
              <label className="label">Area</label>
              <select className="input" value={form.area_id}
                onChange={(e) => setForm((f) => ({ ...f, area_id: e.target.value }))} required>
                <option value="">Select area…</option>
                {areas.map((a) => <option key={a.area_id} value={a.area_id}>{a.area_name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Credits</label>
              <input className="input" type="number" min="1" max="4" value={form.credits}
                onChange={(e) => setForm((f) => ({ ...f, credits: parseInt(e.target.value) }))} />
            </div>
            <div>
              <label className="label">Type</label>
              <select className="input" value={form.course_type}
                onChange={(e) => setForm((f) => ({ ...f, course_type: e.target.value }))}>
                <option value="ACADEMIC">Academic</option>
                <option value="WORKSHOP">Workshop</option>
              </select>
            </div>
            <div>
              <label className="label">Section Type</label>
              <select className="input" value={form.section_type}
                onChange={(e) => setForm((f) => ({ ...f, section_type: e.target.value }))}>
                <option value="ONE_SECTION">One Section</option>
                <option value="TWO_SECTION">Two Section</option>
              </select>
            </div>
            <div>
              <label className="label">Min Bid Points</label>
              <input className="input" type="number" min="0" value={form.min_bid_points}
                onChange={(e) => setForm((f) => ({ ...f, min_bid_points: parseInt(e.target.value) }))} />
            </div>
            <div>
              <label className="label">Auto-Deduct Points</label>
              <input className="input" type="number" min="0" value={form.auto_deduct_points}
                onChange={(e) => setForm((f) => ({ ...f, auto_deduct_points: parseInt(e.target.value) }))} />
            </div>
            <div>
              <label className="label">Max Seats</label>
              <input className="input" type="number" min="1" value={form.max_seats}
                onChange={(e) => setForm((f) => ({ ...f, max_seats: parseInt(e.target.value) }))} />
            </div>
            <div className="col-span-2 flex gap-3">
              <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save'}</button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {demandCourse && (
        <div className="card mb-6 bg-blue-50 border-blue-200">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold text-blue-900">Demand: {demandCourse.demand_count} interested</h2>
            <button onClick={() => setDemandCourse(null)} className="text-blue-600 text-sm">Close</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {demandCourse.interested_students.map((s) => (
              <span key={s.student_id} className="badge-gray text-xs">{s.roll_number} {s.name}</span>
            ))}
          </div>
        </div>
      )}

      <div className="card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-gray-700">Course</th>
              <th className="text-left px-4 py-3 font-semibold text-gray-700">Area</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">Cr</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">Type</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">Min Bid</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">Seats</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {courses.map((c) => (
              <tr key={c.course_id} className={`hover:bg-gray-50 ${!c.is_active ? 'opacity-50' : ''}`}>
                <td className="px-4 py-2 font-medium text-gray-900">{c.course_name}</td>
                <td className="px-4 py-2 text-gray-600 text-xs">{c.area?.area_name}</td>
                <td className="px-4 py-2 text-center">{c.credits}</td>
                <td className="px-4 py-2 text-center"><span className="badge-gray text-xs">{c.section_type}</span></td>
                <td className="px-4 py-2 text-center text-gray-600">{c.min_bid_points}</td>
                <td className="px-4 py-2 text-center text-gray-600">{c.max_seats}</td>
                <td className="px-4 py-2 text-center">
                  <span className={c.is_active ? 'badge-green' : 'badge-red'}>{c.is_active ? 'Active' : 'Inactive'}</span>
                </td>
                <td className="px-4 py-2 flex gap-2">
                  <button onClick={() => { setForm(c); setEditId(c.course_id); setShowForm(true); }}
                    className="text-blue-600 hover:underline text-xs">Edit</button>
                  <button onClick={() => viewDemand(c.course_id)} className="text-gray-600 hover:underline text-xs">Demand</button>
                  <button onClick={() => toggleActive(c)}
                    className={`text-xs hover:underline ${c.is_active ? 'text-red-600' : 'text-green-600'}`}>
                    {c.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
