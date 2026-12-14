import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  CartesianGrid,
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Brain, Check, Sparkles, UserCheck, X } from 'lucide-react';
import { apiRequest } from '../../services/api';

export default function Statistics() {
  const [stats, setStats] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [substitutesByLeave, setSubstitutesByLeave] = useState({});
  const [notice, setNotice] = useState(null);

  const load = async () => {
    const [st, lvs] = await Promise.all([
      apiRequest('/admin/statistics'),
      apiRequest('/admin/leaves'),
    ]);
    setStats(st);
    setLeaves(lvs);
  };

  useEffect(() => {
    load().catch((e) => setNotice({ type: 'error', text: e.message }));
  }, []);

  const findSubstitutes = async (leaveId) => {
    const res = await apiRequest(`/ml/substitute-recommender/${leaveId}`);
    setSubstitutesByLeave((prev) => ({ ...prev, [leaveId]: res.recommendations }));
  };

  const handleLeaveAction = async (leaveId, status, substituteTeacherId) => {
    await apiRequest(`/admin/leaves/${leaveId}`, {
      method: 'PUT',
      body: { status, substituteTeacherId },
    });
    setNotice({ type: 'success', text: `Leave ${status}.` });
    await load();
  };

  return (
    <div>
      <div className="ui-page-header">
        <div>
          <h1 className="ui-page-title">Analytics & Embedded ML</h1>
          <p className="ui-page-subtitle">
            Recharts visual analytics + ML Academic Risk Classifier and MCDA Substitute Faculty Recommender.
          </p>
        </div>
      </div>

      {notice && <div className={`ui-alert ui-alert-${notice.type}`} style={{ marginBottom: 16 }}>{notice.text}</div>}

      {/* Recharts Visual Analytics */}
      <div className="ui-grid-2" style={{ marginBottom: 22 }}>
        <section className="ui-card">
          <h2 className="ui-section-title">School-Wide Grade Distribution</h2>
          <div className="ui-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats?.gradeDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5ea" />
                <XAxis dataKey="grade" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#0071e3" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="ui-card">
          <h2 className="ui-section-title">Attendance Presence Trajectory (%)</h2>
          <div className="ui-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats?.attendanceTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5ea" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line type="monotone" dataKey="rate" stroke="#34c759" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* ML Models: Academic Risk + Faculty Leaves */}
      <div className="ui-grid-2">
        <section className="ui-card">
          <h2 className="ui-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Brain size={18} color="#af52de" />
            ML Academic Risk Early-Warning Classifier
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(stats?.riskAssessments || []).slice(0, 6).map((r) => (
              <div key={r.studentRef} style={{ padding: 11, borderRadius: 12, border: '1px solid var(--ui-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <div>
                    <strong>{r.name}</strong> <span className="ui-muted">({r.className})</span>
                  </div>
                  <span
                    className={`ui-badge ${
                      r.tier === 'Critical'
                        ? 'ui-badge-red'
                        : r.tier === 'High'
                          ? 'ui-badge-orange'
                          : r.tier === 'Moderate'
                            ? 'ui-badge-blue'
                            : 'ui-badge-green'
                    }`}
                  >
                    {r.riskScore}/100 · {r.tier}
                  </span>
                </div>
                <div className="ui-muted">
                  Avg Score: {r.avgScore}% · Attendance: {r.attendanceRate}% · {r.factors[0]}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Faculty Leaves + MCDA Substitute Recommender */}
        <section className="ui-card">
        <h2 className="ui-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <UserCheck size={18} color="#0071e3" />
          Faculty Leave Requests & ML Substitute Recommender
        </h2>

        {leaves.length === 0 ? (
          <p className="ui-muted">No faculty leave requests submitted yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {leaves.map((lv) => {
              const recs = substitutesByLeave[lv._id] || [];
              return (
                <div key={lv._id} style={{ padding: 16, borderRadius: 14, border: '1px solid var(--ui-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong>{lv.teacherName}</strong> ({lv.subject || 'Faculty'}) ·{' '}
                      <span className="ui-muted">{lv.startDate} to {lv.endDate}</span>
                      <div style={{ fontSize: 13.5, marginTop: 4 }}>{lv.reason}</div>
                      {lv.substituteTeacherName && (
                        <div className="ui-badge ui-badge-green" style={{ marginTop: 6 }}>
                          Substitute Assigned: {lv.substituteTeacherName}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className={`ui-badge ${lv.status === 'approved' ? 'ui-badge-green' : lv.status === 'rejected' ? 'ui-badge-red' : 'ui-badge-orange'}`}>
                        {lv.status}
                      </span>
                      <button type="button" className="ui-btn ui-btn-tinted ui-btn-sm" onClick={() => findSubstitutes(lv._id)}>
                        <Sparkles size={14} /> Recommend Substitute (ML)
                      </button>
                      {lv.status === 'pending' && (
                        <>
                          <button type="button" className="ui-btn ui-btn-success ui-btn-sm" onClick={() => handleLeaveAction(lv._id, 'approved')}>
                            <Check size={14} /> Approve
                          </button>
                          <button type="button" className="ui-btn ui-btn-danger ui-btn-sm" onClick={() => handleLeaveAction(lv._id, 'rejected')}>
                            <X size={14} /> Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {recs.length > 0 && (
                    <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--ui-border)' }}>
                      <div className="ui-muted" style={{ fontWeight: 600, marginBottom: 8 }}>
                        Top MCDA Substitute Candidates (Clash-Checked):
                      </div>
                      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                        {recs.slice(0, 3).map((rec) => (
                          <div key={rec.teacherRef} style={{ padding: 10, borderRadius: 10, background: 'var(--ui-canvas)', border: '1px solid var(--ui-border)', minWidth: 220 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                              <strong>{rec.name}</strong>
                              <span className="ui-badge ui-badge-blue">{rec.matchScore} pts</span>
                            </div>
                            <div className="ui-muted" style={{ fontSize: 12, marginBottom: 8 }}>{rec.rationale}</div>
                            <button
                              type="button"
                              className="ui-btn ui-btn-primary ui-btn-sm"
                              onClick={() => handleLeaveAction(lv._id, 'approved', rec.teacherRef)}
                            >
                              Approve & Assign
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
