import React, { createContext, useContext, useState } from 'react';
import { apiRequest } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [schoolSession, setSchoolSession] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('smart_school_gate_info') || 'null');
    } catch {
      return null;
    }
  });

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('smart_school_user') || 'null');
    } catch {
      return null;
    }
  });

  const loginSchool = async ({ schoolId, schoolPassword }) => {
    const data = await apiRequest('/auth/school-login', {
      method: 'POST',
      body: { schoolId, schoolPassword },
    });
    localStorage.setItem('smart_school_gate_token', data.schoolToken);
    localStorage.setItem('smart_school_gate_info', JSON.stringify(data.school));
    setSchoolSession(data.school);
    return data;
  };

  const registerSchool = async (payload) => {
    const data = await apiRequest('/auth/register-school', {
      method: 'POST',
      body: payload,
    });
    localStorage.setItem('smart_school_gate_token', data.schoolToken);
    localStorage.setItem('smart_school_gate_info', JSON.stringify(data.school));
    setSchoolSession(data.school);
    return data;
  };

  const loginPortal = async (payload) => {
    const gateToken = localStorage.getItem('smart_school_gate_token');
    const data = await apiRequest('/auth/portal-login', {
      method: 'POST',
      body: payload,
      tokenOverride: gateToken,
    });
    localStorage.setItem('smart_school_token', data.token);
    localStorage.setItem('smart_school_user', JSON.stringify(data.user));
    setUser(data.user);
    return data;
  };

  const logoutPortal = () => {
    localStorage.removeItem('smart_school_token');
    localStorage.removeItem('smart_school_user');
    setUser(null);
  };

  const logoutSchool = () => {
    logoutPortal();
    localStorage.removeItem('smart_school_gate_token');
    localStorage.removeItem('smart_school_gate_info');
    setSchoolSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        schoolSession,
        user,
        loginSchool,
        registerSchool,
        loginPortal,
        logoutPortal,
        logoutSchool,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
