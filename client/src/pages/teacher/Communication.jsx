import React, { useEffect, useState } from 'react';
import { Phone, Send } from 'lucide-react';
import { apiRequest } from '../../services/api';

export default function Communication() {
  const [data, setData] = useState({ messages: [], students: [], requests: [] });
  const [msgForm, setMsgForm] = useState({ targetClass: 'Grade 10-A', title: '', body: '' });
  const [replyMap, setReplyMap] = useState({});
  const [notice, setNotice] = useState(null);

  const load = async () => {
    const res = await apiRequest('/teacher/communication');
    setData(res);
  };

  useEffect(() => {
    load().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    await apiRequest('/teacher/communication', {
      method: 'POST',
      body: { recipientRole: 'class', ...msgForm },
    });
    setMsgForm((p) => ({ ...p, title: '', body: '' }));
    setNotice({ type: 'success', text: 'Message dispatched.' });
    await load();
  };

  const handleResolveRequest = async (id) => {
    await apiRequest(`/teacher/requests/${id}`, {
      method: 'PUT',
      body: { reply: replyMap[id] || 'Acknowledged. Let us review in class.', status: 'resolved' },
    });
    setNotice({ type: 'success', text: 'Student request updated.' });
    await load();
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Parent &amp; Class Communication</h1>
          <p className="ui-page-subtitle">Send class announcements, 1-tap Call Parent, and reply to student requests.</p>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <section className="ui-card" style={{ marginBottom: 22 }}>
        <h2 className="ui-section-title" style={{ marginBottom: 12 }}>Send Class / Parent Message</h2>
        <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="ui-grid-2">
            <input className="ui-input" placeholder="Target Class" value={msgForm.targetClass} onChange={(e) => setMsgForm({ ...msgForm, targetClass: e.target.value })} required />
            <input className="ui-input" placeholder="Subject" value={msgForm.title} onChange={(e) => setMsgForm({ ...msgForm, title: e.target.value })} required />
          </div>
          <textarea className="ui-textarea" rows={4} placeholder="Message body..." value={msgForm.body} onChange={(e) => setMsgForm({ ...msgForm, body: e.target.value })} required />
          <button type="submit" className="ui-btn ui-btn-primary" style={{ alignSelf: 'flex-start' }}>
            <Send size={15} /> Send Message
          </button>
        </form>
      </section>

      <div className="ui-grid-2">
        <section className="ui-card">
          <h2 className="ui-section-title" style={{ marginBottom: 12 }}>1-Tap Call Parent Directory</h2>
          <div className="ui-inset-group">
            {data.students.map((s) => (
              <div key={s._id} className="ui-inset-row">
                <div>
                  <strong>{s.name}</strong> <span className="ui-muted">({s.className})</span>
                  <div className="ui-muted tabular-nums">{s.phone}</div>
                </div>
                <a href={`tel:${s.phone}`} className="ui-btn ui-btn-success ui-btn-sm" style={{ textDecoration: 'none' }}>
                  <Phone size={14} /> Call Parent
                </a>
              </div>
            ))}
          </div>
        </section>

        <section className="ui-card">
          <h2 className="ui-section-title" style={{ marginBottom: 12 }}>Student Requests</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {data.requests.map((r) => (
              <div key={r._id} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--ui-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong>{r.studentName} ({r.className})</strong>
                  <span className={`ui-badge ${r.status === 'resolved' ? 'ui-badge-green' : 'ui-badge-orange'}`}>{r.status}</span>
                </div>
                <div style={{ fontSize: 13.5, marginBottom: 8 }}>{r.message}</div>
                {r.reply ? (
                  <div className="ui-muted">Reply: {r.reply}</div>
                ) : (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="ui-input"
                      placeholder="Write reply..."
                      value={replyMap[r._id] || ''}
                      onChange={(e) => setReplyMap({ ...replyMap, [r._id]: e.target.value })}
                    />
                    <button type="button" className="ui-btn ui-btn-primary ui-btn-sm" onClick={() => handleResolveRequest(r._id)}>
                      Reply
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
