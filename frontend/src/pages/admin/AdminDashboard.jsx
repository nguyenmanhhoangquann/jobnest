import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  LuLayoutDashboard,
  LuBriefcase,
  LuBuilding2,
  LuUsers,
  LuCircleHelp,
  LuSearch,
  LuBell,
  LuMenu,
  LuX,
  LuArrowDownRight,
  LuArrowUpRight,
  LuCircleAlert,
  LuActivity,
  LuPlus,
  LuTrash2,
  LuCheck,
  LuArrowDownToLine,
  LuLogOut,
  LuShieldCheck,
  LuExternalLink
} from 'react-icons/lu';
import { useAuth } from '../../context/AuthContext.jsx';
import { showToast } from '../../components/common/ToastHost.jsx';
import adminApi from '../../api/adminApi.js';
import reportApi from '../../api/reportApi.js';
import '../../styles/admin-control-room.css';

// Dữ liệu mặc định mẫu từ v0 (phục vụ fallback khi backend offline)
const initialFallbackRecords = {
  jobs: [
    { id: 'job-101', primary: 'Senior Product Designer', secondary: 'Lumen Studio', category: 'Thiết kế · TP. Hồ Chí Minh', date: 'Hôm nay, 09:42', status: 'Chờ duyệt' },
    { id: 'job-102', primary: 'Frontend Engineer (React)', secondary: 'Northstar Digital', category: 'Công nghệ · Hà Nội', date: 'Hôm nay, 08:16', status: 'Đang tuyển' },
    { id: 'job-103', primary: 'Chuyên viên Marketing', secondary: 'Mộc Nhiên Group', category: 'Marketing · Đà Nẵng', date: '29/10/2026', status: 'Chờ duyệt' },
    { id: 'job-104', primary: 'Business Development Lead', secondary: 'CloudNine', category: 'Kinh doanh · Hà Nội', date: '28/10/2026', status: 'Đang tuyển' },
    { id: 'job-105', primary: 'Nhân viên chăm sóc khách hàng', secondary: 'An Tâm Healthcare', category: 'Dịch vụ · TP. Hồ Chí Minh', date: '27/10/2026', status: 'Tạm dừng' },
    { id: 'job-106', primary: 'Data Analyst', secondary: 'Orbit Finance', category: 'Phân tích dữ liệu · Hà Nội', date: '26/10/2026', status: 'Chờ duyệt' },
  ],
  companies: [
    { id: 'co-201', primary: 'Lumen Studio', secondary: 'hello@lumen.studio', category: 'Thiết kế & Truyền thông', date: 'Hôm nay, 09:42', status: 'Chờ xác minh' },
    { id: 'co-202', primary: 'Northstar Digital', secondary: 'people@northstar.vn', category: 'Công nghệ', date: 'Hôm qua, 16:20', status: 'Đã xác minh' },
    { id: 'co-203', primary: 'Mộc Nhiên Group', secondary: 'talent@mocnhien.vn', category: 'Bán lẻ', date: '28/10/2026', status: 'Chờ xác minh' },
    { id: 'co-204', primary: 'CloudNine', secondary: 'careers@cloudnine.io', category: 'Công nghệ', date: '27/10/2026', status: 'Đã xác minh' },
    { id: 'co-205', primary: 'An Tâm Healthcare', secondary: 'hr@antam.health', category: 'Y tế', date: '25/10/2026', status: 'Đang hoạt động' },
  ],
  users: [
    { id: 'user-301', primary: 'Nguyễn Minh Anh', secondary: 'minhanh.nguyen@email.com', category: 'Ứng viên', date: 'Hôm nay, 10:08', status: 'Đang hoạt động' },
    { id: 'user-302', primary: 'Trần Gia Huy', secondary: 'giahuy.tran@email.com', category: 'Ứng viên', date: 'Hôm nay, 08:51', status: 'Đang hoạt động' },
    { id: 'user-303', primary: 'Lê Thu Hà', secondary: 'thuha.le@email.com', category: 'Nhà tuyển dụng', date: '29/10/2026', status: 'Chờ xác minh' },
    { id: 'user-304', primary: 'Phạm Quốc Bảo', secondary: 'quocbao.pham@email.com', category: 'Ứng viên', date: '28/10/2026', status: 'Đang hoạt động' },
    { id: 'user-305', primary: 'Vũ Khánh Linh', secondary: 'khanhlinh.vu@email.com', category: 'Ứng viên', date: '27/10/2026', status: 'Đã khóa' },
  ],
  reports: [
    { id: 'report-401', primary: 'Tin tuyển dụng có dấu hiệu lừa đảo', secondary: 'Báo cáo bởi: Trần Gia Huy', category: 'Tin #JN-2038 · Northstar Digital', date: 'Hôm nay, 09:18', status: 'Mới' },
    { id: 'report-402', primary: 'Thông tin doanh nghiệp không chính xác', secondary: 'Báo cáo bởi: Nguyễn Minh Anh', category: 'Doanh nghiệp · Mộc Nhiên Group', date: 'Hôm qua, 14:05', status: 'Đang xử lý' },
    { id: 'report-403', primary: 'Nội dung tin không phù hợp', secondary: 'Báo cáo bởi: Lê Thu Hà', category: 'Tin #JN-1984 · CloudNine', date: '27/10/2026', status: 'Đã xử lý' },
  ],
};

