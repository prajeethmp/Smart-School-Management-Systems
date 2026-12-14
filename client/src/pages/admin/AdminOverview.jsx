import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function AdminOverview() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/admin/statistics')
      .then(setStats)
      .catch((err) => setError(err.message));
  }, []);

  const topRisk = (stats?.riskAssessments || []).filter((r) => r.tier === 'Critical' || r.tier === 'High').slice(0, 4);

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">{user?.schoolName}</h1>
          <p className="ui-page-subtitle">
            Administrator Command Center · AI, ML & Campus Operations
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/admin/timetable" className="ui-btn ui-btn-tinted" style={{ textDecoration: 'none' }}>
            <CalendarClock size={16} /> Generate Timetable
          </Link>
        </div>
      </div>

      {error && <div className="ui-alert ui-alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="ui-grid-4" style={{ marginBottom: 22 }}>
        <div className="ui-kpi-card">
          <div>
            <div className="ui-kpi-label">Faculty Members</div>
            <div className="ui-kpi-value">{stats?.counts?.teachers ?? '—'}</div>
          </div>
          <div className="ui-kpi-icon" style={{ background: 'var(--ui-blue-tint)', color: 'var(--ui-blue)' }}>
            <UserCheck size={22} />
          </div>
        </div>
        <div className="ui-kpi-card">
          <div>
            <div className="ui-kpi-label">Enrolled Students</div>
            <div className="ui-kpi-value">{stats?.counts?.students ?? '—'}</div>
          </div>
          <div className="ui-kpi-icon" style={{ background: 'var(--ui-green-tint)', color: '#167930' }}>
            <Users size={22} />
          </div>
        </div>
        <div className="ui-kpi-card">
          <div>
            <div className="ui-kpi-label">Active Classes</div>
            <div className="ui-kpi-value">{stats?.counts?.classes ?? '—'}</div>
          </div>
          <div className="ui-kpi-icon" style={{ background: 'var(--ui-purple-tint)', color: '#8332ac' }}>
            <BookOpen size={22} />
          </div>
        </div>
        <div className="ui-kpi-card">
          <div>
            <div className="ui-kpi-label">Pending Leaves</div>
            <div className="ui-kpi-value">{stats?.counts?.pendingLeaves ?? '—'}</div>
          </div>
          <div className="ui-kpi-icon" style={{ background: 'var(--ui-orange-tint)', color: '#b56100' }}>
            <CalendarClock size={22} />
          </div>
        </div>
      </div>

      <div className="ui-grid-2">
        <section className="ui-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 className="ui-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle size={18} color="#ff9500" />
              ML Early-Warning Risk Watchlist
            </h2>
            <Link to="/admin/statistics" className="ui-btn ui-btn-tinted ui-btn-sm" style={{ textDecoration: 'none' }}>
              View Full Analytics
            </Link>
          </div>
          {topRisk.length === 0 ? (
            <p className="ui-muted">No high-risk students detected currently.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {topRisk.map((item) => (
                <div
                  key={item.studentRef}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    border: '1px solid var(--ui-border)',
                    background: 'var(--ui-surface-secondary)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div>
                      <strong>{item.name}</strong>{' '}
                      <span className="ui-muted">({item.className})</span>
                    </div>
                    <span className={`ui-badge ${item.tier === 'Critical' ? 'ui-badge-red' : 'ui-badge-orange'}`}>
                      Risk {item.riskScore}/100 · {item.tier}
                    </span>
                  </div>
                  <div className="ui-progress-track">
                    <div
                      className="ui-progress-fill"
                      style={{
                        width: `${item.riskScore}%`,
                        background: item.tier === 'Critical' ? 'var(--ui-red)' : 'var(--ui-orange)',
                      }}
                    />
                  </div>
                  <div className="ui-muted" style={{ marginTop: 6 }}>
                    {item.factors.join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="ui-card">
          <h2 className="ui-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Sparkles size={18} color="#0071e3" />
            Quick Campus Actions
          </h2>
          <div className="ui-inset-group">
            <Link to="/admin/teachers" className="ui-inset-row" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div>
                <div style={{ fontWeight: 600 }}>Manage Faculty & Bulk Import</div>
                <div className="ui-muted">Add, edit inline, or import teachers via Excel</div>
              </div>
              <span className="ui-badge ui-badge-blue">Open →</span>
            </Link>
            <Link to="/admin/students" className="ui-inset-row" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div>
                <div style={{ fontWeight: 600 }}>Student Roster & Class Promotion</div>
                <div className="ui-muted">1-click whole-class promotion & Excel import</div>
              </div>
              <span className="ui-badge ui-badge-blue">Open →</span>
            </Link>
            <Link to="/admin/messaging" className="ui-inset-row" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div>
                <div style={{ fontWeight: 600 }}>Campus Messaging & Circulars</div>
                <div className="ui-muted">Broadcast priority notices to faculty, students, or classes</div>
              </div>
              <span className="ui-badge ui-badge-blue">Open →</span>
            </Link>
            <Link to="/admin/statistics" className="ui-inset-row" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div>
                <div style={{ fontWeight: 600 }}>Leave Approvals & ML Substitute Finder</div>
                <div className="ui-muted">{stats?.counts?.pendingLeaves || 0} pending leave request(s)</div>
              </div>
              <span className="ui-badge ui-badge-orange">Review →</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
