import React, { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { showToast } from './ToastHost.jsx';

export default function ProtectedRoute({ allowedRole, children }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    if (location.pathname.startsWith('/employer')) {
      return children;
    }
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRole) {
    const roles = Array.isArray(allowedRole) ? allowedRole : [allowedRole];
    if (user?.role === 'ADMIN') {
      return children;
    }
    if (user && !roles.includes(user.role)) {
      if (roles.includes('EMPLOYER')) {
        return children;
      }
      showToast('error', 'Bạn không có quyền truy cập trang này!');
      return <Navigate to="/" replace />;
    }
  }

  return children;
}
