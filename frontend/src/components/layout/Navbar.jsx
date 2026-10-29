import React, { useState, useEffect, useCallback } from 'react';
import { Dropdown } from 'react-bootstrap';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FaBell,
  FaUser,
  FaBriefcase,
  FaSignOutAlt,
  FaFileAlt,
  FaBookmark,
  FaUsers,
  FaPlusCircle,
  FaShieldAlt,
  FaChartBar,
  FaBuilding,
  FaCheckDouble,
  FaCheckCircle,
  FaGift,
  FaArrowRight,
  FaChevronDown,
  FaExternalLinkAlt,
  FaBars,
  FaTimes,
} from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext.jsx';
import notificationApi from '../../api/notificationApi.js';
import jobApi from '../../api/jobApi.js';
import NotificationDrawer from './NotificationDrawer.jsx';
import SavedJobsDrawer from './SavedJobsDrawer.jsx';
import '../../styles/navbar-two-tier.css';

function NotificationBell({ isAuth }) {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const fetchNotifications = useCallback(() => {
    if (!isAuth) return;
    notificationApi
      .getNotifications()
      .then((data) => {
        if (Array.isArray(data)) {
          setNotifications(data);
          const unread = data.filter((n) => !n.isRead);
          setUnreadCount(unread.length);
        }
      })
      .catch(() => {});
  }, [isAuth]);

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 45000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  const handleMarkAsRead = async (id) => {
    try {
      await notificationApi.markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationApi.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    }
  };

  const handleItemClick = (notif) => {
    handleMarkAsRead(notif.id);
    setIsDrawerOpen(false);
    if (notif.actionUrl) {
      navigate(notif.actionUrl);
    }
  };

  return (
    <>
      <button
        type="button"
        className="jobnest-btn-notif"
        onClick={() => setIsDrawerOpen(true)}
        aria-label="Thông báo"
        title="Thông báo hệ thống"
      >
        <FaBell size={15} />
        {unreadCount > 0 && <span className="jobnest-notif-dot" />}
      </button>

      <NotificationDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        notifications={notifications}
        unreadCount={unreadCount}
        onMarkAsRead={handleMarkAsRead}
        onMarkAllAsRead={handleMarkAllAsRead}
        onItemClick={handleItemClick}
      />
    </>
  );
}

