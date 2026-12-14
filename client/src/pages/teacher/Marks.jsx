import React, { useEffect, useState } from 'react';
import { Save, Sparkles } from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function Marks() {
  const { user } = useAuth();
  const [classes, setClasses] = useState([]);
  const [className, setClassName] = useState('');
  const [subject, setSubject] = useState(user?.subject || 'Mathematics');
  const [examName, setExamName] = useState('Unit Test 2');
  const [rows, setRows] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    apiRequest('/teacher/dashboard').then((d) => {
      setClasses(d.classes || []);
      if (d.classes?.[0]) setClassName(d.classes[0]);
    });
  }, []);

  useEffect(() => {
    if (!className) return;
    Promise.all([
      apiRequest(`/teacher/classes/${encodeURIComponent(className)}/students`),
      apiRequest(`/teacher/marks?className=${encodeURIComponent(className)}&subject=${encodeURIComponent(subject)}&examName=${encodeURIComponent(examName)}`),
    ]).then(([studs, existingMarks]) => {
      const mMap = new Map(existingMarks.map((m) => [String(m.student), m]));
      setRows(
        studs.map((s) => {
          const prev = mMap.get(String(s._id));
          return {
            studentRef: s._id,
            studentId: s.studentId,
            studentName: s.name,
            score: prev ? prev.score : 80,
            remarks: prev ? prev.remarks : '',
          };
        })
      );
    });
  }, [className, subject, examName]);

  const updateRow = (id, field, val) => {
    setRows((prev) => prev.map((r) => (r.studentRef === id ? { ...r, [field]: val } : r)));
  };

  const generateRemark = async (row) => {
    setBusyId(row.studentRef);
    try {
      const res = await apiRequest('/ai/report-remarks', {
        method: 'POST',
        body: {
          studentName: row.studentName,
          className,
          avgScore: row.score,
          attendancePct: 92,
          subjectHighlights: `${subject} (${examName})`,
        },
      });
      updateRow(row.studentRef, 'remarks', res.remark);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusyId(null);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/teacher/marks', {
        method: 'POST',
        body: { className, subject, examName, maxScore: 100, entries: rows },
      });
      setNotice({ type: 'success', text: `Saved ${rows.length} marks & report remarks for ${examName}.` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Upload Marks & AI Report Remarks</h1>
          <p className="ui-page-subtitle">Record scores and synthesize individualized report card feedback using AI.</p>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <section className="ui-card" style={{ marginBottom: 18 }}>
        <div className="ui-grid-3">
          <div className="ui-field">
            <label className="ui-label">Class</label>
            <select className="ui-select" value={className} onChange={(e) => setClassName(e.target.value)}>
              {classes.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="ui-field">
            <label className="ui-label">Subject</label>
            <input className="ui-input" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="ui-field">
            <label className="ui-label">Exam Name</label>
            <input className="ui-input" value={examName} onChange={(e) => setExamName(e.target.value)} />
          </div>
        </div>
      </section>

      <form onSubmit={handleSave}>
        <div className="ui-table-wrap" style={{ marginBottom: 16 }}>
          <table className="ui-table">
            <thead>
              <tr>
                <th>Student</th>
                <th style={{ width: 120 }}>Score (/100)</th>
                <th>Report Card Remark</th>
                <th style={{ width: 155 }}>AI Remark</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.studentRef}>
                  <td>
                    <strong>{r.studentName}</strong>
                    <div className="ui-muted">{r.studentId}</div>
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className="ui-input tabular-nums"
                      value={r.score}
                      onChange={(e) => updateRow(r.studentRef, 'score', e.target.value)}
                    />
                  </td>
                  <td>
                    <input
                      className="ui-input"
                      placeholder="Enter or generate remark..."
                      value={r.remarks}
                      onChange={(e) => updateRow(r.studentRef, 'remarks', e.target.value)}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="ui-btn ui-btn-tinted ui-btn-sm"
                      disabled={busyId === r.studentRef}
                      onClick={() => generateRemark(r)}
                    >
                      <Sparkles size={14} /> {busyId === r.studentRef ? 'Writing...' : 'AI Draft'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <button type="submit" className="ui-btn ui-btn-primary" disabled={saving || rows.length === 0}>
          <Save size={16} /> {saving ? 'Saving Marks...' : 'Save All Marks & Remarks'}
        </button>
      </form>
    </div>
  );
}
