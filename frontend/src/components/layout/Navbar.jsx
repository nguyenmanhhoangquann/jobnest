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
  FaSearch,
} from 'react-icons/fa';
import { NAV_ITEMS } from '../../constants.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { showToast } from '../common/ToastHost.jsx';
import notificationApi from '../../api/notificationApi.js';
import jobApi from '../../api/jobApi.js';
import NotificationDrawer from './NotificationDrawer.jsx';
import SavedJobsDrawer from './SavedJobsDrawer.jsx';
import '../../styles/navbar-two-tier.css';

function NotificationBell({ isAuth, userId }) {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    setNotifications([]);
    setUnreadCount(0);
    setIsDrawerOpen(false);
    if (!isAuth || !userId) return;

    let cancelled = false;
    notificationApi
      .getNotifications()
      .then((data) => {
        if (cancelled || !Array.isArray(data)) return;
        setNotifications(data);
        const unread = data.filter((n) => !n.isRead);
        setUnreadCount(unread.length);

        const sessionKey = `jn_notif_alert_shown_${userId}`;
        if (unread.length > 0 && !sessionStorage.getItem(sessionKey)) {
          sessionStorage.setItem(sessionKey, 'true');
          const latest = unread[0];
          const tag = latest.content.toLowerCase().includes('ứng tuyển')
            ? 'HỒ SƠ ỨNG TUYỂN'
            : 'THÔNG BÁO MỚI';
          showToast('info', latest.content, tag, 5000);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isAuth, userId]);

  if (!isAuth) {
    return (
      <button
        type="button"
        className="jobnest-btn-notif"
        aria-label="Thông báo"
        title="Thông báo tuyển dụng"
        onClick={() => navigate('/login')}
      >
        <FaBell size={15} />
      </button>
    );
  }

  return (
    <>
      <Dropdown align="end">
        <Dropdown.Toggle as="button" className="jobnest-btn-notif" aria-label="Thông báo" title="Thông báo tuyển dụng">
          <FaBell size={15} />
          {unreadCount > 0 && <span className="jobnest-notif-dot" aria-label={`${unreadCount} thông báo chưa đọc`} />}
        </Dropdown.Toggle>

        <Dropdown.Menu className="notif-menu shadow-lg border-0 py-2">
          <div className="px-3 py-2 border-bottom d-flex justify-content-between align-items-center">
            <span className="fw-bold" style={{ fontSize: '15px' }}>
              Thông báo
            </span>
            {unreadCount > 0 && (
              <span className="badge rounded-pill bg-warning text-dark font-monospace" style={{ fontSize: '11px' }}>
                {unreadCount} mới
              </span>
            )}
          </div>
          <div className="notif-list" style={{ maxHeight: '300px', overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div className="px-3 py-4 text-center text-muted small">
                Chưa có thông báo nào cho tài khoản này.
              </div>
            ) : (
              notifications.slice(0, 5).map((item) => (
                <Dropdown.Item
                  key={item.id}
                  onClick={() => setIsDrawerOpen(true)}
                  className={`px-3 py-2 text-wrap ${!item.isRead ? 'notif-unread' : ''}`}
                  style={{ fontSize: '13.5px', borderBottom: '1px solid #f3f4f6' }}
                >
                  <div className="text-dark mb-1">{item.content}</div>
                  <small className="text-muted" style={{ fontSize: '11px' }}>
                    {item.createdAt ? new Date(item.createdAt).toLocaleDateString('vi-VN') : (item.time || 'Gần đây')}
                  </small>
                </Dropdown.Item>
              ))
            )}
          </div>
          <div className="px-3 pt-2 text-center">
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="btn btn-link p-0 text-decoration-none fw-semibold"
              style={{ fontSize: '13px', color: 'var(--color-primary-dark)' }}
            >
              Xem tất cả ({notifications.length}) →
            </button>
          </div>
        </Dropdown.Menu>
      </Dropdown>

      {/* Right-Side Slide-Over Notification Drawer */}
      <NotificationDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        notifications={notifications}
        onUpdateList={(updated) => {
          setNotifications(updated);
          setUnreadCount(updated.filter((n) => !n.isRead).length);
        }}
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
            <Dropdown.Item as={Link} to="/admin/dashboard?tab=moderation" className="d-flex align-items-center gap-2 py-2">
              <FaCheckDouble size={14} className="text-muted" /> Kiểm duyệt &amp; Báo cáo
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
            <Dropdown.Item as={Link} to="/profile" className="d-flex align-items-center gap-2 py-2">
              <FaUser size={13} className="text-muted" /> Tài khoản &amp; Mật khẩu
            </Dropdown.Item>
            <Dropdown.Divider />
            <Dropdown.Item as={Link} to="/jobs" className="d-flex align-items-center gap-2 py-2 small text-secondary">
              <FaBriefcase size={13} className="text-muted" /> Xem việc làm phía Ứng viên
            </Dropdown.Item>
          </>
        ) : (
          <>
            <Dropdown.Item as={Link} to="/profile" className="d-flex align-items-center gap-2 py-2">
              <FaUser size={13} className="text-muted" /> Thông tin cá nhân &amp; Mật khẩu
            </Dropdown.Item>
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
  const navigate = useNavigate();
  const location = useLocation();

  const [savedJobsOpen, setSavedJobsOpen] = useState(false);
  const [savedJobs, setSavedJobs] = useState([]);
  const [savedDrawerTab, setSavedDrawerTab] = useState('jobs');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const y = window.scrollY;
          if (y > 100) {
            setIsScrolled(true);
          } else if (y < 15) {
            setIsScrolled(false);
          }
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);
  const [savedCount, setSavedCount] = useState(() => {
    try {
      return jobApi.getSavedJobsList().length;
    } catch {
      return 0;
    }
  });

  const updateCounts = useCallback(() => {
    try {
      if (!isAuth || !user?.id) {
        setSavedCount(0);
        return;
      }
      setSavedCount(jobApi.getSavedJobsList().length);
    } catch {
      setSavedCount(0);
    }
  }, [isAuth, user?.id]);

  const handleOpenSavedJobs = (tab = 'jobs') => {
    if (!isAuth || !user?.id) {
      showToast('info', 'Vui lòng đăng nhập để xem Mục quan tâm của riêng bạn.');
      navigate('/login');
      return;
    }
    const targetTab = typeof tab === 'string' ? tab : 'jobs';
    setSavedDrawerTab(targetTab);
    setSavedJobsOpen(true);
    jobApi
      .getSavedJobs()
      .then((data) => {
        const list = data?.content || (Array.isArray(data) ? data : []);
        setSavedJobs(list);
        setSavedCount(list.length);
      })
      .catch(() => {});
  };

  useEffect(() => {
    updateCounts();
    let cancelled = false;
    if (isAuth && user?.id) {
      jobApi
        .getSavedJobs()
        .then((data) => {
          if (cancelled) return;
          const list = data?.content || (Array.isArray(data) ? data : []);
          setSavedJobs(list);
          setSavedCount(list.length);
        })
        .catch(() => {});
    } else {
      setSavedJobs([]);
      setSavedCount(0);
      setSavedJobsOpen(false);
    }

    const handleOpenEvent = (e) => {
      if (!isAuth || !user?.id) {
        showToast('info', 'Vui lòng đăng nhập để xem Mục quan tâm của riêng bạn.');
        navigate('/login');
        return;
      }
      const tab = e?.detail?.tab || 'jobs';
      setSavedDrawerTab(tab);
      setSavedJobsOpen(true);
      jobApi
        .getSavedJobs()
        .then((data) => {
          const list = data?.content || (Array.isArray(data) ? data : []);
          setSavedJobs(list);
          setSavedCount(list.length);
        })
        .catch(() => {});
    };
    window.addEventListener('open-saved-jobs', handleOpenEvent);
    window.addEventListener('saved-jobs-updated', updateCounts);
    window.addEventListener('followed-companies-updated', updateCounts);
    return () => {
      cancelled = true;
      window.removeEventListener('open-saved-jobs', handleOpenEvent);
      window.removeEventListener('saved-jobs-updated', updateCounts);
      window.removeEventListener('followed-companies-updated', updateCounts);
    };
  }, [isAuth, user?.id, updateCounts, navigate]);

  const menuLinks = [
    { label: 'Trang chủ', to: '/' },
    { label: 'Việc làm', to: '/jobs', isHot: true },
    { label: 'Báo cáo lương', to: '/salary-report' },
    { label: 'Công ty', to: '/companies' },
    { label: 'Bài viết', to: '/blog' },
    { label: 'Về chúng tôi', to: '/about' },
  ];

  return (
    <header className={`jobnest-two-tier-header ${isScrolled ? "scrolled" : ""}`}>

      {/* ==================== TẦNG 1: TOP ROW ==================== */}
      <div className="jobnest-header-top">
        <div className="jobnest-header-top-inner">
          {/* Logo bên trái */}
          <Link to="/" className="d-flex align-items-center text-decoration-none">
            <img
              src="/images/jobnest-logo.png"
              alt="JobNest - Kết nối tài năng, nâng tầm sự nghiệp"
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

            {/* Mục quan tâm */}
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
            <NotificationBell isAuth={isAuth} userId={user?.id} />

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
                  className="btn btn-sm btn-brand px-3 py-1.5 fw-semibold text-white"
                  style={{
                    borderRadius: '8px',
                    fontSize: '13px',
                    background: '#ea580c',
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
            >
              <FaBookmark size={14} />
              {savedCount > 0 && <span className="jobnest-saved-counter">{savedCount}</span>}
            </button>
            <NotificationBell isAuth={isAuth} userId={user?.id} />
            {isAuth && <UserMenu user={user} isAuth={isAuth} onLogout={logout} />}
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

      {/* ==================== TẦNG 2: BOTTOM ROW (MENU BAR) ==================== */}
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
                {item.isHot && <span className="jobnest-hot-badge">HOT</span>}
              </Link>
            ))}
            <Link
              to="/flappy-bird"
              onClick={() => setMobileMenuOpen(false)}
              className="py-2 text-decoration-none text-dark fw-bold d-flex align-items-center gap-2 text-danger"
            >
              <FaGift />
              <span>Mini Game 1.000.000đ</span>
            </Link>
          </div>

          <div className="pt-2 border-top">
            <Link
              to={user?.role === 'EMPLOYER' ? '/employer/dashboard' : '/register?role=employer'}
              onClick={() => setMobileMenuOpen(false)}
              className="jobnest-btn-recruiter w-100 justify-content-center"
            >
              <FaBriefcase className="jobnest-recruiter-icon" size={13} />
              <span>Kênh Nhà Tuyển Dụng</span>
            </Link>
          </div>
        </div>
      )}

      {/* Saved Jobs / Items Drawer */}
      <SavedJobsDrawer
        isOpen={savedJobsOpen}
        onClose={() => setSavedJobsOpen(false)}
        savedJobs={savedJobs}
        onUpdateJobs={(updated) => {
          setSavedJobs(updated);
          updateCounts();
        }}
        initialTab={savedDrawerTab}
      />
    </header>
  );
}