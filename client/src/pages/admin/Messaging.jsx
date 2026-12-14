import React, { useEffect, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { apiRequest } from '../../services/api';

export default function Messaging() {
  const [messages, setMessages] = useState([]);
  const [form, setForm] = useState({ recipientRole: 'all', targetClass: '', title: '', body: '', priority: 'normal' });
  const [notice, setNotice] = useState(null);

  const load = async () => {
    const data = await apiRequest('/admin/messages');
    setMessages(data);
  };

  useEffect(() => {
    load().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    await apiRequest('/admin/messages', { method: 'POST', body: form });
    setForm({ recipientRole: 'all', targetClass: '', title: '', body: '', priority: 'normal' });
    setNotice({ type: 'success', text: 'Official circular published.' });
    await load();
  };

  const handleDelete = async (id) => {
    await apiRequest(`/admin/messages/${id}`, { method: 'DELETE' });
    await load();
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Messaging &amp; Circulars</h1>
          <p className="ui-page-subtitle">Publish priority notices and official campus circulars to faculty, students, or classes.</p>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      <section className="ui-card" style={{ marginBottom: 22 }}>
        <h2 className="ui-section-title" style={{ marginBottom: 14 }}>Publish Notice / Circular</h2>
        <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="ui-grid-2">
            <select className="ui-select" value={form.recipientRole} onChange={(e) => setForm({ ...form, recipientRole: e.target.value })}>
              <option value="all">All Campus (Teachers &amp; Students)</option>
              <option value="teachers">Faculty Only</option>
              <option value="students">Students &amp; Parents</option>
              <option value="class">Specific Class</option>
            </select>
            <select className="ui-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="normal">Normal Priority</option>
              <option value="high">High Priority</option>
              <option value="urgent">Urgent Alert</option>
            </select>
          </div>
          {form.recipientRole === 'class' && (
            <input className="ui-input" placeholder="Target Class (e.g. Grade 10-A)" value={form.targetClass} onChange={(e) => setForm({ ...form, targetClass: e.target.value })} required />
          )}
          <input className="ui-input" placeholder="Circular Subject / Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <textarea className="ui-textarea" rows={5} placeholder="Official notice body..." value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required />
          <button type="submit" className="ui-btn ui-btn-primary" style={{ alignSelf: 'flex-start' }}>
            <Send size={15} /> Publish Circular
          </button>
        </form>
      </section>

      <section className="ui-card">
        <h2 className="ui-section-title" style={{ marginBottom: 14 }}>Published Circulars ({messages.length})</h2>
        <div className="ui-inset-group">
          {messages.map((m) => (
            <div key={m._id} className="ui-inset-row">
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                  <strong>{m.title}</strong>
                  <span className={`ui-badge ${m.priority === 'urgent' ? 'ui-badge-red' : m.priority === 'high' ? 'ui-badge-orange' : 'ui-badge-gray'}`}>
                    {m.priority}
                  </span>
                  <span className="ui-badge ui-badge-blue">
                    {m.recipientRole === 'class' ? m.targetClass : m.recipientRole}
                  </span>
                </div>
                <p style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{m.body}</p>
              </div>
              <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => handleDelete(m._id)}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
