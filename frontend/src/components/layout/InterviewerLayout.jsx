import React, { useState, useRef, useEffect } from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import {
  LuMenu,
  LuX,
  LuCalendarClock,
  LuUser,
  LuBell,
  LuGlobe,
  LuLogOut,
  LuChevronRight,
  LuChevronDown,
  LuCircleHelp,
  LuCircleCheck,
} from 'react-icons/lu';
import { useAuth } from '../../context/AuthContext.jsx';
import BackToTopButton from '../common/BackToTopButton.jsx';
import '../../styles/admin-control-room.css';
import '../../styles/employer-workspace.css';
import '../../styles/swiss-workspace.css';
import '../../styles/indeed-workspace.css';

export default function InterviewerLayout() {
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

  const displayName = user?.displayName || user?.fullName || user?.username || 'Người phỏng vấn';
  const accountLabel = user?.email || user?.username || displayName;
  const isDualCandidate = user?.role === 'CANDIDATE';

  const navItems = [
    { to: '/interviewer/dashboard', label: 'Lịch phỏng vấn', icon: LuCalendarClock, end: true },
    { to: '/notifications', label: 'Thông báo', icon: LuBell },
    { to: '/profile', label: 'Tài khoản', icon: LuUser },
    ...(isDualCandidate
      ? [{ to: '/candidate/applied-jobs', label: 'Kênh Ứng viên', icon: LuCircleCheck }]
      : []),
  ];

  const isExpandedView = railExpanded || mobileOpen;

  return (
    <div className={`ind-shell ${railExpanded ? 'is-expanded' : ''}`}>
      {mobileOpen && (
        <div
          className="ind-rail-backdrop d-lg-none"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Collapsible Dark Charcoal Left Rail (Matching Employer & Candidate Workspace) */}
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

        <Link
          to="/interviewer/dashboard"
          className="ind-rail-cta"
          title="Lịch phỏng vấn được giao"
          onClick={() => setMobileOpen(false)}
        >
          <span className="ind-rail-cta-left">
            <LuCalendarClock size={17} strokeWidth={2.2} />
            {isExpandedView && <span>Phỏng vấn</span>}
          </span>
          {isExpandedView && <LuChevronRight size={15} />}
        </Link>

        <nav className="ind-rail-nav" aria-label="Điều hướng Người phỏng vấn">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                title={item.label}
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

            <Link to="/interviewer/dashboard" className="ind-brand-link">
              <img
                src="/images/jobnest-logo.png"
                alt="JobNest"
                className="ind-brand-logo"
              />
              <span className="ind-role-tag d-none d-sm-inline-block">Người phỏng vấn</span>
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
                      {isDualCandidate ? 'Ứng viên & Người phỏng vấn' : 'Tài khoản Người phỏng vấn'}
                    </div>
                  </div>
                  <Link
                    to="/profile"
                    className="ind-dropdown-item"
                    onClick={() => setAccountOpen(false)}
                  >
                    <LuUser size={14} />
                    <span>Thông tin tài khoản &amp; Mật khẩu</span>
                  </Link>
                  {isDualCandidate && (
                    <Link
                      to="/candidate/applied-jobs"
                      className="ind-dropdown-item"
                      onClick={() => setAccountOpen(false)}
                    >
                      <LuCircleCheck size={14} />
                      <span>Kênh Ứng viên</span>
                    </Link>
                  )}
                  <Link
                    to="/jobs"
                    className="ind-dropdown-item"
                    onClick={() => setAccountOpen(false)}
                  >
                    <LuGlobe size={14} />
                    <span>Xem Sàn việc làm</span>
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

        <main className="ind-content">
          <Outlet />
        </main>

        <footer className="ind-footer">
          <span>© 2026 JobNest · Cổng Người phỏng vấn</span>
          <div className="ind-footer-links">
            <Link to="/jobs">Sàn việc làm</Link>
            <Link to="/companies">Doanh nghiệp</Link>
            <Link to="/support">Hỗ trợ</Link>
          </div>
        </footer>

        <BackToTopButton />
      </div>
    </div>
  );
}
