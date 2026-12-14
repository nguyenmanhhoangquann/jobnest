import React, { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  LuLayoutDashboard,
  LuCirclePlus,
  LuFileText,
  LuBriefcase,
  LuBuilding2,
  LuExternalLink,
  LuLogOut,
  LuMenu,
  LuX,
  LuChevronDown,
} from 'react-icons/lu';
import { useAuth } from '../../context/AuthContext.jsx';
import BackToTopButton from '../common/BackToTopButton.jsx';
import '../../styles/admin-control-room.css';
import '../../styles/employer-workspace.css';
import '../../styles/swiss-workspace.css';

const PAGE_TITLES = {
  '/employer/dashboard': 'Tổng quan',
  '/employer/post-job': 'Đăng tin tuyển dụng',
  '/employer/applications': 'Hồ sơ ứng tuyển',
  '/employer/jobs': 'Tin tuyển dụng đã đăng',
  '/employer/company-profile': 'Hồ sơ doanh nghiệp',
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);

  const handleLogout = () => {
    setUserDropdownOpen(false);
    logout();
    navigate('/login');
  };

  const currentTitle = location.pathname.startsWith('/employer/edit-job')
    ? 'Chỉnh sửa tin tuyển dụng'
    : (PAGE_TITLES[location.pathname] || 'Cổng Nhà tuyển dụng');

  const displayName = user?.companyName || user?.fullName || 'Doanh nghiệp tuyển dụng';
  const initials = (displayName || 'NT')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  const navItems = [
    { to: '/employer/dashboard', label: 'Tổng quan', icon: LuLayoutDashboard },
    { to: '/employer/post-job', label: 'Đăng tin tuyển dụng', icon: LuCirclePlus },
    { to: '/employer/applications', label: 'Hồ sơ ứng tuyển', icon: LuFileText },
    { to: '/employer/jobs', label: 'Tin đã đăng', icon: LuBriefcase },
    { to: '/employer/company-profile', label: 'Hồ sơ công ty', icon: LuBuilding2 },
  ];

  return (
    <div className="jn-admin-root dashboard-container">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="jn-admin-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Unified Sidebar — Identical to Admin Control Room */}
      <aside className={`jn-admin-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="jn-admin-brand">
          <Link to="/" className="d-flex align-items-center gap-2 text-decoration-none">
            <img
              src="/images/jobnest-logo.png"
              alt="JobNest - Nền tảng tuyển dụng thông minh"
              className="jn-admin-home-logo"
            />
            <span className="jn-admin-brand-tag">NTD</span>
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

        <div className="jn-admin-nav-title">Không gian làm việc</div>

        <nav className="jn-admin-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `jn-admin-nav-btn text-decoration-none ${isActive ? 'active' : ''}`
                }
              >
                <Icon className="jn-admin-nav-icon" />
                <span className="jn-admin-nav-label">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Quiet Swiss Sidebar Footer */}
        <div className="sg-sidebar-footer">
          <Link to="/" className="jn-admin-nav-btn text-decoration-none">
            <LuExternalLink className="jn-admin-nav-icon" />
            <span className="jn-admin-nav-label">Xem sàn việc làm</span>
          </Link>
          <button
            type="button"
            className="jn-admin-nav-btn"
            onClick={handleLogout}
          >
            <LuLogOut className="jn-admin-nav-icon" />
            <span className="jn-admin-nav-label">Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell — Identical to Admin Control Room */}
      <div className="jn-admin-main">
        {/* Sticky Top Header */}
        <header className="jn-admin-header">
          <div className="jn-admin-header-left">
            <button
              type="button"
              className="jn-admin-menu-toggle"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu"
            >
              <LuMenu />
            </button>
            <div className="jn-admin-breadcrumb">
              <span>JobNest</span>
              <span>/</span>
              <span className="jn-admin-breadcrumb-active">{currentTitle}</span>
            </div>
          </div>

          <div className="jn-admin-header-right">
            <Link
              to="/"
              className="jn-btn jn-btn-outline d-none d-md-inline-flex text-decoration-none"
              style={{ fontSize: '13px', padding: '7px 12px' }}
            >
              <LuExternalLink size={14} />
              <span>Xem sàn việc làm</span>
            </Link>

            {location.pathname !== '/employer/post-job' && (
              <Link
                to="/employer/post-job"
                className="jn-btn jn-btn-primary d-none d-sm-inline-flex text-decoration-none"
                style={{ fontSize: '13px', padding: '7px 14px' }}
              >
                <LuCirclePlus size={14} />
                <span>Đăng tin mới</span>
              </Link>
            )}

            {/* User Profile Dropdown */}
            <div className="jn-admin-user-profile">
              <button
                type="button"
                className="jn-admin-user-trigger"
                onClick={() => setUserDropdownOpen((v) => !v)}
              >
                <div className="jn-admin-user-avatar">{initials}</div>
                <div className="jn-admin-user-info d-none d-sm-flex">
                  <span className="jn-admin-user-name text-truncate" style={{ maxWidth: '150px' }}>
                    {displayName}
                  </span>
                  <span className="jn-admin-user-role">Nhà tuyển dụng</span>
                </div>
                <LuChevronDown size={14} className="text-muted d-none d-sm-block" />
              </button>

              {userDropdownOpen && (
                <div className="jn-admin-dropdown">
                  <Link
                    to="/"
                    className="jn-admin-dropdown-item text-decoration-none"
                    onClick={() => setUserDropdownOpen(false)}
                  >
                    <LuExternalLink size={15} />
                    <span>Về trang chủ JobNest</span>
                  </Link>
                  <button
                    type="button"
                    className="jn-admin-dropdown-item danger"
                    onClick={handleLogout}
                  >
                    <LuLogOut size={15} />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Unified Content Container */}
        <main className="jn-admin-content-container dashboard-main">
          <Outlet />

          <footer className="mt-4 pt-3 border-top d-flex flex-column flex-sm-row align-items-center justify-content-between small text-muted">
            <span>JobNest Employer Workspace · Cổng quản trị tuyển dụng</span>
            <span>Đồng bộ dữ liệu thời gian thực</span>
          </footer>
        </main>
      </div>

      <BackToTopButton />
    </div>
  );
}
