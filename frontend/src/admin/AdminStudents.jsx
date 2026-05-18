import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from '../components/Layout';
import api from '../utils/api';

export default function AdminStudents() {
  const [students, setStudents] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/students')
      .then(({ data }) => { setStudents(data.students); setFiltered(data.students); })
      .catch(() => toast.error('Failed to load students'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let result = students;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter((s) => s.roll_number.toLowerCase().includes(q) || s.name.toLowerCase().includes(q));
    }
    if (sectionFilter) result = result.filter((s) => s.section === sectionFilter);
    setFiltered(result);
  }, [search, sectionFilter, students]);

  if (loading) return <Layout isAdmin><div className="text-center py-20 text-gray-500">Loading…</div></Layout>;

  return (
    <Layout isAdmin>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-gray-900">Students</h1>
        <span className="text-sm text-gray-500">{filtered.length} of {students.length}</span>
      </div>

      <div className="flex gap-3 mb-4">
        <input className="input max-w-xs" placeholder="Search by name or roll no…"
          value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="input w-32" value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)}>
          <option value="">All Sections</option>
          <option value="A">Section A</option>
          <option value="B">Section B</option>
        </select>
      </div>

      <div className="card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-semibold text-gray-700">Roll No.</th>
              <th className="text-left px-4 py-3 font-semibold text-gray-700">Name</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">Sec</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">Points</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">Penalty</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">AI</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">PB</th>
              <th className="text-center px-4 py-3 font-semibold text-gray-700">FB</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((s) => (
              <tr key={s.student_id} className="hover:bg-gray-50">
                <td className="px-4 py-2 font-mono text-xs text-gray-700">{s.roll_number}</td>
                <td className="px-4 py-2 text-gray-900">{s.name}</td>
                <td className="px-4 py-2 text-center text-gray-600">{s.section}</td>
                <td className="px-4 py-2 text-center text-gray-900">{s.base_points - s.penalty_points}</td>
                <td className="px-4 py-2 text-center">
                  {s.penalty_points > 0 ? <span className="badge-red">{s.penalty_points}</span> : <span className="text-gray-400">—</span>}
                </td>
                <td className="px-4 py-2 text-center">{s._count?.area_interest_responses > 0 ? '✓' : '✗'}</td>
                <td className="px-4 py-2 text-center">{s._count?.prebid_responses > 0 ? '✓' : '✗'}</td>
                <td className="px-4 py-2 text-center">{s.final_bid_submitted_at ? '✓' : '✗'}</td>
                <td className="px-4 py-2">
                  <Link to={`/admin/students/${s.student_id}`} className="text-blue-600 hover:underline text-xs">
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
