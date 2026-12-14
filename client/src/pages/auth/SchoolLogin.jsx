import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Brain,
  CheckSquare,
  Eye,
  EyeOff,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';

export default function SchoolLogin() {
  const { loginSchool } = useAuth();
  const navigate = useNavigate();

  const [schoolId, setSchoolId] = useState('');
  const [schoolPassword, setSchoolPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginSchool({ schoolId, schoolPassword });
      navigate('/portal');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFillDemo = async () => {
    setError('');
    try {
      await apiRequest('/auth/seed-demo', { method: 'POST' });
    } catch {
      // already seeded on startup
    }
    setSchoolId('RCIS01');
    setSchoolPassword('school123');
  };

  return (
    <div className="ui-auth-hero">
      <div className="ui-auth-scrim" />

      {/* Top Glass Navigation Bar */}
      <header className="ui-auth-topbar">
        <div className="ui-auth-brand-pill">
          <GraduationCap size={18} color="#0071e3" />
          <span>Smart School OS</span>
          <span className="ui-badge ui-badge-blue" style={{ padding: '2px 8px' }}>
            AI & ML
          </span>
        </div>
      </header>

      {/* Main Split Editorial & Frosted Glass Login Card */}
      <main className="ui-auth-stage">
        <section className="ui-auth-editorial">
          <div className="ui-auth-eyebrow">
            <Sparkles size={14} />
            Rustomjee Cambridge International Campus Platform
          </div>
          <h1 className="ui-auth-headline">
            Intelligent Campus Management, Reimagined.
          </h1>
          <p className="ui-auth-lead">
            Unified Administration, Faculty, and Student Portals powered by embedded Generative AI workflows, statistical Machine Learning models, rapid roll call attendance, and clash-free timetables.
          </p>
          <div className="ui-auth-feature-pills">
            <span className="ui-auth-feature-chip">
              <Sparkles size={13} /> Gemini AI Workflows
            </span>
            <span className="ui-auth-feature-chip">
              <Brain size={13} /> 3 Embedded ML Models
            </span>
            <span className="ui-auth-feature-chip">
              <CheckSquare size={13} /> OSM Route Planner
            </span>
            <span className="ui-auth-feature-chip">
              <ShieldCheck size={13} /> Clash-Free Timetables
            </span>
          </div>
        </section>

        <section className="ui-glass-card" aria-label="School Sign In">
          <div className="ui-glass-card-header">
            <h2 className="ui-glass-card-title">Sign in to School</h2>
            <p className="ui-glass-card-sub">
              Step 1 · Verify your institution ID & school access password
            </p>
          </div>

          {error && (
            <div className="ui-alert ui-alert-error" style={{ marginBottom: 14 }}>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="ui-field">
              <label className="ui-label" htmlFor="schoolId">
                School ID
              </label>
              <input
                id="schoolId"
                type="text"
                className="ui-input"
                placeholder="e.g. RCIS01"
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                required
              />
            </div>

            <div className="ui-field">
              <label className="ui-label" htmlFor="schoolPassword">
                School Password
              </label>
              <div className="ui-input-group">
                <input
                  id="schoolPassword"
                  type={showPassword ? 'text' : 'password'}
                  className="ui-input"
                  placeholder="Enter institution password"
                  value={schoolPassword}
                  onChange={(e) => setSchoolPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="ui-input-addon-btn"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="ui-btn ui-btn-primary"
              style={{ width: '100%', padding: '12px 16px', marginTop: 4 }}
              disabled={loading}
            >
              {loading ? 'Verifying School...' : 'Continue to Portal'}
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="ui-demo-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <strong>Demo Campus Ready:</strong> <code>RCIS01</code> / <code>school123</code>
              </div>
              <button
                type="button"
                className="ui-btn ui-btn-tinted ui-btn-sm"
                onClick={handleFillDemo}
              >
                Auto-Fill
              </button>
            </div>
          </div>

          <div
            style={{
              marginTop: 18,
              paddingTop: 14,
              borderTop: '1px solid var(--ui-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 13,
            }}
          >
            <span className="ui-muted">New institution?</span>
            <Link to="/register" style={{ fontWeight: 600 }}>
              Register a School →
            </Link>
          </div>
        </section>
      </main>

      <footer className="ui-auth-footer">
        <span>Rustomjee Cambridge International School · Campus Edition</span>
        <span>MongoDB Powered · AI & ML Campus Suite</span>
      </footer>
    </div>
  );
}
