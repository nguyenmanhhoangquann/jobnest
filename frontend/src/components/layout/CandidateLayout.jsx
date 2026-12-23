import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import {
  LuMenu,
  LuX,
  LuSearch,
  LuUser,
  LuCircleCheck,
  LuFileText,
  LuBookmark,
  LuSlidersHorizontal,
  LuChevronRight,
  LuChevronDown,
  LuCircleHelp,
  LuBell,
  LuGlobe,
  LuLogOut,
  LuBriefcase,
  LuCalendarClock,
  LuTrash2,
} from 'react-icons/lu';
import { useAuth } from '../../context/AuthContext.jsx';
import BackToTopButton from '../common/BackToTopButton.jsx';
import '../../styles/admin-control-room.css';
import '../../styles/employer-workspace.css';
import '../../styles/swiss-workspace.css';
import '../../styles/indeed-workspace.css';

export default function CandidateLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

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

  const displayName = user?.displayName || user?.fullName || user?.username || 'Ứng viên';
  const accountLabel = user?.email || user?.username || displayName;

  const navItems = [
    { to: '/profile', label: 'Hồ sơ & Tài khoản', icon: LuUser, end: true },
    { to: '/candidate/applied-jobs', label: 'Việc đã ứng tuyển', icon: LuCircleCheck },
    { to: '/candidate/resumes', label: 'Kho CV (1-Click)', icon: LuFileText },
    { to: '/candidate/saved-jobs', label: 'Mục quan tâm', icon: LuBookmark },
    { to: '/profile/job-preferences', label: 'Nguyện vọng', icon: LuSlidersHorizontal },
    { to: '/candidate/trash', label: 'Thùng rác', icon: LuTrash2 },
    ...(user?.role === 'INTERVIEWER' || user?.isInterviewer
      ? [{ to: '/interviewer/dashboard', label: 'Cổng Phỏng vấn', icon: LuCalendarClock }]
      : []),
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

      {/* Collapsible Dark Charcoal Left Rail (Matching Admin & Employer Indeed Workspace) */}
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

        {/* Crisp White Action CTA inside Dark Rail */}
        <Link
          to="/jobs"
          className="ind-rail-cta"
          title="Tìm việc làm mới"
          onClick={() => setMobileOpen(false)}
        >
          <span className="ind-rail-cta-left">
            <LuSearch size={17} strokeWidth={2.3} />
            {isExpandedView && <span>Tìm việc làm</span>}
          </span>
          {isExpandedView && <LuChevronRight size={15} />}
        </Link>

        {/* Candidate Navigation Links */}
        <nav className="ind-rail-nav" aria-label="Điều hướng Ứng viên">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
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

            <Link to="/" className="ind-brand-link">
              <img
                src="/images/jobnest-logo.png"
                alt="JobNest"
                className="ind-brand-logo"
              />
              <span className="ind-role-tag d-none d-sm-inline-block">Ứng viên</span>
            </Link>
          </div>

          <div className="ind-topbar-right">
            <Link to="/support" className="ind-util-btn d-none d-md-inline-flex">
              <LuCircleHelp size={15} />
              <span>Trợ giúp</span>
            </Link>
            <Link to="/notifications" className="ind-util-btn">
              <LuBell size={15} />
              <span className="d-none d-sm-inline">Thông báo</span>
            </Link>
            <Link to="/jobs" className="ind-util-btn d-none d-md-inline-flex">
              <LuBriefcase size={15} />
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
                <div className="ind-dropdown-menu" style={{ minWidth: '248px' }}>
                  <div className="ind-dropdown-header">
                    <div className="fw-bold small text-dark text-truncate">{displayName}</div>
                    <div className="text-muted" style={{ fontSize: '11.5px' }}>
                      Tài khoản Ứng viên
                    </div>
                  </div>

                  <Link
                    to="/profile"
                    className="ind-dropdown-item"
                    onClick={() => setAccountOpen(false)}
                  >
                    <LuUser size={14} />
                    <span>Thông tin cá nhân &amp; Mật khẩu</span>
                  </Link>
                  <Link
                    to="/candidate/applied-jobs"
                    className="ind-dropdown-item"
                    onClick={() => setAccountOpen(false)}
                  >
                    <LuCircleCheck size={14} />
                    <span>Việc làm đã ứng tuyển</span>
                  </Link>
                  <Link
                    to="/candidate/resumes"
                    className="ind-dropdown-item"
                    onClick={() => setAccountOpen(false)}
                  >
                    <LuFileText size={14} />
                    <span>Kho CV ứng tuyển (1-Click)</span>
                  </Link>
                  <Link
                    to="/candidate/saved-jobs"
                    className="ind-dropdown-item"
                    onClick={() => setAccountOpen(false)}
                  >
                    <LuBookmark size={14} />
                    <span>Mục quan tâm</span>
                  </Link>
                  <Link
                    to="/profile/job-preferences"
                    className="ind-dropdown-item"
                    onClick={() => setAccountOpen(false)}
                  >
                    <LuSlidersHorizontal size={14} />
                    <span>Nguyện vọng tìm việc</span>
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
          <span>© 2026 JobNest · Không gian Ứng viên</span>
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
