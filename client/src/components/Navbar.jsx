import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CalendarClock,
  CheckSquare,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Link2,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const PORTAL_NAV = {
  admin: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/teachers', label: 'Teachers', icon: UserCheck },
    { to: '/admin/students', label: 'Students', icon: Users },
    { to: '/admin/classes', label: 'Classes', icon: BookOpen },
    { to: '/admin/assign', label: 'Assign Subjects', icon: Link2 },
    { to: '/admin/timetable', label: 'Timetable AI', icon: CalendarClock },
    { to: '/admin/routes', label: 'Bus Stops & Routes', icon: MapPin },
    { to: '/admin/messaging', label: 'Messaging', icon: MessageSquare },
    { to: '/admin/results', label: 'Results', icon: Award },
    { to: '/admin/statistics', label: 'Analytics & ML', icon: BarChart3 },
  ],
  teacher: [
    { to: '/teacher', label: 'Rapid Attendance', icon: CheckSquare, end: true },
    { to: '/teacher/marks', label: 'Marks & AI Remarks', icon: Award },
    { to: '/teacher/homework', label: 'Homework AI', icon: Sparkles },
    { to: '/teacher/timetable', label: 'My Timetable', icon: Calendar },
    { to: '/teacher/leave', label: 'Leave Requests', icon: CalendarClock },
    { to: '/teacher/communication', label: 'Parent & Class Chat', icon: MessageSquare },
  ],
  student: [
    { to: '/student', label: 'Timetable', icon: Calendar, end: true },
    { to: '/student/routes', label: 'Bus Stops & Routes', icon: MapPin },
    { to: '/student/results', label: 'Results & Forecast', icon: Award },
    { to: '/student/homework', label: 'Homework & AI Tutor', icon: BookOpen },
    { to: '/student/notifications', label: 'Notifications', icon: Bell },
    { to: '/student/requests', label: 'Ask Teacher', icon: HelpCircle },
  ],
};

export default function Navbar({ children }) {
  const { user, logoutPortal, logoutSchool } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const items = PORTAL_NAV[user?.role] || [];
  const roleLabel =
    user?.role === 'admin'
      ? 'Administrator'
      : user?.role === 'teacher'
        ? 'Faculty Portal'
        : 'Student & Parent';

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleSwitchPortal = () => {
    logoutPortal();
    navigate('/portal');
  };

  const handleSignOutAll = () => {
    logoutSchool();
    navigate('/');
  };

  return (
    <div className="ui-shell">
      <aside className={`ui-sidebar ${mobileOpen ? 'open' : ''}`} aria-label="Portal Navigation">
        <div className="ui-sidebar-brand">
          <div className="ui-brand-icon">
            <GraduationCap size={20} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="ui-brand-title" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user?.schoolName || 'Smart School OS'}
            </div>
            <div className="ui-brand-meta">
              {user?.schoolId} · {roleLabel}
            </div>
          </div>
        </div>

        <div className="ui-nav-section-label">{roleLabel}</div>
        <nav className="ui-nav-list">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `ui-nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="ui-sidebar-footer">
          <div className="ui-user-chip">
            <div className="ui-user-avatar">{initials}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user?.name}
              </div>
              <div className="ui-muted" style={{ fontSize: 11.5 }}>
                {user?.className || user?.subject || user?.userId}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="ui-btn ui-btn-secondary ui-btn-sm"
              style={{ flex: 1 }}
              onClick={handleSwitchPortal}
            >
              Switch Portal
            </button>
            <button
              type="button"
              className="ui-btn ui-btn-danger ui-btn-sm"
              onClick={handleSignOutAll}
              title="Sign out of school"
              aria-label="Sign out of school"
            >
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </aside>

      <div className="ui-main">
        <header className="ui-mobile-header">
          <button
            type="button"
            className="ui-btn ui-btn-secondary ui-btn-sm"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            Menu
          </button>
          <span style={{ fontWeight: 700, fontSize: 14 }}>{user?.schoolName || 'Smart School OS'}</span>
          <span className="ui-badge ui-badge-blue">{roleLabel}</span>
        </header>

        <main className="ui-content">{children}</main>
      </div>
    </div>
  );
}
