import React, { useEffect, useState } from 'react';
import { Check, Download, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { downloadExcelTemplate, parseExcelFile } from '../../utils/excel';

export default function Classes() {
  const [classes, setClasses] = useState([]);
  const [form, setForm] = useState({ className: '', subjects: '' });
  const [editingId, setEditingId] = useState(null);
  const [editSubjects, setEditSubjects] = useState('');
  const [notice, setNotice] = useState(null);

  const load = async () => {
    const data = await apiRequest('/admin/classes');
    setClasses(data);
  };

  useEffect(() => {
    load().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/classes', { method: 'POST', body: form });
      setForm({ className: '', subjects: '' });
      setNotice({ type: 'success', text: 'Class created.' });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleBulkUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseExcelFile(file);
      const res = await apiRequest('/admin/classes/bulk', { method: 'POST', body: { rows } });
      setNotice({ type: 'success', text: `Bulk import: ${res.inserted} added, ${res.skipped} skipped.` });
      await load();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
    e.target.value = '';
  };

  const handleSaveSubjects = async (id) => {
    await apiRequest(`/admin/classes/${id}`, { method: 'PUT', body: { subjects: editSubjects } });
    setEditingId(null);
    setNotice({ type: 'success', text: 'Class subjects updated.' });
    await load();
  };

  const handleDelete = async (id) => {
    await apiRequest(`/admin/classes/${id}`, { method: 'DELETE' });
    setNotice({ type: 'info', text: 'Class and associated timetable deleted.' });
    await load();
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Classes & Subjects</h1>
          <p className="ui-page-subtitle">Define academic classes and curriculum subjects or import via Excel.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ui-btn ui-btn-secondary"
            onClick={() =>
              downloadExcelTemplate('classes_template.xlsx', [
                { ClassName: 'Grade 8-A', Subjects: 'Mathematics, Science, English, History, Computer Science' },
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

      <section className="ui-card" style={{ marginBottom: 20 }}>
        <h2 className="ui-section-title" style={{ marginBottom: 14 }}>Create Class</h2>
        <form onSubmit={handleCreate} className="ui-grid-3">
          <input className="ui-input" placeholder="ClassName (e.g. Grade 11-A)" value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })} required />
          <input className="ui-input" placeholder="Comma-separated subjects" value={form.subjects} onChange={(e) => setForm({ ...form, subjects: e.target.value })} required />
          <button type="submit" className="ui-btn ui-btn-primary">
            <Plus size={16} /> Create Class
          </button>
        </form>
      </section>

      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>Class</th>
              <th>Subjects</th>
              <th style={{ width: 150 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {classes.map((c) => {
              const isEdit = editingId === c._id;
              return (
                <tr key={c._id}>
                  <td><strong>{c.className}</strong></td>
                  <td>
                    {isEdit ? (
                      <input className="ui-input" value={editSubjects} onChange={(e) => setEditSubjects(e.target.value)} />
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {(c.subjects || []).map((s) => (
                          <span key={s} className="ui-badge ui-badge-blue">{s}</span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {isEdit ? (
                        <>
                          <button type="button" className="ui-btn ui-btn-success ui-btn-sm" onClick={() => handleSaveSubjects(c._id)}><Check size={14} /></button>
                          <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => setEditingId(null)}><X size={14} /></button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => { setEditingId(c._id); setEditSubjects((c.subjects || []).join(', ')); }}><Pencil size={14} /></button>
                          <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => handleDelete(c._id)}><Trash2 size={14} /></button>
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
