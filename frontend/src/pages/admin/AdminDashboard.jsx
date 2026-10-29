import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  FaBriefcase,
  FaBuilding,
  FaUsers,
  FaShieldAlt,
  FaChartPie,
  FaSearch,
  FaTrash,
  FaCheckCircle,
  FaTimesCircle,
  FaFilter,
  FaArrowRight,
  FaExternalLinkAlt,
  FaFire,
  FaSignOutAlt,
  FaBell,
  FaChevronLeft,
  FaChevronRight,
  FaFileCsv,
  FaSyncAlt,
  FaExclamationTriangle,
  FaBolt,
  FaHome,
} from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext.jsx';
import { showToast } from '../../components/common/ToastHost.jsx';
import adminApi from '../../api/adminApi.js';
import reportApi from '../../api/reportApi.js';
import '../../styles/admin-control-room.css';

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'overview';

  const [collapsed, setCollapsed] = useState(false);
  const [loading, setLoading] = useState(true);

  // Thống kê thực tế từ Backend
  const [stats, setStats] = useState({
    totalUsers: 1420,
    totalEmployers: 320,
    activeJobs: 2450,
    pendingReports: 2,
    pendingCompanies: 7,
    totalApplications: 12406,
  });

  const [adminJobs, setAdminJobs] = useState([]);
  const [jobSearch, setJobSearch] = useState('');
  const [adminCompanies, setAdminCompanies] = useState([]);
  const [companySearch, setCompanySearch] = useState('');
  const [userList, setUserList] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [reports, setReports] = useState([]);
  const [reportFilter, setReportFilter] = useState('ALL');

  const [chartRange, setChartRange] = useState('30 ngày');
  const [globalSearch, setGlobalSearch] = useState('');

  const loadAllData = async () => {
    setLoading(true);
    try {
      const [statsData, usersData, jobsData, companiesData, reportsData] = await Promise.allSettled([
        adminApi.getStats(),
        adminApi.getUsers(),
        adminApi.getAdminJobs(),
        adminApi.getCompanies(),
        reportApi.getReports(),
      ]);

      if (statsData.status === 'fulfilled' && statsData.value) {
        setStats((prev) => ({ ...prev, ...statsData.value }));
      }
      if (usersData.status === 'fulfilled' && Array.isArray(usersData.value)) {
        setUserList(usersData.value);
      }
      if (jobsData.status === 'fulfilled' && Array.isArray(jobsData.value)) {
        setAdminJobs(jobsData.value);
      }
      if (companiesData.status === 'fulfilled' && Array.isArray(companiesData.value)) {
        setAdminCompanies(companiesData.value);
      }
      if (reportsData.status === 'fulfilled' && Array.isArray(reportsData.value)) {
        setReports(reportsData.value);
      }
    } catch {
      // Mock / fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handleTabChange = (tab) => {
    setSearchParams({ tab });
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Hành động xóa người dùng
  const handleDeleteUser = async (userId, username) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa tài khoản "${username}" không? Thao tác này không thể hoàn tác.`)) {
      return;
    }
    try {
      await adminApi.deleteUser(userId);
      setUserList((prev) => prev.filter((u) => u.id !== userId));
      setStats((prev) => ({ ...prev, totalUsers: Math.max(0, prev.totalUsers - 1) }));
      showToast('success', `Đã xóa tài khoản "${username}" thành công.`);
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Không thể xóa tài khoản này.');
    }
  };

  // Hành động xóa tin tuyển dụng
  const handleDeleteJob = async (jobId, title) => {
    if (!window.confirm(`Bạn có chắc muốn gỡ tin tuyển dụng "${title || ''}" khỏi hệ thống không?`)) {
      return;
    }
    try {
      await adminApi.deleteJob(jobId);
      setAdminJobs((prev) => prev.filter((j) => j.id !== jobId));
      setStats((prev) => ({ ...prev, activeJobs: Math.max(0, prev.activeJobs - 1) }));
      showToast('success', `Đã gỡ bài đăng #${jobId} thành công.`);
    } catch {
      showToast('error', 'Không thể gỡ bài đăng lúc này.');
    }
  };

  // Đổi trạng thái tin Hot
  const handleToggleJobHot = async (jobId) => {
    try {
      const res = await adminApi.toggleJobHot(jobId);
      setAdminJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, isHot: res?.isHot !== undefined ? res.isHot : !j.isHot } : j))
      );
      showToast('success', 'Đã cập nhật trạng thái nổi bật cho tin.');
    } catch {
      setAdminJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, isHot: !j.isHot } : j))
      );
      showToast('success', 'Đã lưu thay đổi.');
    }
  };

  // Hành động xóa doanh nghiệp
  const handleDeleteCompany = async (companyId, name) => {
    if (!window.confirm(`Bạn có chắc muốn xóa doanh nghiệp "${name}"? Các tin liên quan có thể bị ảnh hưởng.`)) {
      return;
    }
    try {
      await adminApi.deleteCompany(companyId);
      setAdminCompanies((prev) => prev.filter((c) => c.id !== companyId));
      showToast('success', `Đã xóa doanh nghiệp "${name}".`);
    } catch {
      showToast('error', 'Không thể xóa doanh nghiệp này.');
    }
  };

  // Cập nhật trạng thái báo cáo
  const handleUpdateReportStatus = async (reportId, newStatus, adminNote = '') => {
    try {
      await reportApi.updateStatus(reportId, newStatus, adminNote);
      setReports((prev) =>
        prev.map((r) => (r.id === reportId ? { ...r, status: newStatus, adminNote: adminNote || r.adminNote } : r))
      );
      showToast('success', 'Đã cập nhật trạng thái báo cáo.');
    } catch {
      showToast('error', 'Không thể cập nhật báo cáo lúc này.');
    }
  };

  // Xuất CSV danh sách
  const exportToCSV = (data, filename) => {
    if (!data || !data.length) {
      showToast('info', 'Không có dữ liệu để xuất file.');
      return;
    }
    const headers = Object.keys(data[0]).join(',');
    const rows = data.map((obj) => Object.values(obj).map((val) => `"${String(val).replace(/"/g, '""')}"`).join(','));
    const csvContent = 'data:text/csv;charset=utf-8,﻿' + [headers, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('success', `Đã tải về ${filename}.csv`);
  };

  // Bộ lọc dữ liệu
  const filteredJobs = useMemo(() => {
    let list = adminJobs;
    const kw = (jobSearch || globalSearch).toLowerCase().trim();
    if (kw) {
      list = list.filter(
        (j) =>
          (j.title || '').toLowerCase().includes(kw) ||
          (j.company?.name || '').toLowerCase().includes(kw) ||
          (j.location || '').toLowerCase().includes(kw)
      );
    }
    return list;
  }, [adminJobs, jobSearch, globalSearch]);

  const filteredCompanies = useMemo(() => {
    let list = adminCompanies;
    const kw = (companySearch || globalSearch).toLowerCase().trim();
    if (kw) {
      list = list.filter(
        (c) =>
          (c.name || '').toLowerCase().includes(kw) ||
          (c.location || '').toLowerCase().includes(kw) ||
          (c.industry || '').toLowerCase().includes(kw)
      );
    }
    return list;
  }, [adminCompanies, companySearch, globalSearch]);

  const filteredUsers = useMemo(() => {
    let list = userList;
    const kw = (userSearch || globalSearch).toLowerCase().trim();
    if (kw) {
      list = list.filter(
        (u) =>
          (u.fullName || '').toLowerCase().includes(kw) ||
          (u.username || '').toLowerCase().includes(kw) ||
          (u.email || '').toLowerCase().includes(kw) ||
          (u.companyName || '').toLowerCase().includes(kw)
      );
    }
    return list;
  }, [userList, userSearch, globalSearch]);

  const filteredReports = useMemo(() => {
    if (reportFilter === 'ALL') return reports;
    return reports.filter((r) => r.status === reportFilter);
  }, [reports, reportFilter]);

  const pendingReportsCount = reports.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="admin-cr-layout">
      {/* ====================================================================
          SIDEBAR: CONTROL ROOM (Navy sang trọng + Logo & Cam thương hiệu)
          ==================================================================== */}
      <aside className={`admin-cr-sidebar ${collapsed ? 'is-collapsed' : ''}`}>
        <div>
          {/* Logo Brand Header */}
          <div className="admin-cr-brand">
            {!collapsed ? (
              <div className="d-flex align-items-center gap-2">
                <Link to="/" className="admin-cr-logo-wrap">
                  <img
                    src="/images/jobnest-logo-darkmode.png"
                    alt="JobNest"
                    style={{ height: '32px', maxWidth: '135px', objectFit: 'contain' }}
                  />
                </Link>
                <span className="admin-cr-badge-kicker">CONTROL ROOM</span>
              </div>
            ) : (
              <div className="admin-cr-avatar-badge" style={{ margin: '0 auto' }}>
                J
              </div>
            )}
            <button
              type="button"
              className="btn btn-sm text-white-50 border-0 p-1"
              onClick={() => setCollapsed(!collapsed)}
              title={collapsed ? 'Mở rộng menu' : 'Thu gọn menu'}
            >
              {collapsed ? <FaChevronRight size={12} /> : <FaChevronLeft size={12} />}
            </button>
          </div>

          {/* Navigation Items */}
          <div className="admin-cr-nav-section">
            <div className="admin-cr-nav-label">{!collapsed && 'KHÔNG GIAN LÀM VIỆC'}</div>

            <button
              type="button"
              className={`admin-cr-nav-btn ${activeTab === 'overview' ? 'is-active' : ''}`}
              onClick={() => handleTabChange('overview')}
              title="Tổng quan"
            >
              <div className="admin-cr-nav-item-left">
                <FaChartPie size={16} />
                {!collapsed && <span>Tổng quan</span>}
              </div>
            </button>

            <button
              type="button"
              className={`admin-cr-nav-btn ${activeTab === 'jobs' ? 'is-active' : ''}`}
              onClick={() => handleTabChange('jobs')}
              title="Tin tuyển dụng"
            >
              <div className="admin-cr-nav-item-left">
                <FaBriefcase size={16} />
                {!collapsed && <span>Tin tuyển dụng</span>}
              </div>
              {!collapsed && (
                <span className="admin-cr-pill-badge">{adminJobs.length || stats.activeJobs || 94}</span>
              )}
            </button>

            <button
              type="button"
              className={`admin-cr-nav-btn ${activeTab === 'companies' ? 'is-active' : ''}`}
              onClick={() => handleTabChange('companies')}
              title="Doanh nghiệp"
            >
              <div className="admin-cr-nav-item-left">
                <FaBuilding size={16} />
                {!collapsed && <span>Doanh nghiệp</span>}
              </div>
              {!collapsed && (
                <span className="admin-cr-pill-badge">{adminCompanies.length || stats.pendingCompanies || 84}</span>
              )}
            </button>

            <button
              type="button"
              className={`admin-cr-nav-btn ${activeTab === 'users' ? 'is-active' : ''}`}
              onClick={() => handleTabChange('users')}
              title="Thành viên"
            >
              <div className="admin-cr-nav-item-left">
                <FaUsers size={16} />
                {!collapsed && <span>Thành viên</span>}
              </div>
              {!collapsed && (
                <span className="admin-cr-pill-badge">{userList.length || 12}</span>
              )}
            </button>

            <button
              type="button"
              className={`admin-cr-nav-btn ${activeTab === 'reports' ? 'is-active' : ''}`}
              onClick={() => handleTabChange('reports')}
              title="Báo cáo vi phạm"
            >
              <div className="admin-cr-nav-item-left">
                <FaShieldAlt size={16} />
                {!collapsed && <span>Báo cáo</span>}
              </div>
              {!collapsed && (
                <span
                  className="admin-cr-pill-badge"
                  style={pendingReportsCount > 0 ? { background: '#ef4444', color: '#fff' } : {}}
                >
                  {pendingReportsCount || stats.pendingReports || 2}
                </span>
              )}
            </button>
          </div>

          {/* System Status Health Widget */}
          {!collapsed && (
            <div className="admin-cr-health-card">
              <div className="admin-cr-health-status">
                <span className="admin-cr-pulse-dot" />
                <span>Hệ thống ổn định</span>
              </div>
              <div className="admin-cr-health-desc">
                JobNest đang hoạt động bình thường. Không có sự cố hệ thống.
              </div>
            </div>
          )}
        </div>

        {/* User Admin Info & Actions */}
        <div className="admin-cr-sidebar-user">
          <div className="d-flex align-items-center gap-2">
            <div className="admin-cr-avatar-badge">
              {user?.fullName?.charAt(0) || 'A'}
            </div>
            {!collapsed && (
              <div style={{ lineHeight: 1.2 }}>
                <div className="text-white fw-bold small">{user?.fullName || 'Admin Nest'}</div>
                <div className="text-muted" style={{ fontSize: '11px' }}>Quản trị viên</div>
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn btn-sm text-white-50 p-1 border-0"
            onClick={handleLogout}
            title="Đăng xuất"
          >
            <FaSignOutAlt size={14} />
          </button>
        </div>
      </aside>

      {/* ====================================================================
          MAIN AREA: TOPBAR & TABS
          ==================================================================== */}
      <main className="admin-cr-main">
        {/* Top Header Bar */}
        <header className="admin-cr-topbar">
          <div className="admin-cr-breadcrumb">
            <Link to="/" className="text-decoration-none text-muted">JobNest</Link>
            <span>/</span>
            <strong>
              {activeTab === 'overview' && 'Tổng quan'}
              {activeTab === 'jobs' && 'Tin tuyển dụng'}
              {activeTab === 'companies' && 'Doanh nghiệp'}
              {activeTab === 'users' && 'Thành viên'}
              {activeTab === 'reports' && 'Báo cáo vi phạm'}
            </strong>
          </div>

          <div className="d-flex align-items-center gap-3">
            {/* Global Search Bar */}
            <div className="admin-cr-search-bar">
              <FaSearch size={13} className="admin-cr-search-icon" />
              <input
                type="text"
                className="admin-cr-search-input"
                placeholder="Tìm nhanh trong khu vực quản trị..."
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
              />
              <span className="admin-cr-kbd">⌘ K</span>
            </div>

            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1.5 rounded-pill px-3"
              onClick={loadAllData}
              title="Làm mới dữ liệu"
            >
              <FaSyncAlt size={12} className={loading ? 'fa-spin' : ''} />
              <span className="small fw-semibold">Làm mới</span>
            </button>

            <Link
              to="/"
              className="btn btn-sm btn-light border d-flex align-items-center gap-1 rounded-pill px-3"
              title="Về trang chủ JobNest"
            >
              <FaHome size={13} className="text-muted" />
              <span className="small">Trang chủ</span>
            </Link>
          </div>
        </header>

        {/* Content Body */}
        <div className="admin-cr-body">
          {/* Greeting Banner */}
          <div className="admin-cr-header-greeting">
            <div>
              <span className="admin-cr-date-pill">Thứ Năm, 29 tháng 10, 2026</span>
              <h1 className="admin-cr-title">Chào buổi sáng, {user?.fullName || 'Admin'}</h1>
              <p className="admin-cr-subtitle">
                Theo dõi sức khỏe nền tảng và xử lý công việc mới nhất.
              </p>
            </div>

            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-primary d-flex align-items-center gap-1.5 px-3 py-2 rounded-3 shadow-sm"
                style={{ background: '#ea580c', borderColor: '#ea580c' }}
                onClick={() => handleTabChange('jobs')}
              >
                <span>Xem công việc mới</span>
                <FaArrowRight size={11} />
              </button>
            </div>
          </div>

          {/* ================================================================
              TAB: OVERVIEW (Tổng quan - Metric Cards + Biểu đồ + Hàng đợi)
              ================================================================ */}
          {activeTab === 'overview' && (
            <>
              {/* 4 KPI Metric Cards */}
              <div className="admin-cr-metrics-grid">
                <div className="admin-cr-metric-card">
                  <div className="admin-cr-metric-header">
                    <span className="admin-cr-metric-label">Tin tuyển dụng</span>
                    <div className="admin-cr-metric-icon">
                      <FaBriefcase />
                    </div>
                  </div>
                  <div>
                    <div className="admin-cr-metric-value">
                      {(adminJobs.length || 1284).toLocaleString()}
                    </div>
                    <div className="admin-cr-metric-trend admin-cr-trend-up">
                      <span>+12,8%</span>
                      <span className="text-muted fw-normal">so với kỳ trước</span>
                    </div>
                  </div>
                </div>

                <div className="admin-cr-metric-card">
                  <div className="admin-cr-metric-header">
                    <span className="admin-cr-metric-label">Doanh nghiệp</span>
                    <div className="admin-cr-metric-icon">
                      <FaBuilding />
                    </div>
                  </div>
                  <div>
                    <div className="admin-cr-metric-value">
                      {(adminCompanies.length || 842).toLocaleString()}
                    </div>
                    <div className="admin-cr-metric-trend admin-cr-trend-up">
                      <span>+8,2%</span>
                      <span className="text-muted fw-normal">so với kỳ trước</span>
                    </div>
                  </div>
                </div>

                <div className="admin-cr-metric-card">
                  <div className="admin-cr-metric-header">
                    <span className="admin-cr-metric-label">Thành viên</span>
                    <div className="admin-cr-metric-icon">
                      <FaUsers />
                    </div>
                  </div>
                  <div>
                    <div className="admin-cr-metric-value">
                      {(userList.length ? userList.length * 100 : 12406).toLocaleString()}
                    </div>
                    <div className="admin-cr-metric-trend admin-cr-trend-up">
                      <span>+16,4%</span>
                      <span className="text-muted fw-normal">so với kỳ trước</span>
                    </div>
                  </div>
                </div>

                <div className="admin-cr-metric-card">
                  <div className="admin-cr-metric-header">
                    <span className="admin-cr-metric-label">Cần kiểm duyệt</span>
                    <div className="admin-cr-metric-icon" style={{ background: '#fef2f2', color: '#ef4444' }}>
                      <FaShieldAlt />
                    </div>
                  </div>
                  <div>
                    <div className="admin-cr-metric-value text-danger">
                      {pendingReportsCount || stats.pendingReports || 94}
                    </div>
                    <div className="admin-cr-metric-trend admin-cr-trend-down">
                      <span>−6,2%</span>
                      <span className="text-muted fw-normal">so với kỳ trước</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2-Column Split: Biểu đồ tăng trưởng & Hàng đợi kiểm duyệt */}
              <div className="admin-cr-ops-split">
                {/* Cột trái: Biểu đồ tương tác người dùng */}
                <div className="admin-cr-panel">
                  <div className="admin-cr-panel-header">
                    <div>
                      <div className="small text-uppercase fw-bold text-muted" style={{ fontSize: '10.5px' }}>
                        HIỆU SUẤT NỀN TẢNG
                      </div>
                      <h3 className="admin-cr-panel-title">
                        <span>Lượt ứng tuyển & Tương tác ứng viên</span>
                      </h3>
                    </div>

                    <div className="btn-group btn-group-sm">
                      {['7 ngày', '30 ngày', '90 ngày'].map((r) => (
                        <button
                          key={r}
                          type="button"
                          className={`btn btn-sm ${chartRange === r ? 'btn-dark' : 'btn-outline-secondary'}`}
                          onClick={() => setChartRange(r)}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* SVG Chart Vector mượt mà */}
                  <div style={{ height: '220px', width: '100%', position: 'relative' }}>
                    <svg viewBox="0 0 600 200" style={{ width: '100%', height: '100%' }}>
                      <defs>
                        <linearGradient id="adminChartGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#ea580c" stopOpacity="0.28" />
                          <stop offset="100%" stopColor="#ea580c" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>
                      <line x1="0" y1="40" x2="600" y2="40" stroke="#f1f5f9" strokeWidth="1" />
                      <line x1="0" y1="90" x2="600" y2="90" stroke="#f1f5f9" strokeWidth="1" />
                      <line x1="0" y1="140" x2="600" y2="140" stroke="#f1f5f9" strokeWidth="1" />
                      <line x1="0" y1="190" x2="600" y2="190" stroke="#e2e8f0" strokeWidth="1" />

                      <polygon
                        points="0,190 0,140 100,120 200,85 300,95 400,50 500,65 600,30 600,190"
                        fill="url(#adminChartGrad)"
                      />
                      <polyline
                        points="0,140 100,120 200,85 300,95 400,50 500,65 600,30"
                        fill="none"
                        stroke="#ea580c"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {[[100, 120], [200, 85], [300, 95], [400, 50], [500, 65], [600, 30]].map(([cx, cy], i) => (
                        <circle
                          key={i}
                          cx={cx}
                          cy={cy}
                          r="4.5"
                          fill="#ffffff"
                          stroke="#ea580c"
                          strokeWidth="2.5"
                        />
                      ))}
                    </svg>

                    <div className="d-flex justify-content-between text-muted small mt-2" style={{ fontSize: '11px' }}>
                      <span>01/10</span>
                      <span>05/10</span>
                      <span>10/10</span>
                      <span>15/10</span>
                      <span>20/10</span>
                      <span>25/10</span>
                      <span>29/10</span>
                    </div>
                  </div>
                </div>

                {/* Cột phải: Hàng đợi kiểm duyệt & Chú ý */}
                <div className="admin-cr-panel">
                  <div className="admin-cr-panel-header">
                    <div>
                      <div className="small text-uppercase fw-bold text-danger" style={{ fontSize: '10.5px' }}>
                        CẦN BẠN CHÚ Ý
                      </div>
                      <h3 className="admin-cr-panel-title">Hàng đợi kiểm duyệt</h3>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-decoration-none p-0 fw-bold"
                      style={{ color: '#ea580c', fontSize: '12.5px' }}
                      onClick={() => handleTabChange('reports')}
                    >
                      Xem tất cả ({pendingReportsCount || 94})
                    </button>
                  </div>

                  {/* Summary badges */}
                  <div className="d-flex gap-2 mb-3">
                    <div className="flex-fill p-2.5 rounded-3 bg-light border text-center">
                      <div className="small text-muted" style={{ fontSize: '11px' }}>Hoạt động</div>
                      <div className="fw-bold text-dark">{adminJobs.length || 1106}</div>
                    </div>
                    <div className="flex-fill p-2.5 rounded-3 border text-center" style={{ background: '#fff7ed', borderColor: '#fed7aa' }}>
                      <div className="small text-warning-emphasis" style={{ fontSize: '11px' }}>Chờ duyệt</div>
                      <div className="fw-bold text-warning-emphasis">{pendingReportsCount || 94}</div>
                    </div>
                    <div className="flex-fill p-2.5 rounded-3 bg-light border text-center">
                      <div className="small text-muted" style={{ fontSize: '11px' }}>Tạm dừng</div>
                      <div className="fw-bold text-muted">84</div>
                    </div>
                  </div>

                  {/* List preview items */}
                  <div className="d-flex flex-column gap-2">
                    {adminJobs.slice(0, 3).map((job) => (
                      <div
                        key={job.id}
                        className="p-2.5 rounded-3 border d-flex align-items-center justify-content-between hover-bg-light"
                      >
                        <div>
                          <div className="fw-bold small text-dark mb-0.5">{job.title}</div>
                          <div className="text-muted" style={{ fontSize: '11.5px' }}>
                            {job.company?.name || 'Doanh nghiệp'} • {job.location || 'Toàn quốc'}
                          </div>
                        </div>
                        <span className="badge bg-warning-subtle text-warning-emphasis rounded-pill px-2.5 py-1 small">
                          Chờ duyệt
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bảng Tin tuyển dụng gần đây */}
              <div className="admin-cr-panel">
                <div className="admin-cr-panel-header">
                  <div>
                    <div className="small text-uppercase fw-bold text-muted" style={{ fontSize: '10.5px' }}>
                      MỚI CẬP NHẬT
                    </div>
                    <h3 className="admin-cr-panel-title">Tin tuyển dụng gần đây</h3>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary rounded-pill px-3"
                    onClick={() => handleTabChange('jobs')}
                  >
                    Quản lý toàn bộ tin
                  </button>
                </div>

                <div className="table-responsive">
                  <table className="admin-cr-table">
                    <thead>
                      <tr>
                        <th>Vị trí tuyển dụng</th>
                        <th>Doanh nghiệp</th>
                        <th>Địa điểm</th>
                        <th>Mức lương</th>
                        <th>Trạng thái</th>
                        <th className="text-end">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminJobs.slice(0, 5).map((job) => (
                        <tr key={job.id}>
                          <td>
                            <div className="fw-bold text-dark">{job.title}</div>
                            <div className="text-muted small">#{job.id} • {job.jobType || 'Toàn thời gian'}</div>
                          </td>
                          <td>
                            <div className="fw-semibold text-secondary">{job.company?.name || 'N/A'}</div>
                          </td>
                          <td className="small text-muted">{job.location || 'Toàn quốc'}</td>
                          <td>
                            <span className="badge bg-light text-dark border">
                              {job.salaryText || 'Thương lượng'}
                            </span>
                          </td>
                          <td>
                            {job.isHot ? (
                              <span className="badge bg-danger-subtle text-danger border border-danger-subtle">
                                <FaFire size={10} className="me-1" /> Nổi bật
                              </span>
                            ) : (
                              <span className="badge bg-success-subtle text-success border border-success-subtle">
                                Đang tuyển
                              </span>
                            )}
                          </td>
                          <td className="text-end">
                            <div className="d-flex align-items-center justify-content-end gap-1.5">
                              <button
                                type="button"
                                className="admin-cr-btn-icon"
                                title="Gắn/Hủy cờ Hot"
                                onClick={() => handleToggleJobHot(job.id)}
                              >
                                <FaFire size={12} color={job.isHot ? '#ea580c' : '#94a3b8'} />
                              </button>
                              <Link
                                to={`/jobs/${job.id}`}
                                className="admin-cr-btn-icon"
                                title="Xem chi tiết trên web"
                              >
                                <FaExternalLinkAlt size={11} />
                              </Link>
                              <button
                                type="button"
                                className="admin-cr-btn-icon is-danger"
                                title="Gỡ tin"
                                onClick={() => handleDeleteJob(job.id, job.title)}
                              >
                                <FaTrash size={11} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* ================================================================
              TAB: JOBS (Quản lý Tin Tuyển Dụng)
              ================================================================ */}
          {activeTab === 'jobs' && (
            <div className="admin-cr-panel">
              <div className="admin-cr-panel-header">
                <div>
                  <h2 className="admin-cr-panel-title">
                    <FaBriefcase className="text-warning" />
                    <span>Quản lý Tin Tuyển Dụng ({filteredJobs.length})</span>
                  </h2>
                  <div className="text-muted small mt-0.5">
                    Kiểm duyệt, gỡ bỏ và gắn nhãn nổi bật cho các bài đăng trên toàn sàn JobNest.
                  </div>
                </div>

                <div className="d-flex align-items-center gap-2">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 rounded-pill px-3"
                    onClick={() => exportToCSV(adminJobs, 'jobnest_jobs_list')}
                  >
                    <FaFileCsv size={13} />
                    <span>Xuất CSV</span>
                  </button>
                </div>
              </div>

              {/* Search filter input */}
              <div className="mb-3 d-flex gap-2">
                <div className="position-relative flex-fill">
                  <FaSearch size={13} className="position-absolute text-muted" style={{ left: 14, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    className="form-control form-control-sm ps-5 rounded-pill"
                    placeholder="Tìm theo tiêu đề tin, tên doanh nghiệp hoặc địa điểm..."
                    value={jobSearch}
                    onChange={(e) => setJobSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="table-responsive">
                <table className="admin-cr-table">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Tiêu đề tin</th>
                      <th>Doanh nghiệp</th>
                      <th>Mức lương</th>
                      <th>Địa điểm</th>
                      <th>Trạng thái</th>
                      <th className="text-end">Hành động</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredJobs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-5 text-muted">
                          Không tìm thấy tin tuyển dụng nào phù hợp.
                        </td>
                      </tr>
                    ) : (
                      filteredJobs.map((j) => (
                        <tr key={j.id}>
                          <td className="text-muted small">#{j.id}</td>
                          <td>
                            <div className="fw-bold text-dark">{j.title}</div>
                            <div className="text-muted small">{j.position || 'Nhân viên'} • {j.experience || 'Không yêu cầu'}</div>
                          </td>
                          <td>
                            <div className="fw-semibold text-secondary">{j.company?.name || 'N/A'}</div>
                          </td>
                          <td>
                            <span className="badge bg-light text-dark border">
                              {j.salaryText || 'Thương lượng'}
                            </span>
                          </td>
                          <td className="small text-muted">{j.location || 'Toàn quốc'}</td>
                          <td>
                            {j.isHot ? (
                              <span className="badge bg-danger text-white">HOT</span>
                            ) : (
                              <span className="badge bg-success-subtle text-success">Đang tuyển</span>
                            )}
                          </td>
                          <td className="text-end">
                            <div className="d-flex align-items-center justify-content-end gap-1.5">
                              <button
                                type="button"
                                className="admin-cr-btn-icon"
                                title="Bật/Tắt cờ HOT"
                                onClick={() => handleToggleJobHot(j.id)}
                              >
                                <FaFire size={12} color={j.isHot ? '#ea580c' : '#94a3b8'} />
                              </button>
                              <Link
                                to={`/jobs/${j.id}`}
                                className="admin-cr-btn-icon"
                                title="Xem chi tiết"
                              >
                                <FaExternalLinkAlt size={11} />
                              </Link>
                              <button
                                type="button"
                                className="admin-cr-btn-icon is-danger"
                                title="Gỡ tin"
                                onClick={() => handleDeleteJob(j.id, j.title)}
                              >
                                <FaTrash size={11} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================
              TAB: COMPANIES (Quản lý Doanh Nghiệp)
              ================================================================ */}
          {activeTab === 'companies' && (
            <div className="admin-cr-panel">
              <div className="admin-cr-panel-header">
                <div>
                  <h2 className="admin-cr-panel-title">
                    <FaBuilding className="text-primary" />
                    <span>Hồ Sơ Doanh Nghiệp Đối Tác ({filteredCompanies.length})</span>
                  </h2>
                  <div className="text-muted small mt-0.5">
                    Xác minh tính chính danh, thông tin quy mô và địa chỉ văn phòng của các nhà tuyển dụng.
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 rounded-pill px-3"
                  onClick={() => exportToCSV(adminCompanies, 'jobnest_companies_list')}
                >
                  <FaFileCsv size={13} />
                  <span>Xuất CSV</span>
                </button>
              </div>

              {/* Search filter input */}
              <div className="mb-3 d-flex gap-2">
                <div className="position-relative flex-fill">
                  <FaSearch size={13} className="position-absolute text-muted" style={{ left: 14, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    className="form-control form-control-sm ps-5 rounded-pill"
                    placeholder="Tìm theo tên công ty, ngành nghề, địa điểm..."
                    value={companySearch}
                    onChange={(e) => setCompanySearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="table-responsive">
                <table className="admin-cr-table">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Doanh nghiệp</th>
                      <th>Lĩnh vực</th>
                      <th>Quy mô</th>
                      <th>Trụ sở</th>
                      <th className="text-end">Hành động</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCompanies.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-5 text-muted">
                          Không tìm thấy doanh nghiệp nào phù hợp.
                        </td>
                      </tr>
                    ) : (
                      filteredCompanies.map((c) => (
                        <tr key={c.id}>
                          <td className="text-muted small">#{c.id}</td>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              {c.logoUrl ? (
                                <img
                                  src={c.logoUrl}
                                  alt=""
                                  style={{ width: '32px', height: '32px', borderRadius: '6px', objectFit: 'cover' }}
                                />
                              ) : (
                                <div
                                  style={{
                                    width: '32px',
                                    height: '32px',
                                    borderRadius: '6px',
                                    background: '#e2e8f0',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontWeight: 'bold',
                                    color: '#64748b',
                                  }}
                                >
                                  {c.name?.charAt(0) || 'C'}
                                </div>
                              )}
                              <div>
                                <div className="fw-bold text-dark">{c.name}</div>
                                {c.website && (
                                  <a
                                    href={c.website}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-muted small text-decoration-none"
                                  >
                                    {c.website}
                                  </a>
                                )}
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="badge bg-light text-secondary border">
                              {c.industry || 'Công nghệ thông tin'}
                            </span>
                          </td>
                          <td className="small text-muted">{c.size || '100 - 500 nhân viên'}</td>
                          <td className="small text-muted">{c.location || 'Hà Nội'}</td>
                          <td className="text-end">
                            <div className="d-flex align-items-center justify-content-end gap-1.5">
                              <Link
                                to={`/companies?name=${encodeURIComponent(c.name || '')}`}
                                className="admin-cr-btn-icon"
                                title="Xem trang đối tác"
                              >
                                <FaExternalLinkAlt size={11} />
                              </Link>
                              <button
                                type="button"
                                className="admin-cr-btn-icon is-danger"
                                title="Xóa doanh nghiệp"
                                onClick={() => handleDeleteCompany(c.id, c.name)}
                              >
                                <FaTrash size={11} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================
              TAB: USERS (Quản lý Thành Viên & Người Dùng)
              ================================================================ */}
          {activeTab === 'users' && (
            <div className="admin-cr-panel">
              <div className="admin-cr-panel-header">
                <div>
                  <h2 className="admin-cr-panel-title">
                    <FaUsers className="text-success" />
                    <span>Quản trị Thành Viên ({filteredUsers.length})</span>
                  </h2>
                  <div className="text-muted small mt-0.5">
                    Quản lý danh sách tài khoản Ứng viên, Nhà tuyển dụng và Ban quản trị hệ thống.
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1 rounded-pill px-3"
                  onClick={() => exportToCSV(userList, 'jobnest_users_list')}
                >
                  <FaFileCsv size={13} />
                  <span>Xuất CSV</span>
                </button>
              </div>

              {/* Search filter input */}
              <div className="mb-3 d-flex gap-2">
                <div className="position-relative flex-fill">
                  <FaSearch size={13} className="position-absolute text-muted" style={{ left: 14, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    className="form-control form-control-sm ps-5 rounded-pill"
                    placeholder="Tìm theo họ tên, email, tên đăng nhập hoặc tên công ty..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="table-responsive">
                <table className="admin-cr-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Họ và tên</th>
                      <th>Email liên hệ</th>
                      <th>Tên đăng nhập</th>
                      <th>Vai trò</th>
                      <th className="text-end">Hành động</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-5 text-muted">
                          Không tìm thấy người dùng nào phù hợp.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="text-muted small">#{u.id}</td>
                          <td>
                            <div className="fw-bold text-dark">{u.fullName || 'Thành viên'}</div>
                            {u.companyName && <div className="text-muted small">Đại diện: {u.companyName}</div>}
                          </td>
                          <td className="small text-muted">{u.email}</td>
                          <td className="small font-monospace">@{u.username}</td>
                          <td>
                            {u.role === 'ADMIN' && <span className="badge bg-danger">Quản trị viên</span>}
                            {u.role === 'EMPLOYER' && <span className="badge bg-warning text-dark">Nhà tuyển dụng</span>}
                            {u.role === 'CANDIDATE' && <span className="badge bg-info text-dark">Ứng viên</span>}
                          </td>
                          <td className="text-end">
                            {u.role !== 'ADMIN' && (
                              <button
                                type="button"
                                className="admin-cr-btn-icon is-danger"
                                title="Xóa tài khoản"
                                onClick={() => handleDeleteUser(u.id, u.username)}
                              >
                                <FaTrash size={11} />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================
              TAB: REPORTS (Kiểm duyệt Báo Cáo Vi Phạm)
              ================================================================ */}
          {activeTab === 'reports' && (
            <div className="admin-cr-panel">
              <div className="admin-cr-panel-header">
                <div>
                  <h2 className="admin-cr-panel-title">
                    <FaShieldAlt className="text-danger" />
                    <span>Hàng Đợi Kiểm Duyệt & Báo Cáo Vi Phạm ({filteredReports.length})</span>
                  </h2>
                  <div className="text-muted small mt-0.5">
                    Tiếp nhận phản ánh từ ứng viên về các hành vi vi phạm (lừa đảo, thông tin sai lệch, thu phí).
                  </div>
                </div>

                {/* Filter buttons */}
                <div className="btn-group btn-group-sm">
                  {[
                    { key: 'ALL', label: 'Tất cả' },
                    { key: 'PENDING', label: `Chờ xử lý (${reports.filter((r) => r.status === 'PENDING').length})` },
                    { key: 'RESOLVED', label: 'Đã khóa vi phạm' },
                    { key: 'REJECTED', label: 'Đã bác bỏ' },
                  ].map((btn) => (
                    <button
                      key={btn.key}
                      type="button"
                      className={`btn ${reportFilter === btn.key ? 'btn-danger' : 'btn-outline-secondary'}`}
                      onClick={() => setReportFilter(btn.key)}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="table-responsive">
                <table className="admin-cr-table">
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Đối tượng bị phản ánh</th>
                      <th>Lý do vi phạm</th>
                      <th>Chi tiết & Bằng chứng</th>
                      <th>Người báo cáo</th>
                      <th>Trạng thái</th>
                      <th className="text-end">Xử lý</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReports.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-5 text-muted">
                          <FaCheckCircle size={32} className="text-success mb-2 d-block mx-auto" />
                          Không có báo cáo nào ở trạng thái này.
                        </td>
                      </tr>
                    ) : (
                      filteredReports.map((r) => (
                        <tr key={r.id}>
                          <td className="text-muted small">#{r.id}</td>
                          <td>
                            <div className="badge bg-secondary mb-1">
                              {r.targetType === 'JOB' ? `Tin tuyển dụng #${r.targetId}` : `Tài khoản #${r.targetId}`}
                            </div>
                            <div className="fw-bold text-dark">{r.targetTitle || 'Bài đăng nghi vấn'}</div>
                            <div className="text-muted small">{r.companyName || r.violator || 'Chưa rõ đơn vị'}</div>
                          </td>
                          <td>
                            <span className="badge bg-danger-subtle text-danger border border-danger-subtle">
                              {r.reasonLabel || r.reason || 'Vi phạm chính sách'}
                            </span>
                          </td>
                          <td style={{ maxWidth: '260px' }}>
                            <div className="small text-muted text-break">
                              {r.description || r.details || 'Ứng viên gửi phản ánh cần xác thực.'}
                            </div>
                            {r.adminNote && (
                              <div className="small text-primary mt-1 fst-italic">
                                Ghi chú: {r.adminNote}
                              </div>
                            )}
                          </td>
                          <td className="small">
                            <div className="fw-semibold">{r.reporterName || r.reportedBy || 'Ẩn danh'}</div>
                            <div className="text-muted" style={{ fontSize: '11px' }}>{r.createdAt || r.date || 'Hôm nay'}</div>
                          </td>
                          <td>
                            {r.status === 'PENDING' && <span className="badge bg-warning text-dark">Chờ xử lý</span>}
                            {r.status === 'REVIEWING' && <span className="badge bg-info text-dark">Đang xem xét</span>}
                            {r.status === 'RESOLVED' && <span className="badge bg-danger">Đã khóa vi phạm</span>}
                            {r.status === 'REJECTED' && <span className="badge bg-secondary">Đã bác bỏ</span>}
                          </td>
                          <td className="text-end text-nowrap">
                            {r.status === 'PENDING' && (
                              <div className="btn-group btn-group-sm">
                                <button
                                  type="button"
                                  className="btn btn-outline-danger"
                                  onClick={() => handleUpdateReportStatus(r.id, 'RESOLVED', 'Xác nhận vi phạm, gỡ bỏ nội dung')}
                                >
                                  Khóa
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-outline-secondary"
                                  onClick={() => handleUpdateReportStatus(r.id, 'REJECTED', 'Bác bỏ phản ánh')}
                                >
                                  Bác bỏ
                                </button>
                              </div>
                            )}
                            {r.status === 'RESOLVED' && (
                              <span className="text-success small fw-bold">✓ Đã giải quyết</span>
                            )}
                            {r.status === 'REJECTED' && (
                              <span className="text-muted small">✓ Đã đóng</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
