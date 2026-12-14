import React, { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';
import { apiRequest } from '../../services/api';

export default function Notifications() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    apiRequest('/student/notifications').then(setItems);
  }, []);

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Campus Notifications</h1>
          <p className="ui-page-subtitle">Official circulars from Administration and updates from your teachers.</p>
        </div>
      </div>

      <div className="ui-inset-group">
        {items.map((n) => (
          <div key={n._id} className="ui-inset-row-stack">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Bell size={16} color="#0071e3" /> {n.title}
              </strong>
              <span className={`ui-badge ${n.priority === 'urgent' ? 'ui-badge-red' : n.priority === 'high' ? 'ui-badge-orange' : 'ui-badge-blue'}`}>
                {n.senderName} · {n.priority}
              </span>
            </div>
            <p style={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{n.body}</p>
          </div>
        ))}
        {items.length === 0 && (
          <div style={{ padding: 24, textAlign: 'center' }} className="ui-muted">
            No notices right now.
          </div>
        )}
      </div>
    </div>
  );
}
