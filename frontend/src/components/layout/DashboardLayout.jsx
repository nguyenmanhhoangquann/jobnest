import React, { useState } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FaPlusCircle,
  FaFileAlt,
  FaBriefcase,
  FaSignOutAlt,
  FaHome,
  FaBuilding,
  FaChartPie,
  FaChevronLeft,
  FaChevronRight,
  FaBars,
} from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext.jsx';
import ZaloContactButton from '../common/ZaloContactButton.jsx';
import '../../styles/employer-workspace.css';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isApplicationsRoute = location.pathname.startsWith('/employer/applications');

  // Trạng thái thu gọn nav: mặc định thu gọn khi ở trang applications, có thể kéo ra / đóng vào
  const [collapsed, setCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem('jn_nav_collapsed');
      if (saved !== null) return saved === 'true';
      return isApplicationsRoute;
    } catch {
      return isApplicationsRoute;
    }
  });

  const toggleSidebar = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem('jn_nav_collapsed', String(next));
    } catch {}
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="dashboard-container d-flex" style={{ minHeight: '100vh', background: '#f8fafc' }}>
      {/* Sidebar trái: có thể kéo ra / thu gọn */}
      <aside
        className={`dashboard-sidebar d-flex flex-column justify-content-between p-3 border-end bg-white ${
          collapsed ? 'sidebar-collapsed' : ''
        }`}
        style={{
          width: collapsed ? '72px' : '260px',
          minWidth: collapsed ? '72px' : '260px',
          maxWidth: collapsed ? '72px' : '260px',
          height: '100vh',
          position: 'sticky',
          top: 0,
          flexShrink: 0,
          overflowY: 'auto',
          zIndex: 1020,
          transition: 'all 0.22s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        <div>
          {/* Header Sidebar: Logo + Nút Thu gọn / Kéo ra */}
          <div className="mb-4 pb-3 border-bottom d-flex align-items-center justify-content-between">
            {!collapsed ? (
              <div className="d-flex align-items-center gap-2">
                <Link to="/" className="text-decoration-none d-flex align-items-center gap-2">
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '8px',
                      background: '#ea580c',
                      color: '#ffffff',
                      display: 'grid',
                      placeItems: 'center',
                      fontWeight: 800,
                      fontSize: '15px',
                    }}
                  >
                    J
                  </div>
                  <span className="fw-bold text-dark fs-5 tracking-tight">JobNest</span>
                </Link>
                <span
                  style={{
                    background: '#fff7ed',
                    color: '#c2410c',
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: '9999px',
                    border: '1px solid #ffedd5',
                  }}
                >
                  NTD
                </span>
              </div>
            ) : (
              <Link to="/" className="text-decoration-none mx-auto mb-1">
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '8px',
                    background: '#ea580c',
                    color: '#ffffff',
                    display: 'grid',
                    placeItems: 'center',
                    fontWeight: 800,
                    fontSize: '15px',
                  }}
                >
                  J
                </div>
              </Link>
            )}

            <button
              type="button"
              className="btn btn-sm btn-light border p-1 text-secondary"
              style={{ borderRadius: '6px', width: '28px', height: '28px', cursor: 'pointer' }}
              onClick={toggleSidebar}
              title={collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
            >
              {collapsed ? <FaChevronRight size={11} /> : <FaChevronLeft size={11} />}
            </button>
          </div>

          {/* Menu Điều hướng */}
          <nav className="dashboard-nav d-flex flex-column gap-1">
            <NavLink
              to="/employer/dashboard"
              className={({ isActive }) =>
                `dashboard-nav__link d-flex align-items-center gap-2 px-3 py-2 rounded text-decoration-none ${
                  isActive ? 'dashboard-nav__link--active' : 'text-secondary'
                } ${collapsed ? 'justify-content-center px-2' : ''}`
              }
              title={collapsed ? 'Tổng quan' : undefined}
            >
              <FaChartPie size={16} />
              {!collapsed && <span>Tổng quan</span>}
            </NavLink>

            <NavLink
              to="/employer/post-job"
              className={({ isActive }) =>
                `dashboard-nav__link d-flex align-items-center gap-2 px-3 py-2 rounded text-decoration-none ${
                  isActive ? 'dashboard-nav__link--active' : 'text-secondary'
                } ${collapsed ? 'justify-content-center px-2' : ''}`
              }
              title={collapsed ? 'Đăng tin tuyển dụng' : undefined}
            >
              <FaPlusCircle size={16} />
              {!collapsed && <span>Đăng tin tuyển dụng</span>}
            </NavLink>

            <NavLink
              to="/employer/applications"
              className={({ isActive }) =>
                `dashboard-nav__link d-flex align-items-center gap-2 px-3 py-2 rounded text-decoration-none ${
                  isActive ? 'dashboard-nav__link--active' : 'text-secondary'
                } ${collapsed ? 'justify-content-center px-2' : ''}`
              }
              title={collapsed ? 'Hồ sơ ứng tuyển' : undefined}
            >
              <FaFileAlt size={16} />
              {!collapsed && <span>Hồ sơ ứng tuyển</span>}
            </NavLink>

            <NavLink
              to="/employer/jobs"
              className={({ isActive }) =>
                `dashboard-nav__link d-flex align-items-center gap-2 px-3 py-2 rounded text-decoration-none ${
                  isActive ? 'dashboard-nav__link--active' : 'text-secondary'
                } ${collapsed ? 'justify-content-center px-2' : ''}`
              }
              title={collapsed ? 'Tin tuyển dụng đã đăng' : undefined}
            >
              <FaBriefcase size={16} />
              {!collapsed && <span>Tin đã đăng</span>}
            </NavLink>

            <NavLink
              to="/employer/company-profile"
              className={({ isActive }) =>
                `dashboard-nav__link d-flex align-items-center gap-2 px-3 py-2 rounded text-decoration-none ${
                  isActive ? 'dashboard-nav__link--active' : 'text-secondary'
                } ${collapsed ? 'justify-content-center px-2' : ''}`
              }
              title={collapsed ? 'Hồ sơ công ty' : undefined}
            >
              <FaBuilding size={16} />
              {!collapsed && <span>Hồ sơ công ty</span>}
            </NavLink>

            <div className="pt-2 mt-2 border-top">
              <NavLink
                to="/"
                className={`dashboard-nav__link d-flex align-items-center gap-2 px-3 py-2 rounded text-decoration-none text-secondary ${
                  collapsed ? 'justify-content-center px-2' : ''
                }`}
                title={collapsed ? 'Xem sàn việc làm' : undefined}
              >
                <FaHome size={16} />
                {!collapsed && <span>Xem sàn việc làm</span>}
              </NavLink>
            </div>
          </nav>
        </div>

        {/* Chân sidebar */}
        <div className="pt-3 border-top">
          {!collapsed ? (
            <>
              <div className="d-flex align-items-center gap-2 mb-3">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold"
                  style={{ width: '32px', height: '32px', background: '#ea580c', fontSize: '13px' }}
                >
                  {(user?.displayName || user?.fullName || 'F').charAt(0).toUpperCase()}
                </div>
                <div className="text-truncate">
                  <div className="fw-semibold small text-truncate">
                    {user?.companyName || user?.fullName || 'Ban Tuyển Dụng'}
                  </div>
                  <div className="text-muted" style={{ fontSize: '11px' }}>
                    {user?.username}
                  </div>
                </div>
              </div>

              <div className="d-flex gap-2">
                <Link to="/" className="btn btn-sm btn-outline-secondary flex-fill text-nowrap">
                  <FaHome className="me-1" /> Trang chủ
                </Link>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger"
                  onClick={handleLogout}
                  title="Đăng xuất"
                >
                  <FaSignOutAlt />
                </button>
              </div>
            </>
          ) : (
            <div className="d-flex flex-column align-items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-danger p-1.5"
                style={{ borderRadius: '6px' }}
                onClick={handleLogout}
                title="Đăng xuất"
              >
                <FaSignOutAlt size={13} />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Vùng nội dung chính */}
      <main
        className="dashboard-main flex-grow-1 p-3 p-md-4"
        style={{ minWidth: 0, minHeight: '100vh', background: '#f8fafc' }}
      >
        <Outlet />
      </main>
      <ZaloContactButton />
    </div>
  );
}