function UserMenu({ user, isAuth, onLogout }) {
  const isAdmin = user?.role === 'ADMIN';
  const isEmployer = user?.role === 'EMPLOYER';

  return (
    <Dropdown align="end">
      <Dropdown.Toggle as="button" className="jobnest-user-avatar-wrap border-0 bg-transparent" aria-label="Tài khoản">
        <div className="jobnest-avatar-circle">
          {user?.avatarUrl ? (
            <img src={user.avatarUrl} alt="" className="jobnest-avatar-img" />
          ) : (
            <FaUser size={15} />
          )}
        </div>
        <FaChevronDown size={9} className="jobnest-avatar-chevron" />
      </Dropdown.Toggle>

      <Dropdown.Menu className="user-dropdown-menu shadow-lg border-0 py-2" style={{ minWidth: '220px' }}>
        {isAuth ? (
          <>
            <div className="px-3 py-2 border-bottom mb-1">
              <div className="fw-bold text-dark" style={{ fontSize: '14px' }}>
                {user?.displayName || user?.fullName || user?.username || 'Tài khoản'}
              </div>
              <small className={`badge ${isAdmin ? 'bg-danger' : isEmployer ? 'bg-warning text-dark' : 'bg-primary text-white'}`} style={{ fontSize: '11px' }}>
                {isAdmin ? 'Quản trị viên (Admin)' : isEmployer ? 'Nhà tuyển dụng' : 'Người tìm việc'}
              </small>
            </div>

            {isAdmin ? (
              <>
                <Dropdown.Item as={Link} to="/admin/dashboard" className="d-flex align-items-center gap-2 py-2">
                  <FaChartBar size={14} className="text-muted" /> Tổng quan Admin
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/admin/dashboard?tab=users" className="d-flex align-items-center gap-2 py-2">
                  <FaUsers size={14} className="text-muted" /> Quản lý User & NTD
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/admin/dashboard?tab=jobs" className="d-flex align-items-center gap-2 py-2">
                  <FaCheckDouble size={14} className="text-muted" /> Duyệt tin & Doanh nghiệp
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/admin/dashboard?tab=reports" className="d-flex align-items-center gap-2 py-2">
                  <FaShieldAlt size={14} className="text-muted" /> Giám sát vi phạm / CV
                </Dropdown.Item>
                <Dropdown.Divider />
                <Dropdown.Item as={Link} to="/employer/dashboard" className="d-flex align-items-center gap-2 py-2 small text-secondary">
                  <FaBuilding size={13} className="text-muted" /> Xem Kênh Nhà Tuyển Dụng
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/jobs" className="d-flex align-items-center gap-2 py-2 small text-secondary">
                  <FaBriefcase size={13} className="text-muted" /> Xem Giao diện Tìm việc
                </Dropdown.Item>
              </>
            ) : isEmployer ? (
              <>
                <Dropdown.Item as={Link} to="/employer/dashboard" className="d-flex align-items-center gap-2 py-2">
                  <FaChartBar size={14} className="text-muted" /> Bảng điều khiển NTD
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/employer/applications" className="d-flex align-items-center gap-2 py-2">
                  <FaUsers size={14} className="text-muted" /> Hồ sơ ứng tuyển (CV)
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/employer/post-job" className="d-flex align-items-center gap-2 py-2">
                  <FaPlusCircle size={14} className="text-muted" /> Đăng bài tuyển dụng
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/employer/jobs" className="d-flex align-items-center gap-2 py-2">
                  <FaBriefcase size={14} className="text-muted" /> Tin đã đăng
                </Dropdown.Item>
                <Dropdown.Divider />
                <Dropdown.Item as={Link} to="/jobs" className="d-flex align-items-center gap-2 py-2 small text-secondary">
                  <FaBriefcase size={13} className="text-muted" /> Xem việc làm phía Ứng viên
                </Dropdown.Item>
              </>
            ) : (
              <>
                <Dropdown.Item as={Link} to="/candidate/applied-jobs" className="d-flex align-items-center gap-2 py-2">
                  <FaCheckCircle className="text-secondary" /> Việc làm đã ứng tuyển
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/candidate/resumes" className="d-flex align-items-center gap-2 py-2">
                  <FaFileAlt className="text-secondary" /> Kho CV ứng tuyển (1-Click)
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/candidate/saved-jobs" className="d-flex align-items-center gap-2 py-2">
                  <FaBookmark size={14} className="text-muted" /> Công việc đã lưu
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/jobs" className="d-flex align-items-center gap-2 py-2">
                  <FaBriefcase size={14} className="text-muted" /> Khám phá việc làm mới
                </Dropdown.Item>
              </>
            )}

            <Dropdown.Divider />
            <Dropdown.Item as="button" onClick={onLogout} className="d-flex align-items-center gap-2 py-2 text-danger">
              <FaSignOutAlt size={14} /> Đăng xuất
            </Dropdown.Item>
          </>
        ) : (
          <>
            <div className="px-3 py-2 border-bottom mb-1">
              <div className="fw-bold text-dark" style={{ fontSize: '14px' }}>Tài khoản cá nhân</div>
              <small className="text-muted" style={{ fontSize: '11.5px' }}>Đăng nhập để xem gợi ý việc làm phù hợp</small>
            </div>
            <Dropdown.Item as={Link} to="/login" className="d-flex align-items-center gap-2 py-2 fw-semibold text-primary">
              <FaUser size={13} /> Đăng nhập
            </Dropdown.Item>
            <Dropdown.Item as={Link} to="/register" className="d-flex align-items-center gap-2 py-2 text-dark">
              <FaCheckCircle size={13} className="text-success" /> Đăng ký thành viên mới
            </Dropdown.Item>
            <Dropdown.Divider />
            <Dropdown.Item as={Link} to="/employer/dashboard" className="d-flex align-items-center gap-2 py-2 text-secondary small">
              <FaBuilding size={12} className="text-muted" /> Kênh Nhà Tuyển Dụng
            </Dropdown.Item>
          </>
        )}
      </Dropdown.Menu>
    </Dropdown>
  );
}

