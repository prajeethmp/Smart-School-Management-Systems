import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, CheckCircle2, GraduationCap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function RegisterSchool() {
  const { registerSchool } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    schoolName: '',
    schoolId: '',
    schoolPassword: '',
    adminId: 'admin',
    adminPassword: '',
    motto: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await registerSchool(form);
      navigate('/portal');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ui-auth-hero">
      <div className="ui-auth-scrim" />

      <header className="ui-auth-topbar">
        <Link to="/" className="ui-auth-brand-pill" style={{ textDecoration: 'none' }}>
          <ArrowLeft size={16} color="#0071e3" />
          <span>Back to School Sign In</span>
        </Link>
      </header>

      <main className="ui-auth-stage">
        <section className="ui-auth-editorial">
          <div className="ui-auth-eyebrow">
            <Building2 size={14} />
            Institution Onboarding
          </div>
          <h1 className="ui-auth-headline">Register Your School Workspace.</h1>
          <p className="ui-auth-lead">
            Provision an isolated campus environment with Admin, Faculty, and Student/Parent portals in under 30 seconds.
          </p>
        </section>

        <section className="ui-glass-card">
          <div className="ui-glass-card-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="ui-brand-icon" style={{ width: 34, height: 34 }}>
                <GraduationCap size={18} />
              </div>
              <div>
                <h2 className="ui-glass-card-title" style={{ fontSize: 20 }}>
                  Create School Account
                </h2>
                <p className="ui-glass-card-sub">Configure campus ID & master Admin credentials</p>
              </div>
            </div>
          </div>

          {error && (
            <div className="ui-alert ui-alert-error" style={{ marginBottom: 14 }}>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="ui-field">
              <label className="ui-label" htmlFor="reg-name">School Name</label>
              <input
                id="reg-name"
                className="ui-input"
                placeholder="e.g. Cambridge International Academy"
                value={form.schoolName}
                onChange={handleChange('schoolName')}
                required
              />
            </div>

            <div className="ui-grid-2">
              <div className="ui-field">
                <label className="ui-label" htmlFor="reg-id">School ID</label>
                <input
                  id="reg-id"
                  className="ui-input"
                  placeholder="e.g. CIA2026"
                  value={form.schoolId}
                  onChange={handleChange('schoolId')}
                  required
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="reg-spass">School Password</label>
                <input
                  id="reg-spass"
                  type="password"
                  className="ui-input"
                  placeholder="Shared gate password"
                  value={form.schoolPassword}
                  onChange={handleChange('schoolPassword')}
                  required
                />
              </div>
            </div>

            <div className="ui-grid-2">
              <div className="ui-field">
                <label className="ui-label" htmlFor="reg-aid">Admin ID</label>
                <input
                  id="reg-aid"
                  className="ui-input"
                  placeholder="e.g. admin"
                  value={form.adminId}
                  onChange={handleChange('adminId')}
                  required
                />
              </div>
              <div className="ui-field">
                <label className="ui-label" htmlFor="reg-apass">Admin Password</label>
                <input
                  id="reg-apass"
                  type="password"
                  className="ui-input"
                  placeholder="Master admin password"
                  value={form.adminPassword}
                  onChange={handleChange('adminPassword')}
                  required
                />
              </div>
            </div>

            <div className="ui-field">
              <label className="ui-label" htmlFor="reg-motto">School Motto (Optional)</label>
              <input
                id="reg-motto"
                className="ui-input"
                placeholder="Inspiring Excellence & Innovation"
                value={form.motto}
                onChange={handleChange('motto')}
              />
            </div>

            <button
              type="submit"
              className="ui-btn ui-btn-primary"
              style={{ width: '100%', padding: '12px 16px', marginTop: 6 }}
              disabled={loading}
            >
              <CheckCircle2 size={16} />
              {loading ? 'Provisioning School...' : 'Register & Continue'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
