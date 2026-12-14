import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, GraduationCap, Shield, UserCheck, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function PortalSelect() {
  const { schoolSession, loginPortal, logoutSchool } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState('admin');
  const [adminId, setAdminId] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!schoolSession) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginPortal({
        role,
        adminId: role === 'admin' ? adminId : undefined,
        phone: role !== 'admin' ? phone : undefined,
        password,
      });
      navigate(`/${role}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fillDemoRole = (targetRole) => {
    setRole(targetRole);
    setError('');
    if (targetRole === 'admin') {
      setAdminId('admin');
      setPassword('admin123');
    } else if (targetRole === 'teacher') {
      setPhone('9820011111');
      setPassword('teacher123');
    } else {
      setPhone('9820022222');
      setPassword('student123');
    }
  };

  return (
    <div className="ui-auth-hero">
      <div className="ui-auth-scrim" />

      <header className="ui-auth-topbar">
        <button
          type="button"
          className="ui-auth-brand-pill"
          style={{ cursor: 'pointer' }}
          onClick={() => {
            logoutSchool();
            navigate('/');
          }}
        >
          <ArrowLeft size={16} color="#0071e3" />
          <span>Switch School ({schoolSession.schoolId})</span>
        </button>
      </header>

      <main className="ui-auth-stage">
        <section className="ui-auth-editorial">
          <div className="ui-auth-eyebrow">
            <GraduationCap size={14} />
            {schoolSession.name}
          </div>
          <h1 className="ui-auth-headline">Select Your Portal.</h1>
          <p className="ui-auth-lead">
            {schoolSession.motto || 'Choose Administrator, Faculty, or Student/Parent access to launch your workspace.'}
          </p>
        </section>

        <section className="ui-glass-card">
          <div className="ui-glass-card-header">
            <h2 className="ui-glass-card-title">Step 2 · Portal Sign In</h2>
            <p className="ui-glass-card-sub">
              Signed into <strong>{schoolSession.name}</strong> ({schoolSession.schoolId})
            </p>
          </div>

          <div className="ui-portal-grid" role="tablist" aria-label="Portal Type">
            <button
              type="button"
              role="tab"
              aria-selected={role === 'admin'}
              className={`ui-portal-tile ${role === 'admin' ? 'active' : ''}`}
              onClick={() => {
                setRole('admin');
                setError('');
              }}
            >
              <Shield size={20} />
              <span>Admin</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === 'teacher'}
              className={`ui-portal-tile ${role === 'teacher' ? 'active' : ''}`}
              onClick={() => {
                setRole('teacher');
                setError('');
              }}
            >
              <UserCheck size={20} />
              <span>Teacher</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={role === 'student'}
              className={`ui-portal-tile ${role === 'student' ? 'active' : ''}`}
              onClick={() => {
                setRole('student');
                setError('');
              }}
            >
              <Users size={20} />
              <span>Student / Parent</span>
            </button>
          </div>

          {error && (
            <div className="ui-alert ui-alert-error" style={{ marginBottom: 14 }}>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {role === 'admin' ? (
              <div className="ui-field">
                <label className="ui-label" htmlFor="portal-admin-id">Admin ID</label>
                <input
                  id="portal-admin-id"
                  className="ui-input"
                  placeholder="Enter Admin ID (e.g. admin)"
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  required
                />
              </div>
            ) : (
              <div className="ui-field">
                <label className="ui-label" htmlFor="portal-phone">Registered Phone Number</label>
                <input
                  id="portal-phone"
                  className="ui-input"
                  placeholder={role === 'teacher' ? 'e.g. 9820011111' : 'e.g. 9820022222'}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="ui-field">
              <label className="ui-label" htmlFor="portal-pass">Password</label>
              <input
                id="portal-pass"
                type="password"
                className="ui-input"
                placeholder="Enter portal password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="ui-btn ui-btn-primary"
              style={{ width: '100%', padding: '12px 16px' }}
              disabled={loading}
            >
              {loading ? 'Signing in...' : `Enter ${role === 'student' ? 'Student / Parent' : role.charAt(0).toUpperCase() + role.slice(1)} Portal`}
              <ArrowRight size={16} />
            </button>
          </form>

          {schoolSession.schoolId === 'RCIS01' && (
            <div className="ui-demo-box">
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Quick-Fill RCIS01 Demo Credentials:</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="ui-btn ui-btn-tinted ui-btn-sm" onClick={() => fillDemoRole('admin')}>
                  Admin (admin)
                </button>
                <button type="button" className="ui-btn ui-btn-tinted ui-btn-sm" onClick={() => fillDemoRole('teacher')}>
                  Teacher (9820011111)
                </button>
                <button type="button" className="ui-btn ui-btn-tinted ui-btn-sm" onClick={() => fillDemoRole('student')}>
                  Student (9820022222)
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
