import React, { useEffect, useState } from 'react';
import { Check, Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { downloadExcelTemplate, parseExcelFile } from '../../utils/excel';

export default function Teachers() {
  const [teachers, setTeachers] = useState([]);
  const [form, setForm] = useState({ teacherId: '', name: '', phone: '', subject: '', password: '' });
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [notice, setNotice] = useState(null);

  const loadTeachers = async () => {
    const data = await apiRequest('/admin/teachers');
    setTeachers(data);
  };

  useEffect(() => {
    loadTeachers().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setNotice(null);
    try {
      await apiRequest('/admin/teachers', { method: 'POST', body: form });
      setForm({ teacherId: '', name: '', phone: '', subject: '', password: '' });
      setNotice({ type: 'success', text: 'Teacher added successfully.' });
      await loadTeachers();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleBulkUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseExcelFile(file);
      const res = await apiRequest('/admin/teachers/bulk', { method: 'POST', body: { rows } });
      setNotice({ type: 'success', text: `Bulk import complete: ${res.inserted} added, ${res.skipped} skipped.` });
      await loadTeachers();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
    e.target.value = '';
  };

  const handleSaveEdit = async (id) => {
    try {
      await apiRequest(`/admin/teachers/${id}`, { method: 'PUT', body: editForm });
      setEditingId(null);
      setNotice({ type: 'success', text: 'Teacher record updated.' });
      await loadTeachers();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiRequest(`/admin/teachers/${id}`, { method: 'DELETE' });
      setNotice({ type: 'info', text: 'Teacher deleted and assignments/timetable cleaned up.' });
      await loadTeachers();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Teachers</h1>
          <p className="ui-page-subtitle">Create, edit inline, remove, or bulk-import faculty via Excel.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            onClick={() =>
              downloadExcelTemplate('teachers_template.xlsx', [
                { TeacherID: 'T-201', Name: 'Dr. Meera Nair', Phone: '9820055551', Subject: 'Mathematics', Password: 'pass123' },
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

      {notice && (
        <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>
          {notice.text}
        </div>
      )}

      <section className="ui-card" style={{ marginBottom: 20 }}>
        <h2 className="ui-section-title" style={{ marginBottom: 14 }}>Add New Faculty Member</h2>
        <form onSubmit={handleCreate} className="ui-grid-3">
          <input
            className="ui-input"
            placeholder="TeacherID (e.g. T-107)"
            value={form.teacherId}
            onChange={(e) => setForm({ ...form, teacherId: e.target.value })}
            required
          />
          <input
            className="ui-input"
            placeholder="Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <input
            className="ui-input"
            placeholder="Phone Number"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            required
          />
          <input
            className="ui-input"
            placeholder="Primary Subject"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
            required
          />
          <input
            className="ui-input"
            type="password"
            placeholder="Portal Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
          <button type="submit" className="ui-btn ui-btn-primary">
            <Plus size={16} /> Add Teacher
          </button>
        </form>
      </section>

      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>Teacher ID</th>
              <th>Name</th>
              <th>Phone</th>
              <th>Subject</th>
              <th style={{ width: 150 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {teachers.map((t) => {
              const isEdit = editingId === t._id;
              return (
                <tr key={t._id}>
                  <td>
                    {isEdit ? (
                      <input
                        className="ui-input"
                        value={editForm.teacherId}
                        onChange={(e) => setEditForm({ ...editForm, teacherId: e.target.value })}
                      />
                    ) : (
                      <span className="ui-badge ui-badge-gray">{t.teacherId}</span>
                    )}
                  </td>
                  <td>
                    {isEdit ? (
                      <input
                        className="ui-input"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      />
                    ) : (
                      <strong>{t.name}</strong>
                    )}
                  </td>
                  <td className="tabular-nums">
                    {isEdit ? (
                      <input
                        className="ui-input"
                        value={editForm.phone}
                        onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                      />
                    ) : (
                      t.phone
                    )}
                  </td>
                  <td>
                    {isEdit ? (
                      <input
                        className="ui-input"
                        value={editForm.subject}
                        onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })}
                      />
                    ) : (
                      <span className="ui-badge ui-badge-blue">{t.subject}</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {isEdit ? (
                        <>
                          <button type="button" className="ui-btn ui-btn-success ui-btn-sm" onClick={() => handleSaveEdit(t._id)}>
                            <Check size={14} />
                          </button>
                          <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => setEditingId(null)}>
                            <X size={14} />
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="ui-btn ui-btn-secondary ui-btn-sm"
                            onClick={() => {
                              setEditingId(t._id);
                              setEditForm({ teacherId: t.teacherId, name: t.name, phone: t.phone, subject: t.subject });
                            }}
                          >
                            <Pencil size={14} />
                          </button>
                          <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => handleDelete(t._id)}>
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {teachers.length === 0 && (
              <tr>
                <td colSpan={5} className="ui-muted" style={{ textAlign: 'center', padding: 24 }}>
                  No teachers added yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