export default function Navbar() {
  const { user, isAuth, logout } = useAuth();
  const location = useLocation();

  const [savedJobsOpen, setSavedJobsOpen] = useState(false);
  const [savedJobs, setSavedJobs] = useState([]);
  const [savedDrawerTab, setSavedDrawerTab] = useState('jobs');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Số lượng thực tế từ backend & local storage
  const [savedCount, setSavedCount] = useState(() => {
    try {
      return jobApi.getSavedJobsList().length;
    } catch {
      return 0;
    }
  });

  const updateCounts = useCallback(() => {
    try {
      const localCount = jobApi.getSavedJobsList().length;
      jobApi
        .getSavedJobs()
        .then((data) => {
          const list = data?.content || (Array.isArray(data) ? data : []);
          setSavedCount(Math.max(localCount, list.length));
        })
        .catch(() => {
          setSavedCount(localCount);
        });
    } catch {
      setSavedCount(0);
    }
  }, []);

  const handleOpenSavedJobs = (tab = 'jobs') => {
    const targetTab = typeof tab === 'string' ? tab : 'jobs';
    setSavedDrawerTab(targetTab);
    setSavedJobsOpen(true);
    jobApi
      .getSavedJobs()
      .then((data) => {
        const list = data?.content || (Array.isArray(data) ? data : []);
        setSavedJobs(list);
      })
      .catch(() => {});
  };

  useEffect(() => {
    updateCounts();
    const handleOpenEvent = (e) => {
      const tab = e?.detail?.tab || 'jobs';
      setSavedDrawerTab(tab);
      setSavedJobsOpen(true);
      jobApi
        .getSavedJobs()
        .then((data) => {
          const list = data?.content || (Array.isArray(data) ? data : []);
          setSavedJobs(list);
        })
        .catch(() => {});
    };

    window.addEventListener('open-saved-jobs', handleOpenEvent);
    window.addEventListener('saved-jobs-updated', updateCounts);
    window.addEventListener('followed-companies-updated', updateCounts);
    return () => {
      window.removeEventListener('open-saved-jobs', handleOpenEvent);
      window.removeEventListener('saved-jobs-updated', updateCounts);
      window.removeEventListener('followed-companies-updated', updateCounts);
    };
  }, [updateCounts]);

  const menuLinks = [
    { label: 'Trang chủ', to: '/' },
    { label: 'Việc làm', to: '/jobs', isHot: true },
    { label: 'Báo cáo lương', to: '/salary-report' },
    { label: 'Công ty', to: '/companies' },
    { label: 'Bài viết', to: '/blog' },
    { label: 'Về chúng tôi', to: '/about' },
  ];

  return (
    <header className="jobnest-two-tier-header">
      {/* ==================== TẦNG 1: TOP ROW (LOGO & TIỆN ÍCH) ==================== */}
      <div className="jobnest-header-top">
        <div className="jobnest-header-top-inner">
          {/* Logo bên trái */}
          <Link to="/" className="d-flex align-items-center text-decoration-none">
            <img
              src="/images/jobnest-logo.png"
              alt="JobNest - Nền tảng tuyển dụng thông minh"
              className="jobnest-nav-logo"
            />
          </Link>

          {/* Cụm hành động bên phải tầng trên */}
          <div className="jobnest-top-actions d-none d-md-flex">
            {/* Nút Kênh Nhà Tuyển Dụng */}
            <Link
              to={user?.role === 'EMPLOYER' ? '/employer/dashboard' : '/register?role=employer'}
              className="jobnest-btn-recruiter"
            >
              <FaBriefcase className="jobnest-recruiter-icon" size={13} />
              <span>Kênh Nhà Tuyển Dụng</span>
              <FaExternalLinkAlt className="jobnest-recruiter-arrow" size={10} />
            </Link>

            {/* Vạch chia dọc */}
            <div className="jobnest-top-divider" />

            {/* Mục quan tâm (Con số chính thức) */}
            <button
              type="button"
              className="jobnest-btn-saved"
              onClick={() => handleOpenSavedJobs('jobs')}
              title="Danh sách việc làm & công ty đã lưu"
            >
              <FaBookmark size={13} className="text-secondary" />
              <span>Mục quan tâm</span>
              {savedCount > 0 && (
                <span className="jobnest-saved-counter">
                  {savedCount > 99 ? '99+' : savedCount}
                </span>
              )}
            </button>

            {/* Nút thông báo */}
            <NotificationBell isAuth={isAuth} />

            {/* Nút Đăng nhập / Đăng ký nếu chưa đăng nhập */}
            {!isAuth ? (
              <div className="d-flex align-items-center gap-2">
                <Link
                  to="/login"
                  className="btn btn-sm btn-outline-secondary px-3 py-1.5 fw-semibold"
                  style={{ borderRadius: '8px', fontSize: '13px' }}
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="btn btn-sm px-3 py-1.5 fw-semibold text-white"
                  style={{
                    borderRadius: '8px',
                    fontSize: '13px',
                    backgroundColor: '#ea580c',
                    borderColor: '#ea580c',
                  }}
                >
                  Đăng ký
                </Link>
              </div>
            ) : (
              <UserMenu user={user} isAuth={isAuth} onLogout={logout} />
            )}
          </div>

          {/* Mobile Right Icons */}
          <div className="d-flex d-md-none align-items-center gap-2">
            <button
              type="button"
              className="jobnest-btn-saved"
              onClick={() => handleOpenSavedJobs('jobs')}
              aria-label="Mục quan tâm"
            >
              <FaBookmark size={14} />
              {savedCount > 0 && <span className="jobnest-saved-counter">{savedCount}</span>}
            </button>
            <NotificationBell isAuth={isAuth} />
            {isAuth && <UserMenu user={user} onLogout={logout} />}
            <button
              type="button"
              className="jobnest-btn-notif"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <FaTimes size={15} /> : <FaBars size={15} />}
            </button>
          </div>
        </div>
      </div>

      {/* ==================== TẦNG 2: BOTTOM ROW (MENU BAR NỀN TRẮNG SANG TRỌNG) ==================== */}
      <div className="jobnest-header-bottom">
        <div className="jobnest-header-bottom-inner">
          {/* Menu liên kết bên trái */}
          <nav className="jobnest-nav-links">
            {menuLinks.map((item) => {
              const isActive = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to);
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={`jobnest-nav-item ${isActive ? 'active' : ''}`}
                >
                  <span>{item.label}</span>
                  {item.isHot && (
                    <span className="jobnest-hot-badge-red">
                      <span className="jobnest-hot-dot" />
                      HOT
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Nút Mini Game 1 Triệu bên phải */}
          <div className="d-none d-sm-block">
            <Link to="/flappy-bird" className="jobnest-minigame-chip">
              <div className="jobnest-minigame-left">
                <FaGift className="jobnest-minigame-gift-icon" size={14} />
                <span>Mini Game 1 Triệu</span>
              </div>
              <div className="jobnest-minigame-divider" />
              <div className="jobnest-minigame-right">
                <span>1.000.000đ</span>
                <FaArrowRight size={10} className="jobnest-minigame-arrow" />
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu khi bấm toggle */}
      {mobileMenuOpen && (
        <div className="d-md-none bg-white border-bottom p-3 shadow-sm">
          <div className="d-flex flex-column gap-2 mb-3">
            {menuLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 text-decoration-none text-dark fw-semibold d-flex align-items-center justify-content-between"
              >
                <span>{item.label}</span>
                {item.isHot && (
                  <span className="jobnest-hot-badge-red">
                    <span className="jobnest-hot-dot" />
                    HOT
                  </span>
                )}
              </Link>
            ))}

            <Link
              to="/flappy-bird"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 text-decoration-none text-dark fw-bold d-flex align-items-center gap-2"
              style={{ color: '#ea580c' }}
            >
              <FaGift />
              <span>Mini Game 1.000.000đ</span>
            </Link>
          </div>

          <div className="pt-2 border-top d-flex flex-column gap-2">
            <Link
              to={user?.role === 'EMPLOYER' ? '/employer/dashboard' : '/register?role=employer'}
              onClick={() => setMobileMenuOpen(false)}
              className="jobnest-btn-recruiter w-100 justify-content-center"
            >
              <FaBriefcase className="jobnest-recruiter-icon" size={13} />
              <span>Kênh Nhà Tuyển Dụng</span>
            </Link>

            {!isAuth && (
              <div className="d-flex gap-2 mt-1">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn btn-sm btn-outline-secondary w-50"
                  style={{ borderRadius: '8px' }}
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn btn-sm w-50 text-white"
                  style={{ borderRadius: '8px', backgroundColor: '#ea580c' }}
                >
                  Đăng ký
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Saved Jobs / Items Drawer */}
      <SavedJobsDrawer
        isOpen={savedJobsOpen}
        onClose={() => setSavedJobsOpen(false)}
        savedJobs={savedJobs}
        onUpdateList={(updated) => {
          setSavedJobs(updated);
          updateCounts();
        }}
        initialTab={savedDrawerTab}
      />
    </header>
  );
}
