import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, EyeOff, TrendingUp } from 'lucide-react';
import { apiRequest } from '../../services/api';

export default function Results() {
  const [data, setData] = useState({ marks: [], publications: [] });
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [pubForm, setPubForm] = useState({ className: '', examName: 'Midterm Assessment' });
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [forecast, setForecast] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = async () => {
    const [resOverview, cls, studs] = await Promise.all([
      apiRequest('/admin/results/overview'),
      apiRequest('/admin/classes'),
      apiRequest('/admin/students'),
    ]);
    setData(resOverview);
    setClasses(cls);
    setStudents(studs);
    if (!pubForm.className && cls[0]) setPubForm((p) => ({ ...p, className: cls[0].className }));
    if (!selectedStudentId && studs[0]) setSelectedStudentId(studs[0]._id);
  };

  useEffect(() => {
    load().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  useEffect(() => {
    if (!selectedStudentId) return;
    apiRequest(`/ml/grade-forecaster?studentId=${encodeURIComponent(selectedStudentId)}`)
      .then(setForecast)
      .catch(() => {});
  }, [selectedStudentId]);

  const togglePublish = async (className, examName, published) => {
    await apiRequest('/admin/results/publish', {
      method: 'POST',
      body: { className, examName, published },
    });
    setNotice({
      type: 'success',
      text: `${examName} for ${className} is now ${published ? 'Published' : 'Unpublished'}.`,
    });
    await load();
  };

  const examNames = Array.from(new Set(data.marks.map((m) => m.examName)));

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Results & ML Grade Forecaster</h1>
          <p className="ui-page-subtitle">Publish official exam report cards and run Weighted Exponential Regression grade forecasts.</p>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <div className="ui-grid-2" style={{ marginBottom: 20 }}>
        <section className="ui-card">
          <h2 className="ui-section-title" style={{ marginBottom: 14 }}>Publish / Unpublish Exam Results</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
            <select className="ui-select" value={pubForm.className} onChange={(e) => setPubForm({ ...pubForm, className: e.target.value })}>
              {classes.map((c) => <option key={c._id} value={c.className}>{c.className}</option>)}
            </select>
            <input
              className="ui-input"
              list="exam-names-list"
              value={pubForm.examName}
              onChange={(e) => setPubForm({ ...pubForm, examName: e.target.value })}
              placeholder="Exam Name"
            />
            <datalist id="exam-names-list">
              {examNames.map((n) => <option key={n} value={n} />)}
            </datalist>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="ui-btn ui-btn-primary" onClick={() => togglePublish(pubForm.className, pubForm.examName, true)}>
                <CheckCircle2 size={15} /> Publish Results
              </button>
              <button type="button" className="ui-btn ui-btn-secondary" onClick={() => togglePublish(pubForm.className, pubForm.examName, false)}>
                <EyeOff size={15} /> Hide Results
              </button>
            </div>
          </div>

          <div className="ui-inset-group">
            {data.publications.map((p) => (
              <div key={p._id} className="ui-inset-row">
                <div>
                  <strong>{p.className}</strong> · {p.examName}
                </div>
                <span className={`ui-badge ${p.published ? 'ui-badge-green' : 'ui-badge-gray'}`}>
                  {p.published ? 'Published' : 'Draft'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="ui-card">
          <h2 className="ui-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <TrendingUp size={18} color="#0071e3" />
            ML Final Exam Grade Forecaster
          </h2>
          <select className="ui-select" style={{ marginBottom: 14 }} value={selectedStudentId} onChange={(e) => setSelectedStudentId(e.target.value)}>
            {students.map((s) => (
              <option key={s._id} value={s._id}>{s.name} ({s.className})</option>
            ))}
          </select>

          {forecast?.forecast && (
            <div className="ui-ai-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <div>
                  <div className="ui-muted">Projected Final Score</div>
                  <div style={{ fontSize: 32, fontWeight: 700 }} className="tabular-nums">
                    {forecast.forecast.projectedPercentage}%
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span className="ui-badge ui-badge-purple" style={{ fontSize: 15, padding: '6px 14px' }}>
                    <Award size={15} /> Grade {forecast.forecast.projectedGrade}
                  </span>
                </div>
              </div>
              <div className="ui-muted">
                95% Confidence Interval: <strong>{forecast.forecast.confidenceInterval[0]}% – {forecast.forecast.confidenceInterval[1]}%</strong>
              </div>
              <div className="ui-muted" style={{ marginTop: 4 }}>
                Trajectory: <strong>{forecast.forecast.trend}</strong> ({forecast.forecast.sampleCount} historical scores analyzed)
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="ui-table-wrap">
        <table className="ui-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Class</th>
              <th>Exam</th>
              <th>Subject</th>
              <th>Score</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {data.marks.slice(0, 40).map((m) => (
              <tr key={m._id}>
                <td><strong>{m.studentName}</strong></td>
                <td>{m.className}</td>
                <td>{m.examName}</td>
                <td><span className="ui-badge ui-badge-blue">{m.subject}</span></td>
                <td className="tabular-nums"><strong>{m.score}</strong> / {m.maxScore}</td>
                <td className="ui-muted">{m.remarks || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
