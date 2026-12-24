import React, { useEffect, useRef } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { showToast } from './ToastHost.jsx';

function AccessDeniedRedirect({ message, fallbackPath }) {
  const navigate = useNavigate();
  const notifiedRef = useRef(false);

  useEffect(() => {
    if (!notifiedRef.current) {
      notifiedRef.current = true;
      showToast('error', message || 'Bạn không có quyền truy cập trang này!');
    }
    navigate(fallbackPath || '/', { replace: true });
  }, [navigate, message, fallbackPath]);

  return null;
}

export default function ProtectedRoute({ allowedRole, denyRoles = [], children }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (user && Array.isArray(denyRoles) && denyRoles.includes(user.role)) {
    const fallback =
      user.role === 'ADMIN'
        ? '/admin/dashboard'
        : user.role === 'EMPLOYER'
        ? '/employer/dashboard'
        : user.role === 'INTERVIEWER'
        ? '/interviewer/dashboard'
        : '/';
    return (
      <AccessDeniedRedirect
        message="Quản trị viên không có quyền xem CV ứng viên hoặc lịch phỏng vấn của nhà tuyển dụng!"
        fallbackPath={fallback}
      />
    );
  }

  if (allowedRole) {
    const roles = Array.isArray(allowedRole) ? allowedRole : [allowedRole];
    if (user?.role === 'ADMIN') {
      return children;
    }
    const isAllowed =
      roles.includes(user?.role) ||
      (roles.includes('INTERVIEWER') && Boolean(user?.isInterviewer));
    if (user && !isAllowed) {
      const fallback =
        user.role === 'EMPLOYER'
          ? '/employer/dashboard'
          : user.role === 'INTERVIEWER'
          ? '/interviewer/dashboard'
          : '/';
      return (
        <AccessDeniedRedirect
          message="Bạn không có quyền truy cập trang này!"
          fallbackPath={fallback}
        />
      );
    }
  }

  return children;
}
