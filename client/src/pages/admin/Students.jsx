import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { downloadExcelTemplate, parseExcelFile } from '../../utils/excel';

export default function Students() {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [filterClass, setFilterClass] = useState('');
  const [form, setForm] = useState({ studentId: '', className: '', name: '', phone: '', address: '', password: '' });
  const [promote, setPromote] = useState({ fromClass: '', toClass: '' });
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [notice, setNotice] = useState(null);

  const loadData = async () => {
    const [studs, cls] = await Promise.all([
      apiRequest(`/admin/students${filterClass ? `?className=${encodeURIComponent(filterClass)}` : ''}`),
      apiRequest('/admin/classes'),
    ]);
    setStudents(studs);
    setClasses(cls);
  };

  useEffect(() => {
    loadData().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, [filterClass]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setNotice(null);
    try {
      await apiRequest('/admin/students', { method: 'POST', body: form });
      setForm({ studentId: '', className: '', name: '', phone: '', address: '', password: '' });
      setNotice({ type: 'success', text: 'Student enrolled successfully.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleBulkUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseExcelFile(file);
      const res = await apiRequest('/admin/students/bulk', { method: 'POST', body: { rows } });
      setNotice({ type: 'success', text: `Bulk import complete: ${res.inserted} added, ${res.skipped} skipped.` });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
    e.target.value = '';
  };

  const handlePromote = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/admin/students/promote', { method: 'POST', body: promote });
      setNotice({
        type: 'success',
        text: `Promoted ${res.promotedCount} student(s) from ${res.fromClass} to ${res.toClass}.`,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleSaveEdit = async (id) => {
    try {
      await apiRequest(`/admin/students/${id}`, { method: 'PUT', body: editForm });
      setEditingId(null);
      setNotice({ type: 'success', text: 'Student updated.' });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async (id) => {
    await apiRequest(`/admin/students/${id}`, { method: 'DELETE' });
    setNotice({ type: 'info', text: 'Student removed.' });
    await loadData();
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Students</h1>
          <p className="ui-page-subtitle">Manage enrollments, bulk Excel upload, inline edits, and 1-click class promotion.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            onClick={() =>
              downloadExcelTemplate('students_template.xlsx', [
                { StudentID: 'S-2001', ClassName: 'Grade 10-A', Name: 'Riya Deshpande', Phone: '9820088801', Address: 'IC Colony, Borivali West, Mumbai', Password: 'pass123' },
              ])
            }
          >
            <Download size={15} /> Template (.xlsx)
          </button>
          <label className="ui-btn ui-btn-tinted" style={{ cursor: 'pointer' }}>
            <Upload size={15} /> Bulk Excel Import
            <input type="file" accept=".xlsx,.xls,.csv" hidden onChange={handleBulkUpload} />
          </label>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <div className="ui-grid-2" style={{ marginBottom: 20 }}>
        <section className="ui-card">
          <h2 className="ui-section-title" style={{ marginBottom: 14 }}>Enroll New Student</h2>
          <form onSubmit={handleCreate} className="ui-grid-2">
            <input className="ui-input" placeholder="StudentID (e.g. S-1010)" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} required />
            <input className="ui-input" list="class-options" placeholder="ClassName (e.g. Grade 10-A)" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} required />
            <input className="ui-input" placeholder="Student Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input className="ui-input" placeholder="Parent / Student Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            <input className="ui-input" placeholder="Home Address (for OSM routing)" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <input className="ui-input" type="password" placeholder="Portal Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            <button type="submit" className="ui-btn ui-btn-primary">
              <Plus size={16} /> Add Student
            </button>
          </form>
          <datalist id="class-options">
            {classes.map((c) => <option key={c._id} value={c.className} />)}
          </datalist>
        </section>

        <section className="ui-card">
          <h2 className="ui-section-title" style={{ marginBottom: 6 }}>1-Click Class Promotion</h2>
          <p className="ui-muted" style={{ marginBottom: 14 }}>
            Move all students from a graduating class to the next grade level in one pass.
          </p>
          <form onSubmit={handlePromote} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="ui-grid-2">
              <select className="ui-select" value={promote.fromClass} onChange={(e) => setPromote({ ...promote, fromClass: e.target.value })} required>
                <option value="">From Class...</option>
                {classes.map((c) => <option key={c._id} value={c.className}>{c.className}</option>)}
              </select>
              <input className="ui-input" list="class-options" placeholder="To Class (e.g. Grade 11-A)" value={promote.toClass} onChange={(e) => setPromote({ ...promote, toClass: e.target.value })} required />
            </div>
            <button type="submit" className="ui-btn ui-btn-tinted">
              <ArrowUpRight size={16} /> Promote Entire Class
            </button>
          </form>
        </section>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <span className="ui-muted">{students.length} student record(s)</span>
        <select className="ui-select" style={{ width: 220 }} value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>
          <option value="">All Classes</option>
          {classes.map((c) => <option key={c._id} value={c.className}>{c.className}</option>)}
        </select>
      </div>

      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>Student ID</th>
              <th>Name</th>
              <th>Class</th>
              <th>Phone</th>
              <th>Home Address</th>
              <th style={{ width: 150 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {students.map((s) => {
              const isEdit = editingId === s._id;
              return (
                <tr key={s._id}>
                  <td>{isEdit ? <input className="ui-input" value={editForm.studentId} onChange={(e) => setEditForm({ ...editForm, studentId: e.target.value })} /> : <span className="ui-badge ui-badge-gray">{s.studentId}</span>}</td>
                  <td>{isEdit ? <input className="ui-input" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /> : <strong>{s.name}</strong>}</td>
                  <td>{isEdit ? <input className="ui-input" value={editForm.className} onChange={(e) => setEditForm({ ...editForm, className: e.target.value })} /> : <span className="ui-badge ui-badge-purple">{s.className}</span>}</td>
                  <td className="tabular-nums">{isEdit ? <input className="ui-input" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} /> : s.phone}</td>
                  <td>{isEdit ? <input className="ui-input" value={editForm.address || ''} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} /> : <span className="ui-muted">{s.address || '—'}</span>}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {isEdit ? (
                        <>
                          <button type="button" className="ui-btn ui-btn-success ui-btn-sm" onClick={() => handleSaveEdit(s._id)}><Check size={14} /></button>
                          <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => setEditingId(null)}><X size={14} /></button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => { setEditingId(s._id); setEditForm({ studentId: s.studentId, name: s.name, className: s.className, phone: s.phone, address: s.address || '' }); }}><Pencil size={14} /></button>
                          <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => handleDelete(s._id)}><Trash2 size={14} /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
