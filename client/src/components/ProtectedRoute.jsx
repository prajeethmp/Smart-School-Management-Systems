import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ role, children }) {
  const { user, schoolSession } = useAuth();

  if (!schoolSession) {
    return <Navigate to="/" replace />;
  }
  if (!user) {
    return <Navigate to="/portal" replace />;
  }
  if (role && user.role !== role) {
    return <Navigate to={`/${user.role}`} replace />;
  }

  return children;
}
