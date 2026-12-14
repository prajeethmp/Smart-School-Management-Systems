import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { apiRequest } from '../../services/api';

export default function Leave() {
  const [leaves, setLeaves] = useState([]);
  const [form, setForm] = useState({ startDate: '2026-12-08', endDate: '2026-12-09', reason: '' });
  const [notice, setNotice] = useState(null);

  const load = async () => {
    const data = await apiRequest('/teacher/leaves');
    setLeaves(data);
  };

  useEffect(() => {
    load().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await apiRequest('/teacher/leaves', { method: 'POST', body: form });
    setForm((p) => ({ ...p, reason: '' }));
    setNotice({ type: 'success', text: 'Leave request submitted to administration.' });
    await load();
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Leave Requests</h1>
          <p className="ui-page-subtitle">Apply for leave and track approval + ML-recommended substitute assignment.</p>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <section className="ui-card" style={{ marginBottom: 20 }}>
        <h2 className="ui-section-title" style={{ marginBottom: 14 }}>Request Leave</h2>
        <form onSubmit={handleSubmit} className="ui-grid-3">
          <div className="ui-field">
            <label className="ui-label">Start Date</label>
            <input type="date" className="ui-input" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
          </div>
          <div className="ui-field">
            <label className="ui-label">End Date</label>
            <input type="date" className="ui-input" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} required />
          </div>
          <div className="ui-field">
            <label className="ui-label">Reason</label>
            <input className="ui-input" placeholder="e.g. Medical appointment" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required />
          </div>
          <button type="submit" className="ui-btn ui-btn-primary">
            <Send size={15} /> Submit Leave Request
          </button>
        </form>
      </section>

      <div className="ui-inset-group">
        {leaves.map((lv) => (
          <div key={lv._id} className="ui-inset-row">
            <div>
              <strong>{lv.startDate} → {lv.endDate}</strong>
              <div className="ui-muted">{lv.reason}</div>
              {lv.substituteTeacherName && (
                <div className="ui-badge ui-badge-blue" style={{ marginTop: 6 }}>
                  Substitute: {lv.substituteTeacherName}
                </div>
              )}
            </div>
            <span className={`ui-badge ${lv.status === 'approved' ? 'ui-badge-green' : lv.status === 'rejected' ? 'ui-badge-red' : 'ui-badge-orange'}`}>
              {lv.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
