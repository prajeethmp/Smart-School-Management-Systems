import React, { useEffect, useState } from 'react';
import { Link2, Trash2 } from 'lucide-react';
import { apiRequest } from '../../services/api';

export default function Assign() {
  const [assignments, setAssignments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [form, setForm] = useState({ teacherId: '', className: '', subject: '' });
  const [notice, setNotice] = useState(null);

  const loadAll = async () => {
    const [a, t, c] = await Promise.all([
      apiRequest('/admin/assignments'),
      apiRequest('/admin/teachers'),
      apiRequest('/admin/classes'),
    ]);
    setAssignments(a);
    setTeachers(t);
    setClasses(c);
  };

  useEffect(() => {
    loadAll().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  const selectedClassObj = classes.find((c) => c.className === form.className);
  const classSubjects = selectedClassObj?.subjects || [];

  const handleAssign = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/assignments', { method: 'POST', body: form });
      setNotice({ type: 'success', text: 'Teacher assigned to class & subject.' });
      await loadAll();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleRemove = async (id) => {
    await apiRequest(`/admin/assignments/${id}`, { method: 'DELETE' });
    setNotice({ type: 'info', text: 'Assignment removed.' });
    await loadAll();
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Assign Faculty</h1>
          <p className="ui-page-subtitle">Map teachers to classes and subjects for clash-free timetabling.</p>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <section className="ui-card" style={{ marginBottom: 20 }}>
        <h2 className="ui-section-title" style={{ marginBottom: 14 }}>Create Assignment</h2>
        <form onSubmit={handleAssign} className="ui-grid-4">
          <select className="ui-select" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })} required>
            <option value="">Select Teacher...</option>
            {teachers.map((t) => (
              <option key={t._id} value={t._id}>{t.name} ({t.subject})</option>
            ))}
          </select>

          <select className="ui-select" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value, subject: '' })} required>
            <option value="">Select Class...</option>
            {classes.map((c) => (
              <option key={c._id} value={c.className}>{c.className}</option>
            ))}
          </select>

          <input
            className="ui-input"
            list="assign-sub-list"
            placeholder="Subject"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            required
          />
          <datalist id="assign-sub-list">
            {classSubjects.map((s) => <option key={s} value={s} />)}
          </datalist>

          <button type="submit" className="ui-btn ui-btn-primary">
            <Link2 size={16} /> Assign Teacher
          </button>
        </form>
      </section>

      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>Class</th>
              <th>Subject</th>
              <th>Assigned Faculty</th>
              <th style={{ width: 110 }}>Unassign</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((a) => (
              <tr key={a._id}>
                <td><strong>{a.className}</strong></td>
                <td><span className="ui-badge ui-badge-blue">{a.subject}</span></td>
                <td>{a.teacher?.name || 'Teacher'} <span className="ui-muted">({a.teacher?.teacherId})</span></td>
                <td>
                  <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => handleRemove(a._id)}>
                    <Trash2 size={14} /> Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
