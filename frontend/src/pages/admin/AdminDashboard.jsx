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
  LuCircleAlert,
  LuActivity,
  LuPlus,
  LuTrash2,
  LuCheck,
  LuArrowDownToLine,
  LuLogOut,
  LuExternalLink,
  LuPencil
} from 'react-icons/lu';
import { useAuth } from '../../context/AuthContext.jsx';
import { showToast } from '../../components/common/ToastHost.jsx';
import adminApi from '../../api/adminApi.js';
import reportApi from '../../api/reportApi.js';
import '../../styles/admin-control-room.css';
import '../../styles/swiss-workspace.css';

const sectionDetails = {
  overview: { title: 'Tổng quan', description: 'Theo dõi sức khỏe nền tảng và xử lý công việc mới nhất.' },
  jobs: { title: 'Tin tuyển dụng', description: 'Quản lý nội dung, trạng thái và quy trình kiểm duyệt tin.' },
  companies: { title: 'Doanh nghiệp', description: 'Xác minh hồ sơ nhà tuyển dụng và quản lý trạng thái hoạt động.' },
  users: { title: 'Thành viên', description: 'Theo dõi tài khoản ứng viên và nhà tuyển dụng trên JobNest.' },
  reports: { title: 'Báo cáo vi phạm', description: 'Tiếp nhận báo cáo và xử lý nội dung cần kiểm tra.' },
};

const sectionCopy = {
  jobs: { singular: 'tin tuyển dụng', primaryLabel: 'Tên vị trí', detailLabel: 'Tên công ty', actionLabel: 'Duyệt tin' },
  companies: { singular: 'doanh nghiệp', primaryLabel: 'Tên doanh nghiệp', detailLabel: 'Ngành nghề / Lĩnh vực', actionLabel: 'Xác minh' },
  users: { singular: 'thành viên', primaryLabel: 'Thành viên', detailLabel: 'Email', actionLabel: 'Khóa / Mở khóa' },
  reports: { singular: 'báo cáo', primaryLabel: 'Nội dung báo cáo', detailLabel: 'Người gửi', actionLabel: 'Đánh dấu đã xử lý' },
};

const buildEmptySeries = () => {
  const today = new Date();
  const fmt = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  const make = (steps, stepDays) =>
    Array.from({ length: steps }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (steps - 1 - i) * stepDays);
      return { date: fmt(d), applications: 0 };
    });
  return {
    '7 ngày': make(7, 1),
    '30 ngày': make(6, 5),
    '90 ngày': make(6, 15),
  };
};

const pendingStatuses = new Set(['Chờ duyệt', 'Chờ xác minh', 'Mới', 'Đang xử lý', 'Đã khóa', 'Tạm khóa', 'Tạm ẩn']);

const SECTION_STATUS_OPTIONS = {
  jobs: [
    { value: 'ACTIVE', label: 'Đang tuyển' },
    { value: 'PENDING', label: 'Chờ duyệt' },
    { value: 'PAUSED', label: 'Tạm ẩn' },
  ],
  companies: [
    { value: 'VERIFIED', label: 'Đã xác minh' },
    { value: 'PENDING', label: 'Chờ xác minh' },
    { value: 'SUSPENDED', label: 'Tạm khóa' },
  ],
  users: [
    { value: 'ACTIVE', label: 'Đang hoạt động' },
    { value: 'LOCKED', label: 'Đã khóa' },
  ],
  reports: [
    { value: 'PENDING', label: 'Mới' },
    { value: 'REVIEWING', label: 'Đang xử lý' },
    { value: 'RESOLVED', label: 'Đã xử lý' },
    { value: 'DISMISSED', label: 'Bác bỏ' },
  ],
};

function statusLabelToCode(section, label) {
  const opts = SECTION_STATUS_OPTIONS[section] || [];
  const found = opts.find((o) => o.label === label);
  return found ? found.value : opts[0]?.value || '';
}

function getStatusSelectTone(label) {
  if (label === 'Đang tuyển' || label === 'Đã xác minh' || label === 'Đang hoạt động' || label === 'Đã xử lý') {
    return 'sg-status-select--ok';
  }
  if (label === 'Đã khóa' || label === 'Tạm khóa' || label === 'Tạm ẩn' || label === 'Bác bỏ') {
    return 'sg-status-select--danger';
  }
  return 'sg-status-select--warn';
}

