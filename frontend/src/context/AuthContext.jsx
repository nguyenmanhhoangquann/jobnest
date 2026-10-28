import React, { createContext, useContext, useState } from 'react';
import authApi from '../api/authApi.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('jn_user');
      if (savedUser) return JSON.parse(savedUser);
      // Tự động khởi tạo phiên mẫu nhà tuyển dụng khi truy cập trực tiếp route /employer
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/employer')) {
        const demoUser = {
          id: 2,
          username: 'tuyendung',
          role: 'EMPLOYER',
          fullName: 'Ban Tuyển Dụng FPT',
          displayName: 'FPT Software',
          companyName: 'TẬP ĐOÀN CÔNG NGHỆ FPT',
        };
        try {
          localStorage.setItem('jn_user', JSON.stringify(demoUser));
          localStorage.setItem('jn_token', 'demo_employer_token');
        } catch {}
        return demoUser;
      }
      return null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => {
    const savedToken = localStorage.getItem('jn_token');
    if (savedToken) return savedToken;
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/employer')) {
      return 'demo_employer_token';
    }
    return null;
  });

  const login = async (username, password) => {
    const res = await authApi.login({ username, password });
    localStorage.setItem('jn_token', res.token);
    localStorage.setItem('jn_user', JSON.stringify(res.user));
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const register = async (formData) => {
    const res = await authApi.register(formData);
    return res;
  };

  const logout = () => {
    localStorage.removeItem('jn_token');
    localStorage.removeItem('jn_user');
    setToken(null);
    setUser(null);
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
        login,
        register,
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
      login: async () => {},
      register: async () => {},
      logout: () => {},
    };
  }
  return ctx;
}
