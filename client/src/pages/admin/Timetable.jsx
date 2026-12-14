import React, { useEffect, useState } from 'react';
import { CalendarClock, Sparkles } from 'lucide-react';
import { apiRequest } from '../../services/api';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

export default function Timetable() {
  const [classes, setClasses] = useState([]);
  const [timetables, setTimetables] = useState([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const loadData = async () => {
    const [cls, tts] = await Promise.all([
      apiRequest('/admin/classes'),
      apiRequest('/admin/timetables'),
    ]);
    setClasses(cls);
    setTimetables(tts);
    if (!selectedClass && cls[0]) setSelectedClass(cls[0].className);
  };

  useEffect(() => {
    loadData().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  const handleGenerate = async (mode) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiRequest('/admin/timetables/generate', {
        method: 'POST',
        body: { mode, className: selectedClass },
      });
      setNotice({
        type: 'success',
        text: `Generated clash-free timetable for ${res.count} class(es). AI Insight: ${res.aiAdvisory}`,
      });
      await loadData();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const activeTt = timetables.find((t) => t.className === selectedClass);

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Timetable Generator</h1>
          <p className="ui-page-subtitle">
            Constraint-based clash-free scheduler (zero teacher double-booking across the school) + optional Gemini advisory.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="ui-btn ui-btn-tinted"
            disabled={busy || !selectedClass}
            onClick={() => handleGenerate('single')}
          >
            <CalendarClock size={16} /> Generate Selected Class
          </button>
          <button
            type="button"
            className="ui-btn ui-btn-primary"
            disabled={busy}
            onClick={() => handleGenerate('all')}
          >
            <Sparkles size={16} /> Generate Whole School
          </button>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <div className="ui-card" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div className="ui-segmented" role="tablist">
            {classes.map((c) => (
              <button
                key={c._id}
                type="button"
                className={`ui-segmented-btn ${selectedClass === c.className ? 'active' : ''}`}
                onClick={() => setSelectedClass(c.className)}
              >
                {c.className}
              </button>
            ))}
          </div>

          {activeTt?.aiNote && (
            <span className="ui-badge ui-badge-purple">
              <Sparkles size={12} /> {activeTt.generatedBy === 'gemini' ? 'Gemini Advisory' : 'Clash-Free Engine'}
            </span>
          )}
        </div>

        {activeTt?.aiNote && (
          <div className="ui-alert ui-alert-info" style={{ marginBottom: 16 }}>
            <Sparkles size={16} />
            <span>{activeTt.aiNote}</span>
          </div>
        )}

        {activeTt ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="ui-timetable-grid">
              <thead>
                <tr>
                  <th>Day</th>
                  {[1, 2, 3, 4, 5, 6].map((p) => (
                    <th key={p}>Period {p}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DAYS.map((day) => (
                  <tr key={day}>
                    <td style={{ fontWeight: 700, padding: '8px 6px' }}>{day}</td>
                    {(activeTt.schedule?.[day] || []).map((slot, idx) => (
                      <td key={idx}>
                        <div className="ui-timetable-slot">
                          <div className="ui-timetable-subject">{slot.subject}</div>
                          <div className="ui-timetable-meta">{slot.teacherName}</div>
                          <div className="ui-muted" style={{ fontSize: 10.5, marginTop: 2 }}>{slot.time}</div>
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="ui-muted">No timetable generated for this class yet. Click Generate above.</p>
        )}
      </div>
    </div>
  );
}
