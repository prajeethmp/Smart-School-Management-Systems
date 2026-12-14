import React, { useEffect, useState } from 'react';
import { CheckCircle2, Save, Users, XCircle } from 'lucide-react';
import { apiRequest } from '../../services/api';

export default function Attendance() {
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [records, setRecords] = useState([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    apiRequest('/teacher/dashboard')
      .then((d) => {
        setClasses(d.classes || []);
        if (d.classes?.[0]) setSelectedClass(d.classes[0]);
      })
      .catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  useEffect(() => {
    if (!selectedClass) return;
    Promise.all([
      apiRequest(`/teacher/classes/${encodeURIComponent(selectedClass)}/students`),
      apiRequest(`/teacher/attendance?className=${encodeURIComponent(selectedClass)}&date=${encodeURIComponent(date)}`),
    ])
      .then(([studs, docs]) => {
        const existingMap = new Map(
          (docs[0]?.records || []).map((r) => [String(r.studentRef || r.studentId), r.status])
        );
        setRecords(
          studs.map((s) => ({
            studentRef: s._id,
            studentId: s.studentId,
            name: s.name,
            status: existingMap.get(String(s._id)) || existingMap.get(s.studentId) || 'present',
          }))
        );
      })
      .catch((e) => setNotice({ type: 'error', text: e.message }));
  }, [selectedClass, date]);

  const markAll = (status) => {
    setRecords((prev) => prev.map((r) => ({ ...r, status })));
  };

  const setOne = (studentRef, status) => {
    setRecords((prev) => prev.map((r) => (r.studentRef === studentRef ? { ...r, status } : r)));
  };

  const handleSave = async () => {
    setSaving(true);
    setNotice(null);
    try {
      await apiRequest('/teacher/attendance', {
        method: 'POST',
        body: { className: selectedClass, date, records },
      });
      setNotice({ type: 'success', text: `Attendance saved for ${selectedClass} (${date}).` });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const presentCount = records.filter((r) => r.status === 'present' || r.status === 'late').length;
  const pct = records.length ? Math.round((presentCount / records.length) * 100) : 0;

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Rapid Roll Call Attendance</h1>
          <p className="ui-page-subtitle">1-click bulk presence marking with live attendance percentage chips.</p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <select className="ui-select" style={{ width: 170 }} value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}>
            {classes.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input className="ui-input" type="date" style={{ width: 165 }} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <div className="ui-rollcall-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="ui-badge ui-badge-blue" style={{ fontSize: 13, padding: '6px 12px' }}>
            <Users size={14} /> {presentCount} / {records.length} Present
          </span>
          <span className={`ui-badge ${pct >= 85 ? 'ui-badge-green' : pct >= 70 ? 'ui-badge-orange' : 'ui-badge-red'}`} style={{ fontSize: 13, padding: '6px 12px' }}>
            <span className="tabular-nums">{pct}%</span> Attendance Rate
          </span>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="ui-btn ui-btn-success ui-btn-sm" onClick={() => markAll('present')}>
            <CheckCircle2 size={15} /> Mark All Present
          </button>
          <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => markAll('absent')}>
            <XCircle size={15} /> Mark All Absent
          </button>
          <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={handleSave} disabled={saving || records.length === 0}>
            <Save size={15} /> {saving ? 'Saving...' : 'Save Roll Call'}
          </button>
        </div>
      </div>

      <div className="ui-inset-group">
        {records.map((rec) => (
          <div key={rec.studentRef} className="ui-rollcall-row">
            <div>
              <strong>{rec.name}</strong>
              <span className="ui-muted" style={{ marginLeft: 8 }}>{rec.studentId}</span>
            </div>

            <div className="ui-segmented">
              {['present', 'late', 'absent'].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`ui-segmented-btn ${rec.status === st ? 'active' : ''}`}
                  onClick={() => setOne(rec.studentRef, st)}
                >
                  {st.charAt(0).toUpperCase() + st.slice(1)}
                </button>
              ))}
            </div>
          </div>
        ))}
        {records.length === 0 && (
          <div style={{ padding: 24, textAlign: 'center' }} className="ui-muted">
            No students enrolled in {selectedClass || 'this class'}.
          </div>
        )}
      </div>
    </div>
  );
}
