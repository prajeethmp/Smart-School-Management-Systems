import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { apiRequest } from '../../services/api';

export default function Requests() {
  const [data, setData] = useState({ requests: [], teachers: [] });
  const [form, setForm] = useState({ teacherId: '', subject: 'General', message: '' });
  const [notice, setNotice] = useState(null);

  const load = async () => {
    const res = await apiRequest('/student/requests');
    setData(res);
    if (!form.teacherId && res.teachers?.[0]) {
      setForm((p) => ({ ...p, teacherId: res.teachers[0]._id, subject: res.teachers[0].subject }));
    }
  };

  useEffect(() => {
    load().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await apiRequest('/student/requests', { method: 'POST', body: form });
    setForm((p) => ({ ...p, message: '' }));
    setNotice({ type: 'success', text: 'Request sent to faculty.' });
    await load();
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Ask a Teacher</h1>
          <p className="ui-page-subtitle">Send academic queries, extra-help requests, or leave notes directly to faculty.</p>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <section className="ui-card" style={{ marginBottom: 20 }}>
        <h2 className="ui-section-title" style={{ marginBottom: 12 }}>New Request</h2>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="ui-grid-2">
            <select className="ui-select" value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
              {data.teachers.map((t) => (
                <option key={t._id} value={t._id}>{t.name} ({t.subject})</option>
              ))}
            </select>
            <input className="ui-input" placeholder="Subject / Topic" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          </div>
          <textarea className="ui-textarea" placeholder="Write your message or question..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} required />
          <button type="submit" className="ui-btn ui-btn-primary" style={{ alignSelf: 'flex-start' }}>
            <Send size={15} /> Send Request
          </button>
        </form>
      </section>

      <div className="ui-inset-group">
        {data.requests.map((r) => (
          <div key={r._id} className="ui-inset-row-stack">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>To: {r.teacherName} ({r.subject})</strong>
              <span className={`ui-badge ${r.status === 'resolved' ? 'ui-badge-green' : 'ui-badge-orange'}`}>{r.status}</span>
            </div>
            <p style={{ fontSize: 14 }}>{r.message}</p>
            {r.reply && (
              <div className="ui-alert ui-alert-success">
                <span><strong>Faculty Reply:</strong> {r.reply}</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