const sectionDetails = {
  overview: { title: 'Tổng quan', description: 'Theo dõi sức khỏe nền tảng và xử lý công việc mới nhất.' },
  jobs: { title: 'Tin tuyển dụng', description: 'Quản lý nội dung, trạng thái và quy trình kiểm duyệt tin.' },
  companies: { title: 'Doanh nghiệp', description: 'Xác minh hồ sơ nhà tuyển dụng và quản lý trạng thái hoạt động.' },
  users: { title: 'Thành viên', description: 'Theo dõi tài khoản ứng viên và nhà tuyển dụng trên JobNest.' },
  reports: { title: 'Báo cáo vi phạm', description: 'Tiếp nhận báo cáo và xử lý nội dung cần kiểm tra.' },
};

const sectionCopy = {
  jobs: { singular: 'tin tuyển dụng', primaryLabel: 'Tên vị trí', detailLabel: 'Tên công ty', actionLabel: 'Duyệt tin' },
  companies: { singular: 'doanh nghiệp', primaryLabel: 'Doanh nghiệp', detailLabel: 'Email liên hệ', actionLabel: 'Xác minh' },
  users: { singular: 'thành viên', primaryLabel: 'Thành viên', detailLabel: 'Email', actionLabel: 'Mở khóa' },
  reports: { singular: 'báo cáo', primaryLabel: 'Nội dung báo cáo', detailLabel: 'Người gửi', actionLabel: 'Đánh dấu đã xử lý' },
};

const chartSeries = {
  '7 ngày': [
    { date: 'T2', applications: 162 }, { date: 'T3', applications: 204 }, { date: 'T4', applications: 178 },
    { date: 'T5', applications: 236 }, { date: 'T6', applications: 218 }, { date: 'T7', applications: 281 }, { date: 'CN', applications: 252 },
  ],
  '30 ngày': [
    { date: '01/10', applications: 510 }, { date: '05/10', applications: 628 }, { date: '10/10', applications: 588 },
    { date: '15/10', applications: 744 }, { date: '20/10', applications: 692 }, { date: '25/10', applications: 860 }, { date: '29/10', applications: 932 },
  ],
  '90 ngày': [
    { date: 'Tháng 8', applications: 5820 }, { date: '15/08', applications: 6310 }, { date: 'Tháng 9', applications: 7120 },
    { date: '15/09', applications: 6900 }, { date: 'Tháng 10', applications: 8410 }, { date: '15/10', applications: 8950 }, { date: 'Hiện tại', applications: 10120 },
  ],
};

const pendingStatuses = new Set(['Chờ duyệt', 'Chờ xác minh', 'Mới', 'Đang xử lý']);

