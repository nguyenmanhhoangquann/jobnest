import React, { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { LuMenu, LuX } from 'react-icons/lu';
import { useAuth } from '../../context/AuthContext.jsx';
import BackToTopButton from '../common/BackToTopButton.jsx';
import '../../styles/admin-control-room.css';
import '../../styles/employer-workspace.css';
import '../../styles/swiss-workspace.css';
import '../../styles/admin-enterprise.css';

const PAGE_TITLES = {
  '/employer/dashboard': 'Tổng quan tuyển dụng',
  '/employer/post-job': 'Đăng tin tuyển dụng',
  '/employer/applications': 'Hồ sơ ứng tuyển',
  '/employer/jobs': 'Tin tuyển dụng đã đăng',
  '/employer/company-profile': 'Hồ sơ công ty',
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const currentTitle = location.pathname.startsWith('/employer/edit-job')
    ? 'Chỉnh sửa tin tuyển dụng'
    : (PAGE_TITLES[location.pathname] || 'Cổng Nhà tuyển dụng');

  const displayName = user?.companyName || user?.fullName || 'Doanh nghiệp tuyển dụng';

  const navItems = [
    { to: '/employer/dashboard', label: 'Tổng quan' },
    { to: '/employer/applications', label: 'Hồ sơ ứng tuyển' },
    { to: '/employer/jobs', label: 'Tin đã đăng' },
    { to: '/employer/company-profile', label: 'Hồ sơ công ty' },
  ];

  return (
    <div className="jn-admin-root jn-ent-admin dashboard-container">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="jn-admin-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Slim Dark Sidebar (212px) — Synced 100% with Admin */}
      <aside className={`jn-admin-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="jn-admin-brand">
          <Link to="/" className="ent-brand-logo-wrap">
            <img
              src="/images/jobnest-logo-darkmode.png"
              alt="JobNest Employer"
              className="ent-brand-logo-img"
            />
          </Link>
          <button
            type="button"
            className="jn-admin-close-btn d-lg-none"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Đóng menu"
          >
            <LuX />
          </button>
        </div>

        {/* 1 nút hành động chính nổi bật nhất */}
        <Link
          to="/employer/post-job"
          className="ent-sidebar-cta"
          onClick={() => setMobileMenuOpen(false)}
        >
          + Đăng tin mới
        </Link>

        <div className="ent-sidebar-section-label">Tuyển dụng</div>

        {/* Danh mục tinh gọn — chỉ chữ rõ nét, gỡ icon thừa */}
        <nav className="jn-admin-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `jn-admin-nav-btn text-decoration-none ${isActive ? 'active' : ''}`
              }
            >
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Footer siêu gọn */}
        <div className="ent-sidebar-footer">
          <div className="ent-sidebar-user">
            <div className="ent-sidebar-user-name" title={displayName}>
              {displayName}
            </div>
            <div className="ent-sidebar-user-role">Nhà tuyển dụng</div>
          </div>
          <div className="ent-sidebar-text-links">
            <Link to="/" className="ent-sidebar-text-link">
              Sàn việc làm
            </Link>
            <button
              type="button"
              className="ent-sidebar-text-link danger"
              onClick={handleLogout}
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="jn-admin-main">
        {/* Slim Crisp Top Header (58px) */}
        <header className="jn-admin-header">
          <div className="jn-admin-header-left" style={{ minWidth: 0 }}>
            <button
              type="button"
              className="jn-admin-menu-toggle"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu"
            >
              <LuMenu />
            </button>
            <h1 className="ent-header-title">{currentTitle}</h1>
          </div>

          <div className="jn-admin-header-right">
            <span className="ent-header-sub d-none d-md-inline text-truncate" style={{ maxWidth: '280px' }}>
              {displayName}
            </span>
          </div>
        </header>

        {/* Unified Content Container */}
        <main className="jn-admin-content-container dashboard-main">
          <Outlet />

          <footer className="mt-4 pt-3 border-top d-flex flex-column flex-sm-row align-items-center justify-content-between small text-muted">
            <span>JobNest · Cổng Nhà tuyển dụng</span>
            <span>Đồng bộ dữ liệu thời gian thực</span>
          </footer>
        </main>
      </div>

      <BackToTopButton />
    </div>
  );
}
