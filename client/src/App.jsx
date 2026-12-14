import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';

import SchoolLogin from './pages/auth/SchoolLogin';
import RegisterSchool from './pages/auth/RegisterSchool';
import PortalSelect from './pages/auth/PortalSelect';

import AdminOverview from './pages/admin/AdminOverview';
import Teachers from './pages/admin/Teachers';
import Students from './pages/admin/Students';
import Classes from './pages/admin/Classes';
import Assign from './pages/admin/Assign';
import Timetable from './pages/admin/Timetable';
import RoutePlanner from './pages/admin/RoutePlanner';
import Messaging from './pages/admin/Messaging';
import AdminResults from './pages/admin/Results';
import Statistics from './pages/admin/Statistics';

import Attendance from './pages/teacher/Attendance';
import Leave from './pages/teacher/Leave';
import Marks from './pages/teacher/Marks';
import TeacherHomework from './pages/teacher/Homework';
import TeacherTimetable from './pages/teacher/Timetable';
import Communication from './pages/teacher/Communication';

import StudentTimetable from './pages/student/Timetable';
import StudentRoutes from './pages/student/Routes';
import StudentResults from './pages/student/Results';
import StudentHomework from './pages/student/Homework';
import Notifications from './pages/student/Notifications';
import Requests from './pages/student/Requests';

function PortalLayout({ role, children }) {
  return (
    <ProtectedRoute role={role}>
      <Navbar>{children}</Navbar>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<SchoolLogin />} />
          <Route path="/register" element={<RegisterSchool />} />
          <Route path="/portal" element={<PortalSelect />} />

          {/* Admin Portal */}
          <Route path="/admin" element={<PortalLayout role="admin"><AdminOverview /></PortalLayout>} />
          <Route path="/admin/teachers" element={<PortalLayout role="admin"><Teachers /></PortalLayout>} />
          <Route path="/admin/students" element={<PortalLayout role="admin"><Students /></PortalLayout>} />
          <Route path="/admin/classes" element={<PortalLayout role="admin"><Classes /></PortalLayout>} />
          <Route path="/admin/assign" element={<PortalLayout role="admin"><Assign /></PortalLayout>} />
          <Route path="/admin/timetable" element={<PortalLayout role="admin"><Timetable /></PortalLayout>} />
          <Route path="/admin/routes" element={<PortalLayout role="admin"><RoutePlanner /></PortalLayout>} />
          <Route path="/admin/messaging" element={<PortalLayout role="admin"><Messaging /></PortalLayout>} />
          <Route path="/admin/results" element={<PortalLayout role="admin"><AdminResults /></PortalLayout>} />
          <Route path="/admin/statistics" element={<PortalLayout role="admin"><Statistics /></PortalLayout>} />

          {/* Teacher Portal */}
          <Route path="/teacher" element={<PortalLayout role="teacher"><Attendance /></PortalLayout>} />
          <Route path="/teacher/marks" element={<PortalLayout role="teacher"><Marks /></PortalLayout>} />
          <Route path="/teacher/homework" element={<PortalLayout role="teacher"><TeacherHomework /></PortalLayout>} />
          <Route path="/teacher/timetable" element={<PortalLayout role="teacher"><TeacherTimetable /></PortalLayout>} />
          <Route path="/teacher/leave" element={<PortalLayout role="teacher"><Leave /></PortalLayout>} />
          <Route path="/teacher/communication" element={<PortalLayout role="teacher"><Communication /></PortalLayout>} />

          {/* Student & Parent Portal */}
          <Route path="/student" element={<PortalLayout role="student"><StudentTimetable /></PortalLayout>} />
          <Route path="/student/routes" element={<PortalLayout role="student"><StudentRoutes /></PortalLayout>} />
          <Route path="/student/results" element={<PortalLayout role="student"><StudentResults /></PortalLayout>} />
          <Route path="/student/homework" element={<PortalLayout role="student"><StudentHomework /></PortalLayout>} />
          <Route path="/student/notifications" element={<PortalLayout role="student"><Notifications /></PortalLayout>} />
          <Route path="/student/requests" element={<PortalLayout role="student"><Requests /></PortalLayout>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
