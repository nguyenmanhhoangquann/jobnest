import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  LuMenu,
  LuX,
  LuPlus,
  LuBriefcase,
  LuUsers,
  LuBuilding2,
  LuChartNoAxesColumn,
  LuChevronRight,
  LuChevronDown,
  LuCircleHelp,
  LuBell,
  LuGlobe,
  LuUser,
  LuLogOut,
  LuShieldCheck,
  LuChartBar,
  LuCalendarClock,
  LuUserCheck,
  LuTrash2,
} from 'react-icons/lu';
import { useAuth } from '../../context/AuthContext.jsx';
import BackToTopButton from '../common/BackToTopButton.jsx';
import '../../styles/admin-control-room.css';
import '../../styles/employer-workspace.css';
import '../../styles/swiss-workspace.css';
import '../../styles/indeed-workspace.css';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [railExpanded, setRailExpanded] = useState(() => {
    try {
      return localStorage.getItem('jn_ind_rail_expanded') === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (accountRef.current && !accountRef.current.contains(e.target)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const toggleRail = () => {
    setRailExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('jn_ind_rail_expanded', String(next));
      } catch {}
      return next;
    });
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isAdmin = user?.role === 'ADMIN';
  const displayName = user?.companyName || user?.fullName || user?.username || 'Nhà tuyển dụng';
  const accountLabel = user?.email || user?.username || displayName;

  const navItems = [
    { to: '/employer/dashboard', label: 'Tổng quan', icon: LuChartNoAxesColumn },
    ...(isAdmin ? [{ to: '/admin?tab=moderation', label: 'Kiểm duyệt (Admin)', icon: LuShieldCheck }] : []),
    { to: '/employer/jobs', label: 'Tin tuyển dụng', icon: LuBriefcase },
    ...(!isAdmin
      ? [
          { to: '/employer/applications', label: 'Ứng viên', icon: LuUsers },
          { to: '/employer/interviews', label: 'Quản lý phỏng vấn', icon: LuCalendarClock },
        ]
      : []),
    { to: '/employer/employees', label: 'Quản lý nhân viên', icon: LuUserCheck },
    { to: '/employer/trash', label: 'Thùng rác', icon: LuTrash2 },
    { to: '/employer/company-profile', label: 'Hồ sơ công ty', icon: LuBuilding2 },
  ];

  const isExpandedView = railExpanded || mobileOpen;

  return (
    <div className={`ind-shell ${railExpanded ? 'is-expanded' : ''}`}>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="ind-rail-backdrop d-lg-none"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Collapsible Dark Charcoal Left Rail (Indeed Employer Style) */}
      <aside className={`ind-rail ${mobileOpen ? 'is-mobile-open' : ''}`}>
        <button
          type="button"
          className="ind-rail-toggle"
          onClick={() => {
            if (window.innerWidth < 992) {
              setMobileOpen(false);
            } else {
              toggleRail();
            }
          }}
          title={isExpandedView ? 'Thu gọn thanh điều hướng' : 'Mở rộng thanh điều hướng'}
          aria-label={isExpandedView ? 'Thu gọn' : 'Mở rộng'}
        >
          {isExpandedView ? <LuX size={18} /> : <LuMenu size={18} />}
          {isExpandedView && <span>Thu gọn</span>}
        </button>

        {/* Crisp White Create CTA Button */}
        <Link
          to="/employer/post-job"
          className="ind-rail-cta"
          title="Đăng tin tuyển dụng mới"
          onClick={() => setMobileOpen(false)}
        >
          <span className="ind-rail-cta-left">
            <LuPlus size={18} strokeWidth={2.5} />
            {isExpandedView && <span>Đăng tin mới</span>}
          </span>
          {isExpandedView && <LuChevronRight size={15} />}
        </Link>

        {/* Navigation Links */}
        <nav className="ind-rail-nav" aria-label="Điều hướng Nhà tuyển dụng">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={!isExpandedView ? item.label : undefined}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `ind-rail-item ${isActive ? 'active' : ''}`}
              >
                <span className="ind-rail-item-left">
                  <span className="ind-rail-item-icon">
                    <Icon size={18} />
                  </span>
                  {isExpandedView && <span className="ind-rail-item-label">{item.label}</span>}
                </span>
                {isExpandedView && (
                  <span className="ind-rail-item-right">
                    <LuChevronRight size={14} />
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </aside>

      {/* Main Column */}
      <div className="ind-main">
        {/* Crisp Pure White Top Utility Header (56px) */}
        <header className="ind-topbar">
          <div className="ind-topbar-left">
            <button
              type="button"
              className="ind-mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu"
            >
              <LuMenu size={18} />
            </button>

            <Link to="/employer/dashboard" className="ind-brand-link">
              <img
                src="/images/jobnest-logo.png"
                alt="JobNest"
                className="ind-brand-logo"
              />
              <span className="ind-role-tag d-none d-sm-inline-block">Nhà tuyển dụng</span>
            </Link>
          </div>

          <div className="ind-topbar-right">
            {isAdmin && (
              <Link to="/admin?tab=moderation" className="ind-util-btn" style={{ color: '#ea580c', fontWeight: 600 }}>
                <LuShieldCheck size={15} />
                <span>Trang Quản trị / Kiểm duyệt</span>
              </Link>
            )}
            <Link to="/support" className="ind-util-btn d-none d-md-inline-flex">
              <LuCircleHelp size={15} />
              <span>Trợ giúp</span>
            </Link>
            <Link to="/notifications" className="ind-util-btn">
              <LuBell size={15} />
              <span className="d-none d-sm-inline">Thông báo</span>
            </Link>
            <Link to="/jobs" className="ind-util-btn d-none d-md-inline-flex">
              <LuGlobe size={15} />
              <span>Sàn việc làm</span>
            </Link>

            <span className="ind-util-divider d-none d-sm-inline-block" />

            <div ref={accountRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="ind-util-btn"
                onClick={() => setAccountOpen((o) => !o)}
                aria-expanded={accountOpen}
              >
                <LuUser size={15} />
                <span className="text-truncate d-none d-sm-inline" style={{ maxWidth: '170px' }}>
                  {accountLabel}
                </span>
                <LuChevronDown size={14} />
              </button>

              {accountOpen && (
                <div className="ind-dropdown-menu">
                  <div className="ind-dropdown-header">
                    <div className="fw-bold small text-dark text-truncate">{displayName}</div>
                    <div className="text-muted" style={{ fontSize: '11.5px' }}>
                      {isAdmin ? 'Tài khoản Quản trị viên' : 'Tài khoản Nhà tuyển dụng'}
                    </div>
                  </div>
                  {isAdmin && (
                    <>
                      <Link
                        to="/admin"
                        className="ind-dropdown-item"
                        onClick={() => setAccountOpen(false)}
                      >
                        <LuChartBar size={14} />
                        <span>Tổng quan Quản trị (Admin)</span>
                      </Link>
                      <Link
                        to="/admin?tab=moderation"
                        className="ind-dropdown-item"
                        style={{ color: '#ea580c', fontWeight: 600 }}
                        onClick={() => setAccountOpen(false)}
                      >
                        <LuShieldCheck size={14} />
                        <span>Kiểm duyệt nội dung</span>
                      </Link>
                    </>
                  )}
                  <Link
                    to="/profile"
                    className="ind-dropdown-item"
                    onClick={() => setAccountOpen(false)}
                  >
                    <LuUser size={14} />
                    <span>Thông tin tài khoản &amp; Mật khẩu</span>
                  </Link>
                  <Link
                    to="/employer/company-profile"
                    className="ind-dropdown-item"
                    onClick={() => setAccountOpen(false)}
                  >
                    <LuBuilding2 size={14} />
                    <span>Hồ sơ công ty</span>
                  </Link>
                  <Link
                    to="/"
                    className="ind-dropdown-item"
                    onClick={() => setAccountOpen(false)}
                  >
                    <LuGlobe size={14} />
                    <span>Về trang chủ JobNest</span>
                  </Link>
                  <button
                    type="button"
                    className="ind-dropdown-item is-danger"
                    onClick={handleLogout}
                  >
                    <LuLogOut size={14} />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Pure White Workspace */}
        <main className="ind-content">
          <Outlet />
        </main>

        {/* Minimal Indeed-style Bottom Footer */}
        <footer className="ind-footer">
          <span>© 2026 JobNest · Cổng Nhà tuyển dụng</span>
          <div className="ind-footer-links">
            <Link to="/jobs">Sàn việc làm</Link>
            <Link to="/companies">Doanh nghiệp</Link>
            <Link to="/about">Về JobNest</Link>
            <Link to="/support">Hỗ trợ</Link>
          </div>
        </footer>
      </div>

      <BackToTopButton />
    </div>
  );
}
