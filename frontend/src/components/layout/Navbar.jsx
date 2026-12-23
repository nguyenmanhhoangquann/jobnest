import React, { useState, useEffect, useCallback } from 'react';
import { Dropdown } from 'react-bootstrap';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FaBell,
  FaUser,
  FaBriefcase,
  FaBookmark,
  FaGift,
  FaArrowRight,
  FaChevronDown,
  FaExternalLinkAlt,
  FaBars,
  FaTimes,
  FaSearch,
} from 'react-icons/fa';
import {
  LuUser,
  LuCircleCheck,
  LuFileText,
  LuBookmark,
  LuSlidersHorizontal,
  LuLogOut,
  LuChartBar,
  LuUsers,
  LuShieldCheck,
  LuBuilding2,
  LuPlus,
  LuGlobe,
  LuLogIn,
  LuUserPlus,
} from 'react-icons/lu';
import { NAV_ITEMS } from '../../constants.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { showToast } from '../common/ToastHost.jsx';
import notificationApi from '../../api/notificationApi.js';
import jobApi from '../../api/jobApi.js';
import NotificationDrawer from './NotificationDrawer.jsx';
import { parseNotification } from '../../utils/notificationUtils.js';
import SavedJobsDrawer from './SavedJobsDrawer.jsx';
import '../../styles/navbar-two-tier.css';

