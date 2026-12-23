import React, { createContext, useContext, useState } from 'react';
import authApi from '../api/authApi.js';

const AuthContext = createContext(null);
const USE_MOCK = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_MOCK) !== 'false';

function isPoisonedMockToken(tok) {
  if (!tok || USE_MOCK) return false;
  return tok === 'mock-jwt-token-jobnest-2026' || String(tok).startsWith('jwt_google_live_');
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => {
    try {
      const savedToken = localStorage.getItem('jn_token');
      if (isPoisonedMockToken(savedToken)) {
        localStorage.removeItem('jn_token');
        localStorage.removeItem('jn_user');
        return null;
      }
      return savedToken || null;
    } catch {
      return null;
    }
  });

  const [user, setUser] = useState(() => {
    try {
      const savedToken = localStorage.getItem('jn_token');
      if (!savedToken || isPoisonedMockToken(savedToken)) {
        return null;
      }
      const savedUser = localStorage.getItem('jn_user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const notifyAuthChange = () => {
    try {
      window.dispatchEvent(new Event('auth-user-changed'));
      window.dispatchEvent(new Event('saved-jobs-updated'));
      window.dispatchEvent(new Event('followed-companies-updated'));
    } catch {}
  };

  const login = async (username, password) => {
    const res = await authApi.login({ username, password });
    localStorage.setItem('jn_token', res.token);
    localStorage.setItem('jn_user', JSON.stringify(res.user));
    setToken(res.token);
    setUser(res.user);
    notifyAuthChange();
    return res.user;
  };

  const register = async (formData) => {
    const res = await authApi.register(formData);
    if (res?.token && res?.user) {
      localStorage.setItem('jn_token', res.token);
      localStorage.setItem('jn_user', JSON.stringify(res.user));
      setToken(res.token);
      setUser(res.user);
      notifyAuthChange();
    }
    return res;
  };

  const loginWithGoogle = async (googleAuth, role = 'CANDIDATE') => {
    const roleUpper = role ? role.toUpperCase() : 'CANDIDATE';
    const payload = {
      accessToken: googleAuth?.accessToken || '',
      idToken: googleAuth?.idToken || '',
      role: roleUpper,
      companyName: googleAuth?.companyName || (roleUpper === 'EMPLOYER' ? 'Doanh Nghiệp Tuyển Dụng' : ''),
    };

    const res = await authApi.loginGoogle(payload);
    localStorage.setItem('jn_token', res.token);
    localStorage.setItem('jn_user', JSON.stringify(res.user));
    setToken(res.token);
    setUser(res.user);
    notifyAuthChange();
    return res.user;
  };

  const updateUser = (nextUser) => {
    if (!nextUser) return;
    setUser((prev) => {
      const merged = { ...(prev || {}), ...nextUser };
      try {
        localStorage.setItem('jn_user', JSON.stringify(merged));
      } catch {}
      return merged;
    });
  };

  const logout = () => {
    localStorage.removeItem('jn_token');
    localStorage.removeItem('jn_user');
    setToken(null);
    setUser(null);
    notifyAuthChange();
  };

  const applyAuthSession = (newToken, newUser) => {
    if (newToken) {
      localStorage.setItem('jn_token', newToken);
      setToken(newToken);
    }
    if (newUser) {
      localStorage.setItem('jn_user', JSON.stringify(newUser));
      setUser(newUser);
    }
    notifyAuthChange();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuth: !!user,
        isAuthenticated: !!user,
        isCandidate: user?.role === 'CANDIDATE',
        isEmployer: user?.role === 'EMPLOYER',
        isAdmin: user?.role === 'ADMIN',
        isInterviewer: user?.role === 'INTERVIEWER' || Boolean(user?.isInterviewer),
        login,
        register,
        loginWithGoogle,
        updateUser,
        applyAuthSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return {
      user: null,
      isAuth: false,
      isAuthenticated: false,
      isCandidate: false,
      isEmployer: false,
      isAdmin: false,
      isInterviewer: false,
      login: async () => {},
      register: async () => {},
      loginWithGoogle: async () => {},
      updateUser: () => {},
      applyAuthSession: () => {},
      logout: () => {},
    };
  }
  return ctx;
}