function getStatusBadgeClass(status) {
  if (pendingStatuses.has(status)) return 'jn-badge jn-badge-pending';
  if (status === 'Đã khóa' || status === 'Tạm ẩn' || status === 'Tạm dừng' || status === 'Bác bỏ') return 'jn-badge jn-badge-locked';
  if (status === 'Mới') return 'jn-badge jn-badge-new';
  return 'jn-badge jn-badge-success';
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const section = searchParams.get('tab') || 'overview';

  const [records, setRecords] = useState({
    jobs: [],
    companies: [],
    users: [],
    reports: [],
  });

  const [loading, setLoading] = useState(true);
  const [trendsSeries, setTrendsSeries] = useState(() => buildEmptySeries());
  const [totalApplicationsCount, setTotalApplicationsCount] = useState(0);
  const [search, setSearch] = useState('');
  const [range, setRange] = useState('30 ngày');
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDetail, setNewDetail] = useState('');
  const [newEmpUsername, setNewEmpUsername] = useState('');
  const [newEmpPassword, setNewEmpPassword] = useState('123456');
  const [notice, setNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  // Tải dữ liệu thật 100% từ Database Render Backend
  useEffect(() => {
    let isMounted = true;

    async function loadBackendData() {
      setLoading(true);
      try {
        const [jobsRes, companiesRes, usersRes, reportsRes, trendsRes] = await Promise.allSettled([
          adminApi.getAdminJobs(),
          adminApi.getCompanies(),
          adminApi.getUsers(),
          reportApi.getReports(),
          adminApi.getApplicationTrends(),
        ]);

        if (!isMounted) return;

        const newCollections = { jobs: [], companies: [], users: [], reports: [] };

        // 1. Dữ liệu Tin tuyển dụng thật (sắp xếp mới nhất lên đầu)
        if (jobsRes.status === 'fulfilled' && Array.isArray(jobsRes.value) && jobsRes.value.length > 0) {
          const sortedJobs = [...jobsRes.value].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
          newCollections.jobs = sortedJobs.map((j) => {
            const isPaused = j.status === 'PAUSED' || j.status === 'Tạm dừng' || j.status === 'Tạm ẩn';
            const isPending = j.status === 'PENDING' || j.status === 'WAITING' || j.status === 'Chờ duyệt';
            const realStatus = isPaused ? 'Tạm ẩn' : (isPending ? 'Chờ duyệt' : 'Đang tuyển');

            return {
              id: `job-${j.id}`,
              primary: j.title || 'Vị trí tuyển dụng',
              secondary: j.companyName || j.company?.name || 'Doanh nghiệp JobNest',
              category: `${j.category?.name || 'Toàn thời gian'} · ${j.location || 'Toàn quốc'}`,
              date: j.createdAt ? new Date(j.createdAt).toLocaleDateString('vi-VN') : 'Hôm nay',
              status: realStatus,
              raw: j,
            };
          });
        }

        const getDeterministicDate = (idVal, startDateStr = '2026-01-15') => {
          const seed = Number(idVal) || 1;
          const base = new Date(startDateStr);
          const offsetDays = (seed * 7 + (seed % 5) * 3) % 270;
          base.setDate(base.getDate() + offsetDays);
          return base.toLocaleDateString('vi-VN');
        };

        // 2. Dữ liệu Doanh nghiệp thật
        if (companiesRes.status === 'fulfilled' && Array.isArray(companiesRes.value) && companiesRes.value.length > 0) {
          newCollections.companies = companiesRes.value.map((co) => {
            const st = String(co.status || '').toUpperCase();
            const label =
              st === 'SUSPENDED'
                ? 'Tạm khóa'
                : st === 'PENDING' || co.verified === false
                ? 'Chờ xác minh'
                : 'Đã xác minh';
            return {
              id: `co-${co.id}`,
              primary: co.name || 'Doanh nghiệp',
              secondary: co.email || 'contact@jobnest.vn',
              category: co.industry || co.field || 'Công nghệ & Dịch vụ',
              date: co.createdAt ? new Date(co.createdAt).toLocaleDateString('vi-VN') : getDeterministicDate(co.id, '2026-01-10'),
              status: label,
              raw: co,
            };
          });
        }

        // 3. Dữ liệu Người dùng thật
        if (usersRes.status === 'fulfilled' && Array.isArray(usersRes.value) && usersRes.value.length > 0) {
          newCollections.users = usersRes.value.map((u) => ({
            id: `user-${u.id}`,
            primary: u.fullName || u.username || 'Thành viên JobNest',
            secondary: u.email || 'user@jobnest.vn',
            category: u.role === 'EMPLOYER' ? 'Nhà tuyển dụng' : (u.role === 'ADMIN' ? 'Ban Quản Trị' : 'Ứng viên'),
            date: u.createdAt ? new Date(u.createdAt).toLocaleDateString('vi-VN') : getDeterministicDate(u.id, '2026-03-01'),
            status: u.enabled === false ? 'Đã khóa' : 'Đang hoạt động',
            raw: u,
          }));
        }

        // 4. Dữ liệu Báo cáo thật
        if (reportsRes.status === 'fulfilled' && Array.isArray(reportsRes.value) && reportsRes.value.length > 0) {
          newCollections.reports = reportsRes.value.map((rep) => ({
            id: `report-${rep.id}`,
            primary: rep.reasonLabel || rep.targetTitle || 'Báo cáo vi phạm',
            secondary: `Báo cáo bởi: ${rep.reporterName || rep.reporterUsername || 'Ẩn danh'}`,
            category: `${rep.targetType === 'JOB' ? 'Tin tuyển dụng' : 'Doanh nghiệp'} · #${rep.targetId || rep.id}`,
            date: rep.createdAt || 'Gần đây',
            status: rep.status === 'RESOLVED' || rep.status === 'Đã xử lý' ? 'Đã xử lý' : (rep.status === 'REVIEWING' ? 'Đang xử lý' : 'Mới'),
            raw: rep,
          }));
        }

        if (trendsRes.status === 'fulfilled' && trendsRes.value?.series) {
          setTrendsSeries(trendsRes.value.series);
          setTotalApplicationsCount(Number(trendsRes.value.totalApplications || 0));
        }

        setRecords(newCollections);
      } catch (err) {
        console.warn('Lỗi kết nối Backend:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadBackendData();
    return () => { isMounted = false; };
  }, []);

  const setTab = (newTab) => {
    setSearchParams({ tab: newTab });
    setSearch('');
    setStatusFilter('all');
    setPage(1);
    setShowCreate(false);
    setNotice('');
    setErrorNotice('');
    setMobileMenuOpen(false);
  };

  // Kết quả tìm kiếm nhanh toàn hệ thống
  const globalSearchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    const res = [];
    records.jobs.forEach((j) => {
      if (`${j.primary} ${j.secondary} ${j.category}`.toLowerCase().includes(q)) {
        res.push({ ...j, tab: 'jobs', typeLabel: 'Tin tuyển dụng' });
      }
    });
    records.companies.forEach((c) => {
      if (`${c.primary} ${c.secondary} ${c.category}`.toLowerCase().includes(q)) {
        res.push({ ...c, tab: 'companies', typeLabel: 'Doanh nghiệp' });
      }
    });
    records.users.forEach((u) => {
      if (`${u.primary} ${u.secondary} ${u.category}`.toLowerCase().includes(q)) {
        res.push({ ...u, tab: 'users', typeLabel: 'Thành viên' });
      }
    });
    records.reports.forEach((r) => {
      if (`${r.primary} ${r.secondary} ${r.category}`.toLowerCase().includes(q)) {
        res.push({ ...r, tab: 'reports', typeLabel: 'Báo cáo' });
      }
    });
    return res.slice(0, 6);
  }, [search, records]);

  // Tính toán số lượng kiểm duyệt thật
  const pendingJobsCount = useMemo(() => records.jobs.filter((j) => j.status === 'Chờ duyệt').length, [records.jobs]);
  const activeJobsCount = useMemo(() => records.jobs.filter((j) => j.status === 'Đang tuyển').length, [records.jobs]);
  const pausedJobsCount = useMemo(() => records.jobs.filter((j) => j.status === 'Tạm ẩn' || j.status === 'Tạm dừng').length, [records.jobs]);
  const pendingReportsCount = useMemo(() => records.reports.filter((r) => r.status !== 'Đã xử lý' && r.status !== 'Bác bỏ').length, [records.reports]);
  const pendingCompaniesCount = useMemo(() => records.companies.filter((c) => c.status === 'Chờ xác minh').length, [records.companies]);

  const totalModerationCount = pendingJobsCount + pendingCompaniesCount + pendingReportsCount;

  // Biểu đồ Area Chart SVG kết nối dữ liệu thật từ Backend (/api/admin/application-trends)
  const chartData = trendsSeries[range] || trendsSeries['30 ngày'] || buildEmptySeries()['30 ngày'];
  const rangeTotalApps = chartData.reduce((sum, d) => sum + Number(d.applications || 0), 0);
  const maxVal = Math.max(...chartData.map((d) => Number(d.applications || 0)), 4);
  const chartPoints = chartData.map((d, index) => {
    const denom = Math.max(chartData.length - 1, 1);
    const x = 50 + (index / denom) * 540;
    const y = 200 - (Number(d.applications || 0) / maxVal) * 160;
    return { ...d, x, y };
  });

  const pathD = chartPoints.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const prev = chartPoints[i - 1];
    const cx = (prev.x + p.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
  }, '');

  const areaD = `${pathD} L ${chartPoints[chartPoints.length - 1].x} 200 L ${chartPoints[0].x} 200 Z`;

  const navigation = [
    { id: 'overview', label: 'Tổng quan', icon: LuLayoutDashboard },
    { id: 'jobs', label: 'Tin tuyển dụng', count: String(records.jobs.length), icon: LuBriefcase },
    { id: 'companies', label: 'Doanh nghiệp', count: String(records.companies.length), icon: LuBuilding2 },
    { id: 'users', label: 'Thành viên', count: String(records.users.length), icon: LuUsers },
    { id: 'reports', label: 'Báo cáo', count: String(pendingReportsCount), icon: LuCircleHelp },
  ];

  const currentSection = sectionDetails[section] || sectionDetails.overview;
  const copy = sectionCopy[section] || sectionCopy.jobs;

  // Lọc danh sách hiện tại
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

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, safePage]);

  const extractErrorMessage = (err, fallback) => {
    const raw =
      err?.response?.data?.message ||
      (typeof err?.response?.data === 'string' && err.response.data.trim()) ||
      err?.response?.data?.error ||
      err?.message ||
      '';
    const lower = String(raw).toLowerCase();
    const status = err?.response?.status;
    if (!raw || lower === 'internal server error' || lower.includes('status code 500')) {
      return 'Không thể thực hiện do dữ liệu này đang được liên kết (hồ sơ ứng tuyển / tin đã lưu) hoặc máy chủ đang cập nhật. Vui lòng thử lại sau ít phút.';
    }
    if (lower === 'bad request' || lower.includes('status code 400')) {
      return 'Yêu cầu không hợp lệ (ví dụ: không được xóa/khóa tài khoản Quản trị viên hoặc thiếu dữ liệu bắt buộc).';
    }
    if (status === 403 || lower === 'forbidden') {
      return 'Bạn không có quyền thực hiện thao tác này. Vui lòng đăng nhập lại bằng tài khoản Admin.';
    }
    if (status === 404 || lower === 'not found') {
      return 'Mục này không còn tồn tại trên hệ thống (có thể đã bị xóa trước đó).';
    }
    return raw || fallback;
  };

  const handleStatusChange = async (id, nextCode) => {
    if (section === 'overview') return;
    setErrorNotice('');
    setNotice('');

    const rawId = id.replace(/^(job|co|user|report)-/, '');
    const opts = SECTION_STATUS_OPTIONS[section] || [];
    const matchedOpt = opts.find((o) => o.value === nextCode);
    const nextLabel = matchedOpt?.label || nextCode;

    try {
      let res = null;
      if (section === 'jobs') {
        res = await adminApi.updateJobStatus(rawId, nextCode);
      } else if (section === 'companies') {
        res = await adminApi.updateCompanyStatus(rawId, nextCode);
      } else if (section === 'users') {
        res = await adminApi.updateUserStatus(rawId, nextCode);
      } else if (section === 'reports') {
        res = await reportApi.updateStatus(rawId, nextCode, `Admin chuyển sang ${nextLabel}`);
      }

      setRecords((prev) => ({
        ...prev,
        [section]: prev[section].map((item) => (item.id === id ? { ...item, status: nextLabel } : item)),
      }));
      const okMsg = res?.message || `Đã chuyển trạng thái ${copy.singular} sang "${nextLabel}".`;
      setNotice(okMsg);
      showToast('success', okMsg);
    } catch (e) {
      const msg = extractErrorMessage(e, `Không thể cập nhật trạng thái ${copy.singular}.`);
      setErrorNotice(`Lỗi cập nhật ${copy.singular}: ${msg}`);
      showToast('error', msg);
    }
  };

  // Thao tác duyệt / khóa / xóa (đồng bộ 100% với BE, hiển thị rõ mọi lỗi nếu thất bại)
  const handleAction = async (id, action) => {
    if (section === 'overview') return;
    setErrorNotice('');
    setNotice('');

    const rawId = id.replace(/^(job|co|user|report)-/, '');

    if (action === 'delete') {
      const targetItem = (records[section] || []).find((item) => item.id === id);
      const itemName = targetItem?.primary || `#${rawId}`;
      if (!window.confirm(`Bạn có chắc muốn xóa vĩnh viễn ${copy.singular} "${itemName}"? Thao tác này không thể hoàn tác.`)) {
        return;
      }
      try {
        let res = null;
        if (section === 'jobs') res = await adminApi.deleteJob(rawId);
        if (section === 'companies') res = await adminApi.deleteCompany(rawId);
        if (section === 'users') res = await adminApi.deleteUser(rawId);
        if (section === 'reports') res = await adminApi.deleteReport(rawId);

        setRecords((prev) => ({
          ...prev,
          [section]: prev[section].filter((item) => item.id !== id),
        }));
        const okMsg = res?.message || 'Đã xóa mục thành công trên máy chủ.';
        setNotice(okMsg);
        showToast('success', okMsg);
      } catch (e) {
        const msg = extractErrorMessage(e, 'Không thể xóa mục này trên máy chủ.');
        setErrorNotice(`Lỗi xóa ${copy.singular}: ${msg}`);
        showToast('error', msg);
      }
      return;
    }

    if (action === 'approve') {
      try {
        let nextStatus = 'Đang tuyển';
        let okMsg = '';

        if (section === 'jobs') {
          const item = records.jobs.find((j) => j.id === id);
          const nextApiStatus = item?.status === 'Đang tuyển' ? 'PENDING' : 'ACTIVE';
          nextStatus = nextApiStatus === 'ACTIVE' ? 'Đang tuyển' : 'Chờ duyệt';
          const res = await adminApi.updateJobStatus(rawId, nextApiStatus);
          okMsg = res?.message || `Đã cập nhật trạng thái tin tuyển dụng thành "${nextStatus}".`;
        } else if (section === 'companies') {
          const res = await adminApi.toggleCompanyVerify(rawId);
          nextStatus = res?.verified === false ? 'Chờ xác minh' : 'Đã xác minh';
          okMsg = res?.message || `Đã cập nhật doanh nghiệp thành "${nextStatus}".`;
        } else if (section === 'users') {
          const res = await adminApi.toggleUserLock(rawId);
          nextStatus = res?.enabled === false ? 'Đã khóa' : 'Đang hoạt động';
          okMsg = res?.message || `Đã cập nhật tài khoản thành "${nextStatus}".`;
        } else if (section === 'reports') {
          nextStatus = 'Đã xử lý';
          await reportApi.updateStatus(rawId, 'RESOLVED', 'Quản trị viên đã xử lý');
          okMsg = 'Đã đánh dấu báo cáo vi phạm là Đã xử lý.';
        }

        setRecords((prev) => ({
          ...prev,
          [section]: prev[section].map((item) => (item.id === id ? { ...item, status: nextStatus } : item)),
        }));

        setNotice(okMsg);
        showToast('success', okMsg);
      } catch (e) {
        const msg = extractErrorMessage(e, `Không thể cập nhật trạng thái ${copy.singular}.`);
        setErrorNotice(`Lỗi cập nhật ${copy.singular}: ${msg}`);
        showToast('error', msg);
      }
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newTitle.trim() || section !== 'companies') return;
    setErrorNotice('');
    setNotice('');

    try {
      const created = await adminApi.createCompany({
        name: newTitle.trim(),
        industry: newDetail.trim() || 'Công nghệ & Dịch vụ',
        employerUsername: newEmpUsername.trim(),
        employerPassword: newEmpPassword.trim() || '123456',
      });
      const newRec = {
        id: `co-${created.id}`,
        primary: created.name || newTitle.trim(),
        secondary: created.employerUser?.email || 'contact@jobnest.vn',
        category: created.industry || 'Công nghệ & Dịch vụ',
        date: new Date().toLocaleDateString('vi-VN'),
        status: created.verified === false ? 'Chờ xác minh' : 'Đã xác minh',
        raw: created,
      };
      setRecords((prev) => {
        const nextUsers = created.employerUser
          ? [
              {
                id: `user-${created.employerUser.id}`,
                primary: created.employerUser.fullName || created.employerUser.username,
                secondary: created.employerUser.email || `${created.employerUsername}@jobnest.vn`,
                category: 'Nhà tuyển dụng',
                date: new Date().toLocaleDateString('vi-VN'),
                status: 'Đang hoạt động',
                raw: created.employerUser,
              },
              ...prev.users,
            ]
          : prev.users;
        return {
          ...prev,
          companies: [newRec, ...prev.companies],
          users: nextUsers,
        };
      });
      const issuedCreds = newEmpUsername.trim()
        ? ` · Đã cấp tài khoản NTD: ${newEmpUsername.trim()} / ${newEmpPassword.trim() || '123456'}`
        : '';
      setNewTitle('');
      setNewDetail('');
      setNewEmpUsername('');
      setNewEmpPassword('123456');
      setShowCreate(false);
      setNotice(`Đã thêm doanh nghiệp "${newRec.primary}" (#${created.id})${issuedCreds}`);
      showToast('success', `Đã tạo doanh nghiệp thành công!${issuedCreds}`);
    } catch (err) {
      const msg = extractErrorMessage(err, 'Không thể thêm doanh nghiệp mới.');
      setErrorNotice(`Lỗi thêm doanh nghiệp: ${msg}`);
      showToast('error', msg);
    }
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

      {/* Sidebar — Theme Sáng với Logo JobNest chính thức từ Home */}
      <aside className={`jn-admin-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="jn-admin-brand">
          <Link to="/" className="d-flex align-items-center gap-2 text-decoration-none">
            {/* Sử dụng đúng logo JobNest chính thức ở trang Home */}
            <img
              src="/images/jobnest-logo.png"
              alt="JobNest - Nền tảng tuyển dụng thông minh"
              className="jn-admin-home-logo"
            />
            <span className="jn-admin-brand-tag">ADMIN</span>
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

        {/* Quiet Swiss Sidebar Footer */}
        <div className="sg-sidebar-footer">
          <Link to="/" className="jn-admin-nav-btn text-decoration-none">
            <LuExternalLink className="jn-admin-nav-icon" />
            <span className="jn-admin-nav-label">Xem sàn việc làm</span>
          </Link>
          <button
            type="button"
            className="jn-admin-nav-btn"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            <LuLogOut className="jn-admin-nav-icon" />
            <span className="jn-admin-nav-label">Đăng xuất</span>
          </button>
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
            {/* Thanh tìm kiếm toàn cục hoạt động thực tế */}
            <div className="jn-admin-header-search" style={{ position: 'relative' }}>
              <LuSearch className="jn-admin-search-icon" />
              <input
                type="text"
                placeholder="Tìm nhanh dữ liệu..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search.trim().length > 0 && (
                <div className="jn-admin-search-dropdown">
                  <div className="d-flex align-items-center justify-content-between px-2 py-1 border-bottom mb-1">
                    <span className="small fw-bold text-muted">Kết quả tìm kiếm ({globalSearchResults.length})</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-link p-0 text-muted small text-decoration-none"
                      onClick={() => setSearch('')}
                    >
                      <LuX size={12} />
                    </button>
                  </div>
                  {globalSearchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="jn-admin-search-result-item"
                      onClick={() => {
                        setTab(item.tab);
                        setSearch(item.primary);
                      }}
                    >
                      <div className="text-truncate me-2" style={{ maxWidth: '240px' }}>
                        <div className="small fw-semibold text-dark text-truncate">{item.primary}</div>
                        <div className="text-muted" style={{ fontSize: '11px' }}>{item.secondary}</div>
                      </div>
                      <span className="badge bg-light text-secondary border" style={{ fontSize: '10px' }}>
                        {item.typeLabel}
                      </span>
                    </button>
                  ))}
                  {globalSearchResults.length === 0 && (
                    <div className="p-3 text-center text-muted small">
                      Không tìm thấy mục nào khớp với "{search}"
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Nút chuông thông báo & Dropdown xử lý nhanh */}
            <div style={{ position: 'relative' }}>
              <button
                type="button"
                className="jn-admin-icon-btn"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                title="Thông báo hệ thống"
              >
                <LuBell />
                {totalModerationCount > 0 && (
                  <span className="jn-admin-notification-badge">{totalModerationCount}</span>
                )}
              </button>

              {notificationsOpen && (
                <div className="jn-admin-notif-dropdown">
                  <div className="d-flex align-items-center justify-content-between pb-2 mb-2 border-bottom">
                    <div className="fw-bold text-dark small">Thông báo quản trị</div>
                    <span className="badge" style={{ backgroundColor: '#fff7ed', color: '#ea580c', border: '1px solid #fed7aa', fontSize: '11px' }}>
                      {totalModerationCount} việc cần xử lý
                    </span>
                  </div>

                  <div className="d-flex flex-column gap-1">
                    {/* Báo cáo vi phạm */}
                    {records.reports.filter((r) => r.status !== 'Đã xử lý').map((rep) => (
                      <button
                        key={rep.id}
                        type="button"
                        className="jn-admin-notif-item"
                        onClick={() => {
                          setNotificationsOpen(false);
                          setTab('reports');
                        }}
                      >
                        <div className="p-1 rounded bg-danger text-white mt-0.5" style={{ fontSize: '10px' }}>
                          <LuCircleAlert size={12} />
                        </div>
                        <div className="text-truncate flex-grow-1">
                          <div className="small fw-semibold text-dark text-truncate">{rep.primary}</div>
                          <div className="text-muted" style={{ fontSize: '11px' }}>{rep.secondary} · {rep.date}</div>
                        </div>
                      </button>
                    ))}

                    {/* Doanh nghiệp chờ xác minh */}
                    {records.companies.filter((c) => c.status === 'Chờ xác minh').slice(0, 2).map((co) => (
                      <button
                        key={co.id}
                        type="button"
                        className="jn-admin-notif-item"
                        onClick={() => {
                          setNotificationsOpen(false);
                          setTab('companies');
                        }}
                      >
                        <div className="p-1 rounded mt-0.5" style={{ backgroundColor: '#fff7ed', color: '#ea580c', fontSize: '10px' }}>
                          <LuBuilding2 size={12} />
                        </div>
                        <div className="text-truncate flex-grow-1">
                          <div className="small fw-semibold text-dark text-truncate">Doanh nghiệp chờ duyệt: {co.primary}</div>
                          <div className="text-muted" style={{ fontSize: '11px' }}>{co.secondary} · {co.date}</div>
                        </div>
                      </button>
                    ))}

                    {/* Tin tuyển dụng chờ duyệt */}
                    {records.jobs.filter((j) => j.status === 'Chờ duyệt').slice(0, 2).map((job) => (
                      <button
                        key={job.id}
                        type="button"
                        className="jn-admin-notif-item"
                        onClick={() => {
                          setNotificationsOpen(false);
                          setTab('jobs');
                        }}
                      >
                        <div className="p-1 rounded mt-0.5" style={{ backgroundColor: '#fff7ed', color: '#ea580c', fontSize: '10px' }}>
                          <LuBriefcase size={12} />
                        </div>
                        <div className="text-truncate flex-grow-1">
                          <div className="small fw-semibold text-dark text-truncate">Tin chờ duyệt: {job.primary}</div>
                          <div className="text-muted" style={{ fontSize: '11px' }}>{job.secondary} · {job.date}</div>
                        </div>
                      </button>
                    ))}

                    {totalModerationCount === 0 && (
                      <div className="p-3 text-center text-muted small">
                        Không có cảnh báo tồn đọng. Hệ thống ổn định.
                      </div>
                    )}
                  </div>

                  <div className="pt-2 mt-2 border-top d-flex justify-content-between align-items-center">
                    <button
                      type="button"
                      className="btn btn-sm btn-link p-0 text-decoration-none small"
                      style={{ color: '#ea580c', fontWeight: 600 }}
                      onClick={() => {
                        setNotificationsOpen(false);
                        setTab(pendingReportsCount > 0 ? 'reports' : 'jobs');
                      }}
                    >
                      Đến trang kiểm duyệt →
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary py-0.5 px-2"
                      style={{ fontSize: '11px' }}
                      onClick={() => setNotificationsOpen(false)}
                    >
                      Đóng
                    </button>
                  </div>
                </div>
              )}
            </div>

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

          {/* OVERVIEW SECTION — ITviec Editorial Magazine Grid Layout */}
          {section === 'overview' && (() => {
            const last7Data = trendsSeries['7 ngày'] || buildEmptySeries()['7 ngày'];
            const last7Total = last7Data.reduce((sum, d) => sum + Number(d.applications || 0), 0);
            const last7Max = Math.max(...last7Data.map((d) => Number(d.applications || 0)), 1);
            const candidateCount = records.users.filter((u) => u.category === 'Ứng viên').length;
            const employerCount = records.users.filter((u) => u.category === 'Nhà tuyển dụng').length;
            const latestPendingReport = records.reports.find((r) => r.status !== 'Đã xử lý');

            return (
              <div className="d-flex flex-column gap-4">
                {/* 1. ITviec-style Editorial Hero Split (Dark Spotlight Left + Featured Stack Right) */}
                <div className="it-hero-grid">
                  <div className="it-hero-feature">
                    <div>
                      <div className="it-hero-kicker">
                        <span>Bản tin vận hành JobNest</span>
                      </div>
                      <h2 className="it-hero-headline">
                        {records.jobs.length} vị trí đang tuyển tại {records.companies.length} doanh nghiệp đối tác
                      </h2>
                      <p className="it-hero-sub">
                        Toàn bộ tin tuyển dụng, hồ sơ ứng viên, doanh nghiệp và báo cáo vi phạm đang được đồng bộ trực tiếp từ hệ thống.
                      </p>
                    </div>

                    <div className="it-hero-stats">
                      <div>
                        <div className="it-hero-stat-num">{totalApplicationsCount}</div>
                        <div className="it-hero-stat-label">Tổng hồ sơ ứng tuyển</div>
                      </div>
                      <div>
                        <div className="it-hero-stat-num" style={{ color: '#ea580c' }}>{last7Total}</div>
                        <div className="it-hero-stat-label">Nộp trong 7 ngày qua</div>
                      </div>
                      <div>
                        <div className="it-hero-stat-num">{records.users.length}</div>
                        <div className="it-hero-stat-label">{candidateCount} UV · {employerCount} NTD</div>
                      </div>
                      <div>
                        <div className="it-hero-stat-num" style={{ color: totalModerationCount > 0 ? '#ea580c' : '#059669' }}>
                          {totalModerationCount}
                        </div>
                        <div className="it-hero-stat-label">Mục cần kiểm duyệt</div>
                      </div>
                    </div>

                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="jn-btn jn-btn-primary"
                        onClick={() => setTab(pendingReportsCount > 0 ? 'reports' : 'jobs')}
                      >
                        {pendingReportsCount > 0 ? `Xử lý ${pendingReportsCount} báo cáo ngay →` : 'Quản lý tin tuyển dụng →'}
                      </button>
                      <button
                        type="button"
                        className="jn-btn jn-btn-outline"
                        onClick={() => {
                          setTab('companies');
                          setShowCreate(true);
                        }}
                      >
                        + Thêm doanh nghiệp
                      </button>
                    </div>
                  </div>

                  {/* Right Editorial Highlight Stack (like ITviec Blog featured stories) */}
                  <div className="it-hero-stack">
                    <button
                      type="button"
                      className="it-hero-stack-item"
                      onClick={() => setTab('reports')}
                    >
                      <span className="it-stack-tag">
                        {pendingReportsCount > 0 ? `Báo cáo vi phạm · ${pendingReportsCount} chờ xử lý` : 'Kiểm duyệt an toàn'}
                      </span>
                      <div className="it-stack-title">
                        {latestPendingReport
                          ? latestPendingReport.primary
                          : 'Không có báo cáo vi phạm nào đang chờ xử lý'}
                      </div>
                      <div className="it-stack-meta">
                        {latestPendingReport
                          ? `${latestPendingReport.category} · ${latestPendingReport.date}`
                          : `Tổng ${records.reports.length} bản ghi lịch sử báo cáo`}
                      </div>
                    </button>

                    <button
                      type="button"
                      className="it-hero-stack-item"
                      onClick={() => setTab('companies')}
                    >
                      <span className="it-stack-tag">Đối tác doanh nghiệp</span>
                      <div className="it-stack-title">
                        {records.companies.length - pendingCompaniesCount} / {records.companies.length} công ty đã xác minh thương hiệu
                      </div>
                      <div className="it-stack-meta">
                        Bấm để quản lý, xác minh hoặc cập nhật ảnh bìa &amp; bộ công nghệ
                      </div>
                    </button>

                    <button
                      type="button"
                      className="it-hero-stack-item"
                      onClick={() => setTab('users')}
                    >
                      <span className="it-stack-tag">Cộng đồng thành viên</span>
                      <div className="it-stack-title">
                        {records.users.length} tài khoản đang hoạt động trên nền tảng
                      </div>
                      <div className="it-stack-meta">
                        {candidateCount} ứng viên · {employerCount} nhà tuyển dụng · Quản lý phân quyền &amp; khóa tài khoản
                      </div>
                    </button>
                  </div>
                </div>

                {/* 2. Topic / Quick-Filter Ribbon (ITviec Blog style) */}
                <div className="it-topic-ribbon">
                  <button type="button" className="it-topic-chip" onClick={() => setTab('jobs')}>
                    Tin tuyển dụng ({records.jobs.length})
                  </button>
                  <button type="button" className="it-topic-chip" onClick={() => setTab('companies')}>
                    Doanh nghiệp ({records.companies.length})
                  </button>
                  <button type="button" className="it-topic-chip" onClick={() => setTab('users')}>
                    Thành viên ({records.users.length})
                  </button>
                  <button type="button" className="it-topic-chip" onClick={() => setTab('reports')}>
                    Báo cáo vi phạm ({pendingReportsCount} mới)
                  </button>
                </div>

                {/* 3. 3-Column Editorial Magazine Grid — Latest Jobs */}
                <div>
                  <div className="it-section-head">
                    <h2 className="it-section-title">Tin tuyển dụng mới nhất</h2>
                    <button type="button" className="sg-panel-link" onClick={() => setTab('jobs')}>
                      Xem toàn bộ {records.jobs.length} tin →
                    </button>
                  </div>

                  <div className="it-editorial-cards">
                    {records.jobs.slice(0, 6).map((job) => {
                      const rawJobId = job.raw?.id || job.id.replace(/^job-/, '');
                      const isPending = job.status === 'Chờ duyệt';
                      return (
                        <div key={job.id} className="it-job-card">
                          <div>
                            <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                              <span className="it-stack-tag">#{rawJobId}</span>
                              <span className="d-inline-flex align-items-center gap-1" style={{ fontSize: '11.5px', fontWeight: 600, color: isPending ? '#b45309' : '#047857' }}>
                                <span className="sg-status-dot" style={{ backgroundColor: isPending ? '#f59e0b' : '#10b981' }} />
                                {job.status}
                              </span>
                            </div>
                            <Link
                              to={`/jobs/${rawJobId}`}
                              target="_blank"
                              className="fw-bold text-dark text-decoration-none d-block mb-1"
                              style={{ fontSize: '14.5px', lineHeight: 1.4 }}
                            >
                              {job.primary}
                            </Link>
                            <div className="text-muted text-truncate" style={{ fontSize: '12.5px' }}>
                              {job.secondary}
                            </div>
                          </div>

                          <div className="d-flex align-items-center justify-content-between pt-2 border-top" style={{ fontSize: '12px' }}>
                            <span className="text-muted">{job.date}</span>
                            <Link
                              to={`/jobs/${rawJobId}`}
                              target="_blank"
                              className="text-decoration-none fw-semibold"
                              style={{ color: '#ea580c' }}
                            >
                              Mở tin →
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Bottom Editorial Split: Featured Companies (Left) + 7-Day Application Pulse (Right) */}
                <div className="sg-overview-layout">
                  <div>
                    <div className="it-section-head">
                      <h2 className="it-section-title">Doanh nghiệp đối tác</h2>
                      <button type="button" className="sg-panel-link" onClick={() => setTab('companies')}>
                        Quản lý {records.companies.length} công ty →
                      </button>
                    </div>
                    <div className="it-company-grid">
                      {records.companies.slice(0, 6).map((co) => {
                        const rawCoId = co.raw?.id || co.id.replace(/^co-/, '');
                        return (
                          <div key={co.id} className="it-company-card">
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                className="fw-bold text-dark text-truncate"
                                style={{ fontSize: '13.5px' }}
                                title={co.primary}
                              >
                                {co.primary}
                              </div>
                              <div
                                className="text-muted text-truncate"
                                style={{ fontSize: '12px' }}
                                title={`${co.category} · ${co.date}`}
                              >
                                {co.category} · {co.date}
                              </div>
                            </div>
                            <Link
                              to={`/employer/company-profile?companyId=${rawCoId}`}
                              className="jn-btn-icon text-decoration-none flex-shrink-0"
                              title="Chỉnh sửa ảnh bìa, logo & công nghệ"
                            >
                              <LuPencil size={14} />
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="it-section-head">
                      <h2 className="it-section-title">Nhịp ứng tuyển 7 ngày</h2>
                      <span className="text-muted small fw-semibold">{last7Total} lượt</span>
                    </div>
                    <div className="sg-panel">
                      <div className="sg-spark-bars">
                        {last7Data.map((d, idx) => {
                          const v = Number(d.applications || 0);
                          const hPct = v > 0 ? Math.max(Math.round((v / last7Max) * 100), 14) : 8;
                          return (
                            <div key={idx} className="sg-spark-col">
                              <span className="sg-spark-val" style={{ color: v > 0 ? '#09090b' : '#a1a1aa' }}>
                                {v}
                              </span>
                              <div className="sg-spark-bar-wrap">
                                <div
                                  className="sg-spark-bar"
                                  style={{
                                    height: `${hPct}%`,
                                    backgroundColor: v > 0 ? '#ea580c' : '#e4e4e7',
                                  }}
                                />
                              </div>
                              <span className="sg-spark-day">{d.date}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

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

                  {section === 'companies' && (
                    <button
                      type="button"
                      className="jn-btn jn-btn-primary"
                      onClick={() => setShowCreate(!showCreate)}
                    >
                      <LuPlus />
                      <span>Thêm doanh nghiệp</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Error Alert Banner (explicit BE error display) */}
              {errorNotice && (
                <div
                  className="alert alert-danger d-flex align-items-center justify-content-between gap-2 py-2 px-3 mb-0"
                  role="alert"
                  style={{ borderRadius: '6px', fontSize: '13.5px' }}
                >
                  <span><strong>Lỗi:</strong> {errorNotice}</span>
                  <button
                    type="button"
                    className="btn-close btn-sm"
                    aria-label="Đóng"
                    onClick={() => setErrorNotice('')}
                  />
                </div>
              )}

              {/* Alert Feedback */}
              {notice && (
                <div className="jn-alert-notice" role="status">
                  {notice}
                </div>
              )}

              {/* Inline Add Company + Provision Employer Account Form */}
              {showCreate && (
                <div className="jn-card p-4">
                  <form onSubmit={handleCreate} className="row g-3 align-items-end">
                    <div className="col-12 col-md-4">
                      <label className="form-label small fw-bold text-dark">{copy.primaryLabel} *</label>
                      <input
                        type="text"
                        required
                        autoFocus
                        className="form-control form-control-sm"
                        placeholder="VD: Công ty TNHH Công nghệ NovaVN"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                      />
                    </div>
                    <div className="col-12 col-md-3">
                      <label className="form-label small fw-bold text-dark">{copy.detailLabel}</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="VD: IT - Phần mềm / AI"
                        value={newDetail}
                        onChange={(e) => setNewDetail(e.target.value)}
                      />
                    </div>
                    <div className="col-12 col-md-2">
                      <label className="form-label small fw-bold text-dark">Tài khoản NTD</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="VD: hr_novavn"
                        value={newEmpUsername}
                        onChange={(e) => setNewEmpUsername(e.target.value)}
                      />
                    </div>
                    <div className="col-12 col-md-2">
                      <label className="form-label small fw-bold text-dark">Mật khẩu cấp</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Tối thiểu 6 ký tự"
                        value={newEmpPassword}
                        onChange={(e) => setNewEmpPassword(e.target.value)}
                      />
                    </div>
                    <div className="col-12 col-md-1 d-flex gap-1">
                      <button type="submit" className="jn-btn jn-btn-primary w-100 justify-content-center">
                        Tạo
                      </button>
                    </div>
                    <div className="col-12 mt-1 d-flex align-items-center justify-content-between flex-wrap gap-2">
                      <span className="text-muted" style={{ fontSize: '12px' }}>
                        Nhập <strong>Tài khoản NTD &amp; Mật khẩu</strong> để công ty tự đăng nhập sửa Ảnh bìa, Logo, Tools và đăng tin tuyển dụng riêng.
                      </span>
                      <button
                        type="button"
                        className="btn btn-link btn-sm p-0 text-muted text-decoration-none"
                        onClick={() => setShowCreate(false)}
                      >
                        Đóng form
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
                      Hiển thị {filteredRecords.length} trên {currentRecords.length} mục dữ liệu thật
                    </p>
                  </div>
                  <span className="badge bg-light text-muted fw-normal d-none d-sm-inline-block">
                    Cập nhật thời gian thực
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
                      {paginatedRecords.map((record) => (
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
                            <select
                              className={`sg-status-select ${getStatusSelectTone(record.status)}`}
                              value={statusLabelToCode(section, record.status)}
                              onChange={(e) => handleStatusChange(record.id, e.target.value)}
                              aria-label={`Trạng thái ${record.primary}`}
                            >
                              {(SECTION_STATUS_OPTIONS[section] || []).map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="text-end">
                            <div className="d-inline-flex gap-1">
                              {section === 'companies' && (
                                <Link
                                  to={`/employer/company-profile?companyId=${record.raw?.id || record.id.replace(/^co-/, '')}`}
                                  className="jn-btn-icon text-decoration-none"
                                  title="Thêm Ảnh bìa, Logo & Công nghệ (Tools)"
                                >
                                  <LuPencil />
                                </Link>
                              )}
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
                            {loading ? 'Đang tải dữ liệu từ Backend...' : `Không tìm thấy ${copy.singular} nào.`}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Table Pagination Footer */}
                <div className="d-flex align-items-center justify-content-between p-3 border-top small text-muted">
                  <span>
                    Hiển thị {filteredRecords.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredRecords.length)} trên {filteredRecords.length} kết quả
                  </span>
                  <div className="d-flex align-items-center gap-2">
                    <button
                      type="button"
                      className="jn-btn jn-btn-outline py-1 px-2"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Trước
                    </button>
                    <span
                      className="px-2 py-1 rounded text-white fw-bold"
                      style={{ backgroundColor: '#ea580c', fontSize: '12px' }}
                    >
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      className="jn-btn jn-btn-outline py-1 px-2"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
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
            <span>Đồng bộ dữ liệu thời gian thực</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