function NotificationBell({ isAuth, userId, userRole }) {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const fetchNotifications = useCallback((showInitialToast = false) => {
    if (!isAuth || !userId) return;
    notificationApi
      .getNotifications()
      .then((data) => {
        if (!Array.isArray(data)) return;
        setNotifications(data);
        const unread = data.filter((n) => !n.isRead);
        setUnreadCount(unread.length);

        if (showInitialToast) {
          const sessionKey = `jn_notif_alert_shown_${userId}`;
          if (unread.length > 0 && !sessionStorage.getItem(sessionKey)) {
            sessionStorage.setItem(sessionKey, 'true');
            const latest = unread[0];
            const parsed = parseNotification(latest.content);
            const compactText = parsed.jobTitle
              ? `${parsed.title}: ${parsed.jobTitle.length > 70 ? `${parsed.jobTitle.slice(0, 67).trim()}...` : parsed.jobTitle}`
              : String(latest.content || '').trim().slice(0, 110);
            const tag = parsed.kind === 'INTERVIEW' ? 'LỜI MỜI PHỎNG VẤN' : 'THÔNG BÁO MỚI';
            showToast('info', compactText, tag, 4000);
          }
        }
      })
      .catch(() => {});
  }, [isAuth, userId]);

  useEffect(() => {
    setNotifications([]);
    setUnreadCount(0);
    setIsDrawerOpen(false);
    if (!isAuth || !userId) return;
    fetchNotifications(true);
  }, [isAuth, userId, fetchNotifications]);

  useEffect(() => {
    const handleSync = (e) => {
      if (Array.isArray(e.detail)) {
        setNotifications(e.detail);
        setUnreadCount(e.detail.filter((n) => !n.isRead).length);
      }
    };
    window.addEventListener('jn:notifications-updated', handleSync);
    return () => window.removeEventListener('jn:notifications-updated', handleSync);
  }, []);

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
      <button
        type="button"
        className="jobnest-btn-notif"
        aria-label="Thông báo"
        title="Thông báo tuyển dụng"
        onClick={() => {
          setIsDrawerOpen(true);
          fetchNotifications(false);
        }}
      >
        <FaBell size={15} />
        {unreadCount > 0 && <span className="jobnest-notif-dot" aria-label={`${unreadCount} thông báo chưa đọc`} />}
      </button>

      {/* Right-Side Slide-Over Notification Drawer */}
      <NotificationDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        notifications={notifications}
        userRole={userRole}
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
  const isInterviewerOnly = user?.role === 'INTERVIEWER';
  const hasInterviewerAccess = isInterviewerOnly || Boolean(user?.isInterviewer);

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

      <Dropdown.Menu className="jn-ind-user-menu">
        {isAuth ? (
          <>
            <div className="jn-ind-user-head">
              <div className="jn-ind-user-name">
                {user?.displayName || user?.fullName || user?.username || 'Tài khoản'}
              </div>
              <div className="jn-ind-user-role">
                {isAdmin
                  ? 'Tài khoản Quản trị viên'
                  : isEmployer
                  ? 'Tài khoản Nhà tuyển dụng'
                  : isInterviewerOnly
                  ? 'Tài khoản Người phỏng vấn'
                  : hasInterviewerAccess
                  ? 'Ứng viên & Người phỏng vấn'
                  : 'Tài khoản Ứng viên'}
              </div>
            </div>

            {isAdmin ? (
              <>
                <Dropdown.Item as={Link} to="/admin/dashboard" className="jn-ind-user-item">
                  <LuChartBar size={15} />
                  <span>Tổng quan Admin</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/admin/dashboard?tab=users" className="jn-ind-user-item">
                  <LuUsers size={15} />
                  <span>Quản lý User &amp; NTD</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/admin/dashboard?tab=moderation" className="jn-ind-user-item is-accent">
                  <LuShieldCheck size={15} />
                  <span>Kiểm duyệt &amp; Báo cáo</span>
                </Dropdown.Item>
                <div className="jn-ind-user-sep" />
                <Dropdown.Item as={Link} to="/employer/dashboard" className="jn-ind-user-item is-muted">
                  <LuBuilding2 size={14} />
                  <span>Xem Kênh Nhà Tuyển Dụng</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/jobs" className="jn-ind-user-item is-muted">
                  <LuGlobe size={14} />
                  <span>Xem Giao diện Tìm việc</span>
                </Dropdown.Item>
              </>
            ) : isEmployer ? (
              <>
                <Dropdown.Item as={Link} to="/employer/dashboard" className="jn-ind-user-item">
                  <LuChartBar size={15} />
                  <span>Bảng điều khiển NTD</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/employer/applications" className="jn-ind-user-item">
                  <LuUsers size={15} />
                  <span>Hồ sơ ứng tuyển (CV)</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/employer/interviews" className="jn-ind-user-item">
                  <LuFileText size={15} />
                  <span>Quản lý phỏng vấn</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/employer/employees" className="jn-ind-user-item">
                  <LuShieldCheck size={15} />
                  <span>Quản lý nhân viên</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/employer/post-job" className="jn-ind-user-item is-accent">
                  <LuPlus size={15} />
                  <span>Đăng bài tuyển dụng</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/employer/jobs" className="jn-ind-user-item">
                  <LuFileText size={15} />
                  <span>Tin đã đăng</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/profile" className="jn-ind-user-item">
                  <LuUser size={15} />
                  <span>Tài khoản &amp; Mật khẩu</span>
                </Dropdown.Item>
                <div className="jn-ind-user-sep" />
                <Dropdown.Item as={Link} to="/jobs" className="jn-ind-user-item is-muted">
                  <LuGlobe size={14} />
                  <span>Xem việc làm phía Ứng viên</span>
                </Dropdown.Item>
              </>
            ) : isInterviewerOnly ? (
              <>
                <Dropdown.Item as={Link} to="/interviewer/dashboard" className="jn-ind-user-item is-accent">
                  <LuChartBar size={15} />
                  <span>Cổng Phỏng vấn (Interviewer)</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/profile" className="jn-ind-user-item">
                  <LuUser size={15} />
                  <span>Thông tin cá nhân &amp; Mật khẩu</span>
                </Dropdown.Item>
                <div className="jn-ind-user-sep" />
                <Dropdown.Item as={Link} to="/jobs" className="jn-ind-user-item is-muted">
                  <LuGlobe size={14} />
                  <span>Xem trang chủ JobNest</span>
                </Dropdown.Item>
              </>
            ) : (
              <>
                {hasInterviewerAccess && (
                  <Dropdown.Item as={Link} to="/interviewer/dashboard" className="jn-ind-user-item is-accent">
                    <LuShieldCheck size={15} />
                    <span>Cổng Phỏng vấn (Interviewer)</span>
                  </Dropdown.Item>
                )}
                <Dropdown.Item as={Link} to="/profile" className="jn-ind-user-item">
                  <LuUser size={15} />
                  <span>Thông tin cá nhân &amp; Mật khẩu</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/candidate/applied-jobs" className="jn-ind-user-item">
                  <LuCircleCheck size={15} />
                  <span>Việc làm đã ứng tuyển</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/candidate/resumes" className="jn-ind-user-item">
                  <LuFileText size={15} />
                  <span>Kho CV ứng tuyển (1-Click)</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/candidate/saved-jobs" className="jn-ind-user-item">
                  <LuBookmark size={15} />
                  <span>Mục quan tâm (Việc làm &amp; Công ty)</span>
                </Dropdown.Item>
                <Dropdown.Item as={Link} to="/profile/job-preferences" className="jn-ind-user-item">
                  <LuSlidersHorizontal size={15} />
                  <span>Nguyện vọng tìm việc</span>
                </Dropdown.Item>
                <div className="jn-ind-user-sep" />
                <Dropdown.Item as={Link} to="/jobs" className="jn-ind-user-item is-muted">
                  <LuGlobe size={14} />
                  <span>Khám phá việc làm mới</span>
                </Dropdown.Item>
              </>
            )}

            <div className="jn-ind-user-sep" />
            <Dropdown.Item as="button" onClick={onLogout} className="jn-ind-user-item is-danger">
              <LuLogOut size={15} />
              <span>Đăng xuất</span>
            </Dropdown.Item>
          </>
        ) : (
          <>
            <div className="jn-ind-user-head">
              <div className="jn-ind-user-name">Tài khoản cá nhân</div>
              <div className="jn-ind-user-role">Đăng nhập để xem gợi ý việc làm phù hợp</div>
            </div>
            <Dropdown.Item as={Link} to="/login" className="jn-ind-user-item is-accent">
              <LuLogIn size={15} />
              <span>Đăng nhập</span>
            </Dropdown.Item>
            <Dropdown.Item as={Link} to="/register" className="jn-ind-user-item">
              <LuUserPlus size={15} />
              <span>Đăng ký thành viên mới</span>
            </Dropdown.Item>
            <div className="jn-ind-user-sep" />
            <Dropdown.Item as={Link} to="/employer/dashboard" className="jn-ind-user-item is-muted">
              <LuBuilding2 size={14} />
              <span>Kênh Nhà Tuyển Dụng</span>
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
    const localList = jobApi.getSavedJobsList();
    setSavedJobs(localList);
    setSavedCount(localList.length);
    setSavedDrawerTab(targetTab);
    setSavedJobsOpen(true);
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
      const localList = jobApi.getSavedJobsList();
      setSavedJobs(localList);
      setSavedCount(localList.length);
      setSavedDrawerTab(tab);
      setSavedJobsOpen(true);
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

  const handleDrawerJobsUpdated = useCallback((updated) => {
    setSavedJobs(updated);
    setSavedCount(Array.isArray(updated) ? updated.length : 0);
  }, []);

  const menuLinks = [
    { label: 'Trang chủ', to: '/' },
    { label: 'Việc làm', to: '/jobs', isHot: true },
    { label: 'Báo cáo lương', to: '/salary-report' },
    { label: 'Công ty', to: '/companies' },
    { label: 'Bài viết', to: '/blog' },
    { label: 'Về chúng tôi', to: '/about' },
  ];

  const isInterviewerPortal =
    user?.role === 'INTERVIEWER' ||
    (Boolean(user?.isInterviewer) && user?.role !== 'EMPLOYER' && user?.role !== 'ADMIN');
  const portalLink = isInterviewerPortal
    ? '/interviewer/dashboard'
    : user?.role === 'EMPLOYER'
    ? '/employer/dashboard'
    : user?.role === 'ADMIN'
    ? '/admin/dashboard'
    : '/register?role=employer';
  const portalLabel = isInterviewerPortal ? 'Kênh Người Phỏng Vấn' : 'Kênh Nhà Tuyển Dụng';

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
            {/* Nút chuyển sang trang làm việc (Kênh Người Phỏng Vấn / Kênh Nhà Tuyển Dụng) */}
            <Link
              to={portalLink}
              className="jobnest-btn-recruiter"
            >
              <FaBriefcase className="jobnest-recruiter-icon" size={13} />
              <span>{portalLabel}</span>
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
            <NotificationBell isAuth={isAuth} userId={user?.id} userRole={user?.role} />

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
            <NotificationBell isAuth={isAuth} userId={user?.id} userRole={user?.role} />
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

          <div className="pt-2 border-top d-flex flex-column gap-2">
            {!isAuth && (
              <div className="d-flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn btn-sm btn-outline-secondary flex-fill fw-semibold py-2"
                  style={{ borderRadius: '8px', fontSize: '13px' }}
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn btn-sm btn-brand flex-fill fw-semibold py-2"
                  style={{ borderRadius: '8px', fontSize: '13px' }}
                >
                  Đăng ký
                </Link>
              </div>
            )}
            <Link
              to={portalLink}
              onClick={() => setMobileMenuOpen(false)}
              className="jobnest-btn-recruiter w-100 justify-content-center"
            >
              <FaBriefcase className="jobnest-recruiter-icon" size={13} />
              <span>{portalLabel}</span>
            </Link>
          </div>
        </div>
      )}

      {/* Saved Jobs / Items Drawer */}
      <SavedJobsDrawer
        isOpen={savedJobsOpen}
        onClose={() => setSavedJobsOpen(false)}
        savedJobs={savedJobs}
        onUpdateJobs={handleDrawerJobsUpdated}
        initialTab={savedDrawerTab}
      />
    </header>
  );
}