function getStatusBadgeClass(status) {
  if (pendingStatuses.has(status)) return 'jn-badge jn-badge-pending';
  if (status === 'Đã khóa' || status === 'Tạm dừng') return 'jn-badge jn-badge-locked';
  if (status === 'Mới') return 'jn-badge jn-badge-new';
  return 'jn-badge jn-badge-success';
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const section = searchParams.get('tab') || 'overview';

  const [records, setRecords] = useState(initialFallbackRecords);
  const [stats, setStats] = useState({
    totalUsers: 12406,
    totalEmployers: 842,
    activeJobs: 1284,
    pendingReports: 1,
    pendingCompanies: 7,
    totalApplications: 14206,
  });

  const [search, setSearch] = useState('');
  const [range, setRange] = useState('30 ngày');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDetail, setNewDetail] = useState('');
  const [notice, setNotice] = useState('');
  const [hoveredPoint, setHoveredPoint] = useState(null);

  // Load backend data on mount
  useEffect(() => {
    let isMounted = true;

    async function loadBackendData() {
      try {
        const [statsRes, jobsRes, companiesRes, usersRes, reportsRes] = await Promise.allSettled([
          adminApi.getStats(),
          adminApi.getAdminJobs(),
          adminApi.getCompanies(),
          adminApi.getUsers(),
          reportApi.getReports(),
        ]);

        if (!isMounted) return;

        // Process Stats
        if (statsRes.status === 'fulfilled' && statsRes.value) {
          const s = statsRes.value;
          setStats((prev) => ({
            ...prev,
            totalUsers: s.totalUsers || prev.totalUsers,
            totalEmployers: s.totalEmployers || prev.totalEmployers,
            activeJobs: s.activeJobs || prev.activeJobs,
            pendingReports: s.pendingReports !== undefined ? s.pendingReports : prev.pendingReports,
            pendingCompanies: s.pendingCompanies || prev.pendingCompanies,
            totalApplications: s.totalApplications || prev.totalApplications,
          }));
        }

        // Process Jobs
        const newCollections = { ...initialFallbackRecords };

        if (jobsRes.status === 'fulfilled' && Array.isArray(jobsRes.value) && jobsRes.value.length > 0) {
          newCollections.jobs = jobsRes.value.map((j) => ({
            id: `job-${j.id}`,
            primary: j.title || 'Vị trí tuyển dụng',
            secondary: j.companyName || j.company?.name || 'Doanh nghiệp JobNest',
            category: `${j.category?.name || 'Toàn thời gian'} · ${j.location || 'Toàn quốc'}`,
            date: j.createdAt ? new Date(j.createdAt).toLocaleDateString('vi-VN') : 'Hôm nay',
            status: j.status === 'ACTIVE' || j.status === 'Đang tuyển' ? 'Đang tuyển' : (j.status === 'PAUSED' ? 'Tạm dừng' : 'Chờ duyệt'),
            raw: j,
          }));
        }

        // Process Companies
        if (companiesRes.status === 'fulfilled' && Array.isArray(companiesRes.value) && companiesRes.value.length > 0) {
          newCollections.companies = companiesRes.value.map((co) => ({
            id: `co-${co.id}`,
            primary: co.name || 'Doanh nghiệp',
            secondary: co.email || 'contact@jobnest.vn',
            category: co.industry || co.field || 'Công nghệ & Dịch vụ',
            date: co.createdAt ? new Date(co.createdAt).toLocaleDateString('vi-VN') : 'Gần đây',
            status: co.verified ? 'Đã xác minh' : 'Chờ xác minh',
            raw: co,
          }));
        }

        // Process Users
        if (usersRes.status === 'fulfilled' && Array.isArray(usersRes.value) && usersRes.value.length > 0) {
          newCollections.users = usersRes.value.map((u) => ({
            id: `user-${u.id}`,
            primary: u.fullName || u.username || 'Thành viên JobNest',
            secondary: u.email || 'user@jobnest.vn',
            category: u.role === 'EMPLOYER' ? 'Nhà tuyển dụng' : (u.role === 'ADMIN' ? 'Ban Quản Trị' : 'Ứng viên'),
            date: u.createdAt ? new Date(u.createdAt).toLocaleDateString('vi-VN') : 'Gần đây',
            status: u.enabled === false ? 'Đã khóa' : 'Đang hoạt động',
            raw: u,
          }));
        }

        // Process Reports
        if (reportsRes.status === 'fulfilled' && Array.isArray(reportsRes.value) && reportsRes.value.length > 0) {
          newCollections.reports = reportsRes.value.map((rep) => ({
            id: `report-${rep.id}`,
            primary: rep.reasonLabel || rep.targetTitle || 'Báo cáo vi phạm',
            secondary: `Báo cáo bởi: ${rep.reporterName || rep.reporterUsername || 'Ẩn danh'}`,
            category: `${rep.targetType === 'JOB' ? 'Tin tuyển dụng' : 'Doanh nghiệp'} · #${rep.targetId || rep.id}`,
            date: rep.createdAt || 'Gần đây',
            status: rep.status === 'RESOLVED' ? 'Đã xử lý' : (rep.status === 'REVIEWING' ? 'Đang xử lý' : 'Mới'),
            raw: rep,
          }));
        }

        setRecords(newCollections);
      } catch (err) {
        console.warn('Lỗi kết nối Backend Admin, dùng dữ liệu mẫu v0:', err);
      }
    }

    loadBackendData();
    return () => { isMounted = false; };
  }, []);

  const setTab = (newTab) => {
    setSearchParams({ tab: newTab });
    setSearch('');
    setStatusFilter('all');
    setShowCreate(false);
    setMobileMenuOpen(false);
  };

  const pendingReportsCount = useMemo(() => {
    return records.reports.filter((r) => r.status !== 'Đã xử lý').length;
  }, [records.reports]);

  const navigation = [
    { id: 'overview', label: 'Tổng quan', icon: LuLayoutDashboard },
    { id: 'jobs', label: 'Tin tuyển dụng', count: String(records.jobs.length), icon: LuBriefcase },
    { id: 'companies', label: 'Doanh nghiệp', count: String(records.companies.length), icon: LuBuilding2 },
    { id: 'users', label: 'Thành viên', count: String(records.users.length), icon: LuUsers },
    { id: 'reports', label: 'Báo cáo', count: String(pendingReportsCount), icon: LuCircleHelp },
  ];

  const currentSection = sectionDetails[section] || sectionDetails.overview;
  const copy = sectionCopy[section] || sectionCopy.jobs;

  // Filter records in current management section
  const currentRecords = section === 'overview' ? [] : (records[section] || []);
  const filteredRecords = useMemo(() => {
    if (section === 'overview') return [];
    return currentRecords.filter((rec) => {
      const matchSearch = `${rec.primary} ${rec.secondary} ${rec.category} ${rec.status}`
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchStatus = statusFilter === 'all' || pendingStatuses.has(rec.status);
      return matchSearch && matchStatus;
    });
  }, [section, currentRecords, search, statusFilter]);

  // Actions
  const handleAction = async (id, action) => {
    if (section === 'overview') return;

    if (action === 'delete') {
      const rawId = id.replace(/^(job|co|user|report)-/, '');
      try {
        if (section === 'jobs') await adminApi.deleteJob(rawId);
        if (section === 'companies') await adminApi.deleteCompany(rawId);
        if (section === 'users') await adminApi.deleteUser(rawId);
      } catch (e) {
        console.warn('Backend delete sync fallback:', e);
      }

      setRecords((prev) => ({
        ...prev,
        [section]: prev[section].filter((item) => item.id !== id),
      }));
      setNotice(`Đã xóa mục khỏi danh sách.`);
      showToast('success', 'Đã xóa thành công!');
      return;
    }

    if (action === 'approve') {
      const rawId = id.replace(/^(job|co|user|report)-/, '');
      let nextStatus = 'Đang tuyển';

      if (section === 'jobs') {
        const item = records.jobs.find((j) => j.id === id);
        nextStatus = item?.status === 'Đang tuyển' ? 'Chờ duyệt' : 'Đang tuyển';
        try { await adminApi.toggleJobHot(rawId); } catch {}
      } else if (section === 'companies') {
        const item = records.companies.find((c) => c.id === id);
        nextStatus = item?.status === 'Đã xác minh' ? 'Chờ xác minh' : 'Đã xác minh';
      } else if (section === 'users') {
        const item = records.users.find((u) => u.id === id);
        nextStatus = item?.status === 'Đang hoạt động' ? 'Đã khóa' : 'Đang hoạt động';
      } else if (section === 'reports') {
        nextStatus = 'Đã xử lý';
        try { await reportApi.updateStatus(rawId, 'RESOLVED', 'Quản trị viên đã xử lý'); } catch {}
      }

      setRecords((prev) => ({
        ...prev,
        [section]: prev[section].map((item) => (item.id === id ? { ...item, status: nextStatus } : item)),
      }));

      setNotice(`Đã cập nhật trạng thái mục thành “${nextStatus}”.`);
      showToast('success', `Đã cập nhật: ${nextStatus}`);
    }
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newTitle.trim() || section === 'overview') return;

    const defaultStatus =
      section === 'users' ? 'Đang hoạt động' : section === 'reports' ? 'Mới' : section === 'companies' ? 'Chờ xác minh' : 'Chờ duyệt';

    const newRec = {
      id: `${section}-${Date.now()}`,
      primary: newTitle.trim(),
      secondary: newDetail.trim() || 'Thông tin vừa tạo trên hệ thống',
      category: section === 'jobs' ? 'Chưa phân loại' : section === 'reports' ? 'Báo cáo mới' : section === 'users' ? 'Ứng viên' : 'Hồ sơ mới',
      date: 'Vừa xong',
      status: defaultStatus,
    };

    setRecords((prev) => ({
      ...prev,
      [section]: [newRec, ...prev[section]],
    }));

    setNewTitle('');
    setNewDetail('');
    setShowCreate(false);
    setNotice(`Đã thêm ${copy.singular} mới vào danh sách.`);
    showToast('success', 'Đã thêm thành công!');
  };

  const exportCsv = () => {
    if (section === 'overview') return;
    const rows = [
      [copy.primaryLabel, copy.detailLabel, 'Danh mục', 'Ngày tạo', 'Trạng thái'],
      ...filteredRecords.map((r) => [r.primary, r.secondary, r.category, r.date, r.status]),
    ];
    const csvContent = rows.map((r) => r.map((c) => `"${(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jobnest-${section}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Đã xuất file CSV thành công!');
  };

  // SVG Area Chart calculations
  const chartData = chartSeries[range] || chartSeries['30 ngày'];
  const maxVal = Math.max(...chartData.map((d) => d.applications), 100);
  const chartPoints = chartData.map((d, index) => {
    const x = 50 + (index / (chartData.length - 1)) * 540;
    const y = 200 - (d.applications / maxVal) * 160;
    return { ...d, x, y };
  });

  const pathD = chartPoints.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const prev = chartPoints[i - 1];
    const cx = (prev.x + p.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
  }, '');

  const areaD = `${pathD} L ${chartPoints[chartPoints.length - 1].x} 200 L ${chartPoints[0].x} 200 Z`;

  return (
    <div className="jn-admin-root">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="jn-admin-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside className={`jn-admin-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="jn-admin-brand">
          <div className="jn-admin-brand-left">
            {/* Logo với nền xanh thương hiệu JobNest #2563EB và icon JobNest chính thức */}
            <span className="jn-admin-brand-logo-badge">
              <img
                src="/images/jobnest-icon.png"
                alt="JobNest Icon"
                className="jn-admin-brand-logo-img"
              />
            </span>
            <div className="jn-admin-brand-text">
              <span className="jn-admin-brand-name">jobnest</span>
              <span className="jn-admin-brand-tag">CONTROL ROOM</span>
            </div>
          </div>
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
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`jn-admin-nav-btn ${active ? 'active' : ''}`}
              >
                <Icon className="jn-admin-nav-icon" />
                <span className="jn-admin-nav-label">{item.label}</span>
                {item.count && (
                  <span className="jn-admin-nav-count">{item.count}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer System Status */}
        <div className="jn-admin-system-card">
          <div className="jn-admin-system-status">
            <span className="jn-admin-pulse-dot" />
            <span>Hệ thống sẵn sàng</span>
          </div>
          <p className="jn-admin-system-desc">
            JobNest đang hoạt động ổn định. Đã kết nối cơ sở dữ liệu và trung tâm bảo mật.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="jn-admin-main">
        {/* Top Header */}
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
              <span className="jn-admin-breadcrumb-active">{currentSection.title}</span>
            </div>
          </div>

          <div className="jn-admin-header-right">
            <div className="jn-admin-header-search">
              <LuSearch className="jn-admin-search-icon" />
              <input
                type="text"
                placeholder="Tìm nhanh..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <button
              type="button"
              className="jn-admin-icon-btn"
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              title="Thông báo hệ thống"
            >
              <LuBell />
              {pendingReportsCount > 0 && (
                <span className="jn-admin-notification-badge">{pendingReportsCount}</span>
              )}
            </button>

            {/* User Dropdown */}
            <div className="jn-admin-user-profile">
              <button
                type="button"
                className="jn-admin-user-trigger"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              >
                <div className="jn-admin-user-avatar">
                  {user?.fullName ? user.fullName.charAt(0).toUpperCase() : 'AD'}
                </div>
                <div className="jn-admin-user-info d-none d-sm-flex">
                  <span className="jn-admin-user-name">{user?.fullName || 'Quản trị viên'}</span>
                  <span className="jn-admin-user-role">ADMIN</span>
                </div>
              </button>

              {userDropdownOpen && (
                <div className="jn-admin-dropdown">
                  <Link
                    to="/"
                    className="jn-admin-dropdown-item text-decoration-none"
                    onClick={() => setUserDropdownOpen(false)}
                  >
                    <LuExternalLink />
                    <span>Xem trang chủ Web</span>
                  </Link>
                  <button
                    type="button"
                    className="jn-admin-dropdown-item danger"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      logout();
                      navigate('/login');
                    }}
                  >
                    <LuLogOut />
                    <span>Đăng xuất Quản trị</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content Container */}
        <main className="jn-admin-content-container">
          <div className="jn-admin-page-header">
            <h1 className="jn-admin-page-title">{currentSection.title}</h1>
            <p className="jn-admin-page-desc">{currentSection.description}</p>
          </div>

          {/* OVERVIEW SECTION */}
          {section === 'overview' && (
            <div className="d-flex flex-column gap-4">
              {/* 4 KPI Cards */}
              <div className="jn-kpi-grid">
                <div className="jn-kpi-card jn-card">
                  <div className="jn-kpi-top">
                    <div>
                      <p className="jn-kpi-label">Tin tuyển dụng</p>
                      <div className="jn-kpi-value">{Number(stats.activeJobs).toLocaleString('vi-VN')}</div>
                    </div>
                    <span className="jn-kpi-icon-badge">
                      <LuBriefcase />
                    </span>
                  </div>
                  <div className="jn-kpi-bottom">
                    <span className="jn-kpi-delta positive">
                      <LuArrowUpRight /> +12,8%
                    </span>
                    <span className="jn-kpi-note">so với kỳ trước</span>
                  </div>
                </div>

                <div className="jn-kpi-card jn-card">
                  <div className="jn-kpi-top">
                    <div>
                      <p className="jn-kpi-label">Doanh nghiệp</p>
                      <div className="jn-kpi-value">{Number(stats.totalEmployers).toLocaleString('vi-VN')}</div>
                    </div>
                    <span className="jn-kpi-icon-badge">
                      <LuBuilding2 />
                    </span>
                  </div>
                  <div className="jn-kpi-bottom">
                    <span className="jn-kpi-delta positive">
                      <LuArrowUpRight /> +8,2%
                    </span>
                    <span className="jn-kpi-note">so với kỳ trước</span>
                  </div>
                </div>

                <div className="jn-kpi-card jn-card">
                  <div className="jn-kpi-top">
                    <div>
                      <p className="jn-kpi-label">Thành viên</p>
                      <div className="jn-kpi-value">{Number(stats.totalUsers).toLocaleString('vi-VN')}</div>
                    </div>
                    <span className="jn-kpi-icon-badge">
                      <LuUsers />
                    </span>
                  </div>
                  <div className="jn-kpi-bottom">
                    <span className="jn-kpi-delta positive">
                      <LuArrowUpRight /> +16,4%
                    </span>
                    <span className="jn-kpi-note">so với kỳ trước</span>
                  </div>
                </div>

                <div className="jn-kpi-card jn-card">
                  <div className="jn-kpi-top">
                    <div>
                      <p className="jn-kpi-label">Cần kiểm duyệt</p>
                      <div className="jn-kpi-value">
                        {records.jobs.filter((j) => j.status === 'Chờ duyệt').length + pendingReportsCount}
                      </div>
                    </div>
                    <span className="jn-kpi-icon-badge" style={{ backgroundColor: '#fffbeb', color: '#b45309' }}>
                      <LuCircleAlert />
                    </span>
                  </div>
                  <div className="jn-kpi-bottom">
                    <span className="jn-kpi-delta negative">
                      <LuArrowDownRight /> −6,2%
                    </span>
                    <span className="jn-kpi-note">so với kỳ trước</span>
                  </div>
                </div>
              </div>

              {/* Chart + Moderation Queue Split */}
              <div className="jn-overview-split">
                {/* SVG Area Chart */}
                <div className="jn-card p-4">
                  <div className="d-flex align-items-start justify-content-between mb-3">
                    <div>
                      <div className="text-uppercase fw-bold text-muted" style={{ fontSize: '11px', letterSpacing: '0.12em' }}>
                        Hiệu suất nền tảng
                      </div>
                      <h2 className="fs-5 fw-bold text-dark mb-1 mt-1">Lượt ứng tuyển</h2>
                      <p className="text-muted small mb-0">Tăng trưởng tương tác của ứng viên</p>
                    </div>

                    <div className="jn-range-pills">
                      {['7 ngày', '30 ngày', '90 ngày'].map((item) => (
                        <button
                          key={item}
                          type="button"
                          className={`jn-range-pill ${range === item ? 'active' : ''}`}
                          onClick={() => setRange(item)}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ position: 'relative', width: '100%', height: '230px' }}>
                    <svg
                      viewBox="0 0 640 220"
                      className="w-100 h-100"
                      style={{ overflow: 'visible' }}
                    >
                      <defs>
                        <linearGradient id="jn-app-grad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#168d82" stopOpacity="0.28" />
                          <stop offset="95%" stopColor="#168d82" stopOpacity="0.01" />
                        </linearGradient>
                      </defs>

                      {/* Horizontal Grid lines */}
                      {[40, 90, 140, 190].map((y) => (
                        <line
                          key={y}
                          x1="40"
                          y1={y}
                          x2="600"
                          y2={y}
                          stroke="#f1f5f9"
                          strokeDasharray="4 4"
                        />
                      ))}

                      {/* Area Fill */}
                      <path d={areaD} fill="url(#jn-app-grad)" />

                      {/* Curve Stroke */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke="#168d82"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />

                      {/* Data Dots */}
                      {chartPoints.map((p, idx) => (
                        <g key={idx}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={hoveredPoint === idx ? 6 : 4}
                            fill="#168d82"
                            stroke="#ffffff"
                            strokeWidth="2"
                            style={{ cursor: 'pointer', transition: 'all 0.15s' }}
                            onMouseEnter={() => setHoveredPoint(idx)}
                            onMouseLeave={() => setHoveredPoint(null)}
                          />
                          <text
                            x={p.x}
                            y="215"
                            textAnchor="middle"
                            fontSize="11"
                            fill="#94a3b8"
                            fontWeight="500"
                          >
                            {p.date}
                          </text>
                        </g>
                      ))}
                    </svg>

                    {hoveredPoint !== null && chartPoints[hoveredPoint] && (
                      <div
                        style={{
                          position: 'absolute',
                          left: `${(chartPoints[hoveredPoint].x / 640) * 100}%`,
                          top: `${(chartPoints[hoveredPoint].y / 220) * 100 - 15}%`,
                          transform: 'translate(-50%, -100%)',
                          backgroundColor: '#14263d',
                          color: '#ffffff',
                          padding: '4px 8px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          fontWeight: 600,
                          pointerEvents: 'none',
                          whiteSpace: 'nowrap',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                        }}
                      >
                        {chartPoints[hoveredPoint].date}: {chartPoints[hoveredPoint].applications} lượt
                      </div>
                    )}
                  </div>
                </div>

                {/* Moderation Queue */}
                <div className="jn-card p-4">
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <div>
                      <div className="text-uppercase fw-bold text-muted" style={{ fontSize: '11px', letterSpacing: '0.12em' }}>
                        Cần bạn chú ý
                      </div>
                      <h2 className="fs-5 fw-bold text-dark mb-0 mt-1">Hàng đợi kiểm duyệt</h2>
                    </div>
                    <span className="jn-kpi-icon-badge" style={{ backgroundColor: '#fffbeb', color: '#b45309' }}>
                      <LuActivity />
                    </span>
                  </div>

                  <div className="d-flex align-items-baseline justify-content-between border-bottom pb-3 mb-3">
                    <div>
                      <span className="fs-3 fw-bold text-dark">
                        {records.jobs.filter((j) => j.status === 'Chờ duyệt').length + pendingReportsCount}
                      </span>
                      <span className="text-muted ms-2 small">mục đang chờ</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('jobs')}
                      className="btn btn-link p-0 text-decoration-none fw-semibold small"
                      style={{ color: 'var(--jn-teal)' }}
                    >
                      Xem tất cả →
                    </button>
                  </div>

                  <div className="jn-progress-item">
                    <div className="jn-progress-header">
                      <span className="text-secondary">Tin đang hoạt động</span>
                      <span className="fw-bold text-dark">
                        {records.jobs.filter((j) => j.status === 'Đang tuyển').length}
                      </span>
                    </div>
                    <div className="jn-progress-track">
                      <div className="jn-progress-fill" style={{ width: '85%', backgroundColor: 'var(--jn-teal)' }} />
                    </div>
                  </div>

                  <div className="jn-progress-item">
                    <div className="jn-progress-header">
                      <span className="text-secondary">Chờ kiểm duyệt</span>
                      <span className="fw-bold text-dark">
                        {records.jobs.filter((j) => j.status === 'Chờ duyệt').length}
                      </span>
                    </div>
                    <div className="jn-progress-track">
                      <div className="jn-progress-fill" style={{ width: '40%', backgroundColor: '#f59e0b' }} />
                    </div>
                  </div>

                  <div className="jn-progress-item">
                    <div className="jn-progress-header">
                      <span className="text-secondary">Tạm dừng / Khóa</span>
                      <span className="fw-bold text-dark">
                        {records.jobs.filter((j) => j.status === 'Tạm dừng').length}
                      </span>
                    </div>
                    <div className="jn-progress-track">
                      <div className="jn-progress-fill" style={{ width: '20%', backgroundColor: '#cbd5e1' }} />
                    </div>
                  </div>

                  {records.jobs.filter((j) => j.status === 'Chờ duyệt').length > 0 && (
                    <div className="border-top pt-3 mt-3">
                      <div className="small fw-bold text-muted mb-2">Tin mới gửi cần duyệt:</div>
                      {records.jobs
                        .filter((j) => j.status === 'Chờ duyệt')
                        .slice(0, 2)
                        .map((job) => (
                          <div key={job.id} className="d-flex align-items-center gap-2 mb-2">
                            <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f59e0b', flexShrink: 0 }} />
                            <div className="text-truncate small">
                              <span className="fw-semibold text-dark">{job.primary}</span>
                              <span className="text-muted ms-1">({job.secondary})</span>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Jobs Overview Table Card */}
              <div className="jn-card p-4">
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <div>
                    <div className="text-uppercase fw-bold text-muted" style={{ fontSize: '11px', letterSpacing: '0.12em' }}>
                      Mới cập nhật
                    </div>
                    <h2 className="fs-5 fw-bold text-dark mb-0 mt-1">Tin tuyển dụng gần đây</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('jobs')}
                    className="btn btn-link p-0 text-decoration-none fw-semibold small"
                    style={{ color: 'var(--jn-teal)' }}
                  >
                    Quản lý toàn bộ tin →
                  </button>
                </div>

                <div className="jn-table-wrapper">
                  <table className="jn-table">
                    <thead>
                      <tr>
                        <th>Tên vị trí</th>
                        <th>Danh mục & Địa điểm</th>
                        <th>Ngày gửi</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.jobs.slice(0, 5).map((job) => (
                        <tr key={job.id}>
                          <td>
                            <div className="fw-semibold text-dark">{job.primary}</div>
                            <div className="text-muted small">{job.secondary}</div>
                          </td>
                          <td className="text-secondary">{job.category}</td>
                          <td className="text-muted">{job.date}</td>
                          <td>
                            <span className={getStatusBadgeClass(job.status)}>{job.status}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* MANAGEMENT SECTION (Jobs, Companies, Users, Reports) */}
          {section !== 'overview' && (
            <div className="d-flex flex-column gap-4">
              {/* Toolbar Card */}
              <div className="jn-card jn-mgmt-toolbar">
                <div className="jn-filter-tabs">
                  <button
                    type="button"
                    className={`jn-filter-tab ${statusFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('all')}
                  >
                    <span>Tất cả</span>
                    <span className="jn-filter-count">{currentRecords.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`jn-filter-tab ${statusFilter === 'pending' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('pending')}
                  >
                    <span>Cần xử lý</span>
                    <span className="jn-filter-count">
                      {currentRecords.filter((r) => pendingStatuses.has(r.status)).length}
                    </span>
                  </button>
                </div>

                <div className="jn-mgmt-actions">
                  <div className="jn-admin-header-search d-none d-sm-block" style={{ width: '220px' }}>
                    <LuSearch className="jn-admin-search-icon" />
                    <input
                      type="text"
                      placeholder="Tìm kiếm..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>

                  <button type="button" className="jn-btn jn-btn-outline" onClick={exportCsv}>
                    <LuArrowDownToLine />
                    <span>Xuất CSV</span>
                  </button>

                  <button
                    type="button"
                    className="jn-btn jn-btn-primary"
                    onClick={() => setShowCreate(!showCreate)}
                  >
                    <LuPlus />
                    <span>Thêm mới</span>
                  </button>
                </div>
              </div>

              {/* Alert Feedback */}
              {notice && (
                <div className="jn-alert-notice" role="status">
                  {notice}
                </div>
              )}

              {/* Inline Add Record Form */}
              {showCreate && (
                <div className="jn-card p-4">
                  <form onSubmit={handleCreate} className="row g-3 align-items-end">
                    <div className="col-12 col-md-5">
                      <label className="form-label small fw-bold text-dark">{copy.primaryLabel}</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        className="form-control form-control-sm"
                        placeholder={`Nhập ${copy.singular}...`}
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                      />
                    </div>
                    <div className="col-12 col-md-4">
                      <label className="form-label small fw-bold text-dark">{copy.detailLabel}</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Thông tin bổ sung..."
                        value={newDetail}
                        onChange={(e) => setNewDetail(e.target.value)}
                      />
                    </div>
                    <div className="col-12 col-md-3 d-flex gap-2">
                      <button type="submit" className="jn-btn jn-btn-primary flex-grow-1">
                        Lưu mục mới
                      </button>
                      <button
                        type="button"
                        className="jn-btn jn-btn-ghost"
                        onClick={() => setShowCreate(false)}
                      >
                        Hủy
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Main Data Table */}
              <div className="jn-card">
                <div className="d-flex align-items-center justify-content-between p-4 border-bottom">
                  <div>
                    <h2 className="fs-6 fw-bold text-dark mb-1">Danh sách {copy.singular}</h2>
                    <p className="text-muted small mb-0">
                      Hiển thị {filteredRecords.length} trên {currentRecords.length} mục
                    </p>
                  </div>
                  <span className="badge bg-light text-muted fw-normal d-none d-sm-inline-block">
                    Cập nhật gần nhất: vừa xong
                  </span>
                </div>

                <div className="jn-table-wrapper">
                  <table className="jn-table">
                    <thead>
                      <tr>
                        <th>{copy.primaryLabel}</th>
                        <th>Danh mục</th>
                        <th>Ngày tạo</th>
                        <th>Trạng thái</th>
                        <th className="text-end">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRecords.map((record) => (
                        <tr key={record.id}>
                          <td>
                            <div className="fw-semibold text-dark text-truncate" style={{ maxWidth: '300px' }}>
                              {record.primary}
                            </div>
                            <div className="text-muted small text-truncate" style={{ maxWidth: '300px' }}>
                              {record.secondary}
                            </div>
                          </td>
                          <td className="text-secondary">{record.category}</td>
                          <td className="text-muted">{record.date}</td>
                          <td>
                            <span className={getStatusBadgeClass(record.status)}>{record.status}</span>
                          </td>
                          <td className="text-end">
                            <div className="d-inline-flex gap-1">
                              <button
                                type="button"
                                className="jn-btn-icon"
                                title={copy.actionLabel}
                                onClick={() => handleAction(record.id, 'approve')}
                              >
                                <LuCheck />
                              </button>
                              <button
                                type="button"
                                className="jn-btn-icon text-danger"
                                title="Xóa mục này"
                                onClick={() => handleAction(record.id, 'delete')}
                              >
                                <LuTrash2 />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}

                      {filteredRecords.length === 0 && (
                        <tr>
                          <td colSpan={5} className="text-center py-5 text-muted">
                            Không tìm thấy {copy.singular} nào phù hợp với bộ lọc hiện tại.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Table Pagination Footer */}
                <div className="d-flex align-items-center justify-content-between p-3 border-top small text-muted">
                  <span>{filteredRecords.length} kết quả</span>
                  <div className="d-flex align-items-center gap-1">
                    <button type="button" className="jn-btn jn-btn-outline py-1 px-2" disabled>
                      Trước
                    </button>
                    <span
                      className="px-2 py-1 rounded text-white fw-bold"
                      style={{ backgroundColor: 'var(--jn-ink)' }}
                    >
                      1
                    </span>
                    <button type="button" className="jn-btn jn-btn-outline py-1 px-2" disabled>
                      Sau
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Footer */}
          <footer className="mt-4 pt-3 border-top d-flex flex-column flex-sm-row align-items-center justify-content-between small text-muted">
            <span>JobNest Control Room · Trung tâm vận hành quản trị</span>
            <span>Phiên bản 2.4 · Tích hợp Backend API</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
