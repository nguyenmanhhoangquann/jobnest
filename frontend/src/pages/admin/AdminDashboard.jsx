import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  LuChartNoAxesColumn,
  LuBriefcase,
  LuBuilding2,
  LuUsers,
  LuSearch,
  LuBell,
  LuMenu,
  LuX,
  LuPlus,
  LuTrash2,
  LuCheck,
  LuArrowDownToLine,
  LuLogOut,
  LuPencil,
  LuChevronRight,
  LuChevronDown,
  LuGlobe,
  LuUser,
  LuShieldCheck,
  LuExternalLink,
  LuSparkles,
} from 'react-icons/lu';
import { useAuth } from '../../context/AuthContext.jsx';
import { showToast } from '../../components/common/ToastHost.jsx';
import adminApi from '../../api/adminApi.js';
import reportApi from '../../api/reportApi.js';
import aiApi from '../../api/aiApi.js';
import TrashPage from '../TrashPage.jsx';
import { resolveCompanyLogo } from '../../utils/companyLogo.js';
import { formatDateTimeVN, formatLiveClockVN, toLocalDateInput } from '../../utils/textUtils.js';
import '../../styles/admin-control-room.css';
import '../../styles/swiss-workspace.css';
import '../../styles/indeed-workspace.css';

const sectionDetails = {
  overview: { title: 'Tổng quan', description: 'Theo dõi sức khỏe nền tảng và xử lý công việc mới nhất.' },
  moderation: {
    title: 'Kiểm duyệt',
    description: 'Tập trung duyệt tin tuyển dụng mới, xác minh doanh nghiệp và xử lý báo cáo vi phạm.',
  },
  jobs: { title: 'Tin tuyển dụng', description: 'Quản lý nội dung, trạng thái và quy trình kiểm duyệt tin.' },
  companies: { title: 'Doanh nghiệp', description: 'Xác minh hồ sơ nhà tuyển dụng và quản lý trạng thái hoạt động.' },
  users: { title: 'Thành viên', description: 'Theo dõi tài khoản ứng viên và nhà tuyển dụng trên JobNest.' },
  trash: { title: 'Thùng rác', description: 'Quản lý dữ liệu đã xóa mềm, khôi phục và nhật ký kiểm toán.' },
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
  const formatRange = (start, end) =>
    start.getMonth() === end.getMonth()
      ? `${String(start.getDate()).padStart(2, '0')}–${String(end.getDate()).padStart(2, '0')}/${String(end.getMonth() + 1).padStart(2, '0')}`
      : `${fmt(start)}–${fmt(end)}`;
  const make = (steps, stepDays) =>
    Array.from({ length: steps }, (_, i) => {
      const end = new Date(today);
      end.setDate(end.getDate() - (steps - 1 - i) * stepDays);
      if (stepDays <= 1) {
        return { date: fmt(end), rangeLabel: `Ngày ${fmt(end)}`, applications: 0 };
      }
      const start = new Date(end);
      start.setDate(start.getDate() - (stepDays - 1));
      return {
        date: formatRange(start, end),
        rangeLabel: `Từ ${fmt(start)} đến ${fmt(end)}`,
        applications: 0,
      };
    });
  return {
    '7 ngày': make(7, 1),
    '30 ngày': make(6, 5),
    '90 ngày': make(6, 15),
  };
};

const pendingStatuses = new Set(['Chờ duyệt', 'Chờ xác minh', 'Mới', 'Đang xử lý', 'Đã khóa', 'Tạm khóa', 'Tạm ẩn', 'Từ chối']);

const SECTION_STATUS_OPTIONS = {
  jobs: [
    { value: 'ACTIVE', label: 'Đang tuyển' },
    { value: 'PENDING', label: 'Chờ duyệt' },
    { value: 'PAUSED', label: 'Tạm ẩn' },
    { value: 'REJECTED', label: 'Từ chối' },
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
  if (label === 'Đã khóa' || label === 'Tạm khóa' || label === 'Tạm ẩn' || label === 'Bác bỏ' || label === 'Từ chối') {
    return 'sg-status-select--danger';
  }
  return 'sg-status-select--warn';
}

function getStatusBadgeClass(status) {
  if (status === 'Đã khóa' || status === 'Tạm khóa' || status === 'Tạm ẩn' || status === 'Tạm dừng' || status === 'Bác bỏ' || status === 'Từ chối') {
    return 'jn-badge jn-badge-locked';
  }
  if (status === 'Mới') return 'jn-badge jn-badge-new';
  if (pendingStatuses.has(status)) return 'jn-badge jn-badge-pending';
  return 'jn-badge jn-badge-success';
}

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') || 'overview';
  const section = rawTab === 'reports' ? 'moderation' : rawTab;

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
  const [range, setRange] = useState('7 ngày');
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [railExpanded, setRailExpanded] = useState(() => {
    try {
      return localStorage.getItem('jn_ind_rail_expanded') === 'true';
    } catch {
      return false;
    }
  });
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [topSearchOpen, setTopSearchOpen] = useState(false);
  const accountMenuRef = useRef(null);
  const notifMenuRef = useRef(null);
  const topSearchRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setUserDropdownOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
      if (topSearchRef.current && !topSearchRef.current.contains(e.target)) {
        setTopSearchOpen(false);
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
  const [statusFilter, setStatusFilter] = useState('all');
  const [moderationFilter, setModerationFilter] = useState(() => (rawTab === 'reports' ? 'reports' : 'all'));
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (rawTab === 'reports') {
      setModerationFilter('reports');
    }
  }, [rawTab]);
  const PAGE_SIZE = 15;
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDetail, setNewDetail] = useState('');
  const [newSkills, setNewSkills] = useState('');
  const [newEmpUsername, setNewEmpUsername] = useState('');
  const [newEmpPassword, setNewEmpPassword] = useState('123456');
  const [notice, setNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');
  const [rejectModal, setRejectModal] = useState({ show: false, id: '', rawId: '', title: '', reason: '' });
  const [reportModal, setReportModal] = useState({ show: false, item: null, adminNote: '', submitting: false });
  const [aiApproveWarnModal, setAiApproveWarnModal] = useState({ show: false, item: null, mode: 'moderation', submitting: false });
  const [scanningJobId, setScanningJobId] = useState(null);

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
            const isRejected = j.status === 'REJECTED' || j.status === 'Từ chối';
            const isPaused = j.status === 'PAUSED' || j.status === 'Tạm dừng' || j.status === 'Tạm ẩn';
            const isPending = j.status === 'PENDING' || j.status === 'WAITING' || j.status === 'Chờ duyệt';
            const realStatus = isRejected ? 'Từ chối' : (isPaused ? 'Tạm ẩn' : (isPending ? 'Chờ duyệt' : 'Đang tuyển'));

            return {
              id: `job-${j.id}`,
              primary: j.title || 'Vị trí tuyển dụng',
              secondary: j.companyName || j.company?.name || 'Doanh nghiệp JobNest',
              category: `${j.category?.name || 'Toàn thời gian'} · ${j.location || 'Toàn quốc'}`,
              date: j.createdAt ? formatDateTimeVN(j.createdAt, 'Hôm nay') : 'Hôm nay',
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
              date: co.createdAt ? formatDateTimeVN(co.createdAt) : getDeterministicDate(co.id, '2026-01-10'),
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
            date: u.createdAt ? formatDateTimeVN(u.createdAt) : getDeterministicDate(u.id, '2026-03-01'),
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
            status:
              rep.status === 'RESOLVED' || rep.status === 'Đã xử lý'
                ? 'Đã xử lý'
                : rep.status === 'DISMISSED' || rep.status === 'Bác bỏ'
                ? 'Bác bỏ'
                : rep.status === 'REVIEWING' || rep.status === 'Đang xử lý'
                ? 'Đang xử lý'
                : 'Mới',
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
    setModerationFilter('all');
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
        res.push({ ...r, tab: 'moderation', subFilter: 'reports', typeLabel: 'Báo cáo' });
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
    { id: 'overview', label: 'Tổng quan', icon: LuChartNoAxesColumn },
    {
      id: 'moderation',
      label: 'Kiểm duyệt',
      count: totalModerationCount > 0 ? String(totalModerationCount) : '',
      urgent: totalModerationCount > 0,
      icon: LuShieldCheck,
    },
    {
      id: 'jobs',
      label: 'Tin tuyển dụng',
      count: pendingJobsCount > 0 ? String(pendingJobsCount) : String(records.jobs.length),
      urgent: pendingJobsCount > 0,
      icon: LuBriefcase,
    },
    {
      id: 'companies',
      label: 'Doanh nghiệp',
      count: pendingCompaniesCount > 0 ? String(pendingCompaniesCount) : String(records.companies.length),
      urgent: pendingCompaniesCount > 0,
      icon: LuBuilding2,
    },
    { id: 'users', label: 'Thành viên', count: String(records.users.length), urgent: false, icon: LuUsers },
    { id: 'trash', label: 'Thùng rác', urgent: false, icon: LuTrash2 },
  ];

  const currentSection = sectionDetails[section] || sectionDetails.overview;
  const copy = sectionCopy[section] || sectionCopy.jobs;

  // Hàng đợi kiểm duyệt hợp nhất: Tin chờ duyệt + DN chờ xác minh + Báo cáo vi phạm
  const moderationQueue = useMemo(() => {
    const items = [];
    records.jobs
      .filter((j) => j.status === 'Chờ duyệt')
      .forEach((j) => {
        const rawId = j.raw?.id || j.id.replace(/^job-/, '');
        items.push({
          id: j.id,
          rawId,
          kind: 'job',
          typeLabel: 'Tin tuyển dụng',
          title: j.primary,
          subtitle: j.secondary,
          category: j.category,
          date: j.date,
          status: j.status,
          viewUrl: `/jobs/${rawId}`,
          tab: 'jobs',
          raw: j.raw,
        });
      });
    records.companies
      .filter((c) => c.status === 'Chờ xác minh')
      .forEach((c) => {
        const rawId = c.raw?.id || c.id.replace(/^co-/, '');
        items.push({
          id: c.id,
          rawId,
          kind: 'company',
          typeLabel: 'Doanh nghiệp',
          title: c.primary,
          subtitle: c.secondary,
          category: c.category,
          date: c.date,
          status: c.status,
          viewUrl: `/companies?id=${rawId}`,
          tab: 'companies',
          raw: c.raw,
        });
      });
    records.reports
      .filter((r) => r.status !== 'Đã xử lý' && r.status !== 'Bác bỏ')
      .forEach((r) => {
        const rawId = r.raw?.id || r.id.replace(/^report-/, '');
        const targetId = r.raw?.targetId;
        const targetType = r.raw?.targetType;
        items.push({
          id: r.id,
          rawId,
          kind: 'report',
          typeLabel: 'Báo cáo vi phạm',
          title: r.primary,
          subtitle: r.secondary,
          category: r.category,
          date: r.date,
          status: r.status,
          viewUrl: targetType === 'JOB' && targetId ? `/jobs/${targetId}` : null,
          tab: 'moderation',
          raw: r.raw,
        });
      });
    const riskRank = (lvl) => (lvl === 'HIGH' ? 3 : lvl === 'MEDIUM' ? 2 : lvl === 'LOW' ? 1 : 0);
    return items.sort((a, b) => {
      const ra = a.kind === 'job' ? riskRank(a.raw?.aiRiskLevel) : a.kind === 'report' ? 3 : 0;
      const rb = b.kind === 'job' ? riskRank(b.raw?.aiRiskLevel) : b.kind === 'report' ? 3 : 0;
      return rb - ra;
    });
  }, [records.jobs, records.companies, records.reports]);

  // Toàn bộ báo cáo (kể cả đã xử lý / bác bỏ) cho tab con "Báo cáo vi phạm" trong Kiểm duyệt
  const allReportModerationItems = useMemo(() => {
    const mapped = records.reports.map((r) => {
      const rawId = r.raw?.id || r.id.replace(/^report-/, '');
      const targetId = r.raw?.targetId;
      const targetType = r.raw?.targetType;
      return {
        id: r.id,
        rawId,
        kind: 'report',
        typeLabel: 'Báo cáo vi phạm',
        title: r.primary,
        subtitle: r.secondary,
        category: r.category,
        date: r.date,
        status: r.status,
        viewUrl: targetType === 'JOB' && targetId ? `/jobs/${targetId}` : null,
        tab: 'moderation',
        raw: r.raw,
      };
    });
    const isOpen = (st) => st !== 'Đã xử lý' && st !== 'Bác bỏ';
    return mapped.sort((a, b) => Number(isOpen(b.status)) - Number(isOpen(a.status)));
  }, [records.reports]);

  const filteredModerationQueue = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sourceList =
      moderationFilter === 'reports'
        ? allReportModerationItems
        : moderationQueue.filter((item) => {
            if (moderationFilter === 'jobs') return item.kind === 'job';
            if (moderationFilter === 'companies') return item.kind === 'company';
            return true;
          });
    if (!q) return sourceList;
    return sourceList.filter((item) =>
      `${item.title} ${item.subtitle} ${item.category} ${item.typeLabel} ${item.status}`
        .toLowerCase()
        .includes(q)
    );
  }, [moderationQueue, allReportModerationItems, moderationFilter, search]);

  // Lọc danh sách hiện tại (hỗ trợ tất cả, cần xử lý, và từng nhãn trạng thái chi tiết)
  const currentRecords = section === 'overview' || section === 'moderation' || section === 'trash' ? [] : (records[section] || []);
  const filteredRecords = useMemo(() => {
    if (section === 'overview') return [];
    return currentRecords.filter((rec) => {
      const matchSearch = `${rec.primary} ${rec.secondary} ${rec.category} ${rec.status}`
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'pending'
          ? pendingStatuses.has(rec.status)
          : rec.status === statusFilter;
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

  const buildPrefillRejectReason = (raw) => {
    const text = String(raw?.rejectionReason || raw?.aiSummary || raw?.aiFlags || '').trim();
    if (!text) return '';
    return text.length > 260 ? `${text.slice(0, 257).trim()}...` : text;
  };

  const handleStatusChange = async (id, nextCode, forceApprove = false) => {
    if (section === 'overview' || section === 'moderation') return;
    setErrorNotice('');
    setNotice('');

    const rawId = id.replace(/^(job|co|user|report)-/, '');
    const opts = SECTION_STATUS_OPTIONS[section] || [];
    const matchedOpt = opts.find((o) => o.value === nextCode);
    const nextLabel = matchedOpt?.label || nextCode;

    try {
      let res = null;
      if (section === 'jobs') {
        const jobItem = records.jobs.find((j) => j.id === id);
        if (nextCode === 'REJECTED') {
          setRejectModal({
            show: true,
            id,
            rawId,
            title: jobItem?.primary || `#${rawId}`,
            reason: buildPrefillRejectReason(jobItem?.raw),
          });
          return;
        }
        if (
          nextCode === 'ACTIVE' &&
          !forceApprove &&
          ['HIGH', 'MEDIUM'].includes(jobItem?.raw?.aiRiskLevel)
        ) {
          setAiApproveWarnModal({
            show: true,
            item: {
              id,
              rawId,
              kind: 'job',
              title: jobItem?.primary || `#${rawId}`,
              subtitle: jobItem?.secondary || '',
              raw: jobItem?.raw,
            },
            mode: 'table',
            submitting: false,
          });
          return;
        }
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
        [section]: prev[section].map((item) =>
          item.id === id
            ? { ...item, status: nextLabel, raw: nextCode === 'ACTIVE' ? { ...(item.raw || {}), rejectionReason: '' } : item.raw }
            : item
        ),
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

  const handleConfirmRejectJob = async (e) => {
    e.preventDefault();
    const cleanReason = rejectModal.reason.trim();
    if (!cleanReason) {
      showToast('error', 'Vui lòng nhập lý do từ chối tin tuyển dụng.');
      return;
    }
    try {
      const res = await adminApi.updateJobStatus(rejectModal.rawId, 'REJECTED', cleanReason);
      setRecords((prev) => ({
        ...prev,
        jobs: prev.jobs.map((item) =>
          item.id === rejectModal.id
            ? { ...item, status: 'Từ chối', raw: { ...(item.raw || {}), status: 'REJECTED', rejectionReason: cleanReason } }
            : item
        ),
      }));
      const okMsg = res?.message || `Đã từ chối tin "${rejectModal.title}" và gửi thông báo lý do về Nhà tuyển dụng.`;
      setNotice(okMsg);
      showToast('success', okMsg);
      setRejectModal({ show: false, id: '', rawId: '', title: '', reason: '' });
    } catch (err) {
      const msg = extractErrorMessage(err, 'Không thể từ chối tin tuyển dụng.');
      setErrorNotice(`Lỗi từ chối tin tuyển dụng: ${msg}`);
      showToast('error', msg);
    }
  };

  // Thao tác duyệt / khóa / xóa (đồng bộ 100% với BE, hiển thị rõ mọi lỗi nếu thất bại)
  const handleAction = async (id, action) => {
    if (section === 'overview' || section === 'moderation') return;
    setErrorNotice('');
    setNotice('');

    const rawId = id.replace(/^(job|co|user|report)-/, '');

    if (action === 'delete') {
      const targetItem = (records[section] || []).find((item) => item.id === id);
      const itemName = targetItem?.primary || `#${rawId}`;
      if (
        !window.confirm(
          `Chuyển ${copy.singular} "${itemName}" vào Thùng rác Admin?\n• Nơi lưu: Quản trị → Thùng rác (lưu 30 ngày).\n• Có thể khôi phục bất kỳ lúc nào (lịch sử tuyển dụng được bảo toàn).`
        )
      ) {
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
        const okMsg =
          res?.message ||
          `Đã chuyển ${copy.singular} "${itemName}" vào Thùng rác Admin (lưu 30 ngày, có thể khôi phục).`;
        setNotice(okMsg);
        showToast('success', okMsg, 'Đã chuyển vào Thùng rác', 6000, {
          label: 'Mở Thùng rác Admin →',
          onClick: () => setTab('trash'),
        });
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
        skills: newSkills.trim(),
        employerUsername: newEmpUsername.trim(),
        employerPassword: newEmpPassword.trim() || '123456',
      });
      const newRec = {
        id: `co-${created.id}`,
        primary: created.name || newTitle.trim(),
        secondary: created.employerUser?.email || 'contact@jobnest.vn',
        category: created.industry || 'Công nghệ & Dịch vụ',
        date: formatDateTimeVN(new Date()),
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
                date: formatDateTimeVN(new Date()),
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
      setNewSkills('');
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
    if (section === 'moderation') {
      const rows = [
        ['Phân loại', 'Nội dung cần duyệt', 'Chi tiết', 'Danh mục', 'Ngày gửi', 'Trạng thái'],
        ...filteredModerationQueue.map((item) => [
          item.typeLabel,
          item.title,
          item.subtitle,
          item.category,
          item.date,
          item.status,
        ]),
      ];
      const csvContent = rows.map((r) => r.map((c) => `"${(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `jobnest-kiem-duyet-${toLocalDateInput(new Date())}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      showToast('success', 'Đã xuất file CSV thành công!');
      return;
    }
    const rows = [
      [copy.primaryLabel, copy.detailLabel, 'Danh mục', 'Ngày tạo', 'Trạng thái'],
      ...filteredRecords.map((r) => [r.primary, r.secondary, r.category, r.date, r.status]),
    ];
    const csvContent = rows.map((r) => r.map((c) => `"${(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jobnest-${section}-${toLocalDateInput(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Đã xuất file CSV thành công!');
  };

  // 1-click Duyệt nhanh ngay từ khối "Cần duyệt gấp" hoặc tab Kiểm duyệt (có chặn xác nhận nếu AI cảnh báo)
  const handleQuickApproveOverview = async (item, forceApprove = false) => {
    setErrorNotice('');
    setNotice('');
    try {
      if (item.kind === 'job') {
        if (!forceApprove && ['HIGH', 'MEDIUM'].includes(item.raw?.aiRiskLevel)) {
          setAiApproveWarnModal({
            show: true,
            item,
            mode: 'moderation',
            submitting: false,
          });
          return;
        }
        await adminApi.updateJobStatus(item.rawId, 'ACTIVE');
        setRecords((prev) => ({
          ...prev,
          jobs: prev.jobs.map((j) =>
            j.id === item.id ? { ...j, status: 'Đang tuyển', raw: { ...(j.raw || {}), rejectionReason: '' } } : j
          ),
        }));
        const msg = `Đã duyệt tin "${item.title}" sang Đang tuyển.`;
        setNotice(msg);
        showToast('success', msg);
      } else if (item.kind === 'company') {
        await adminApi.updateCompanyStatus(item.rawId, 'VERIFIED');
        setRecords((prev) => ({
          ...prev,
          companies: prev.companies.map((c) => (c.id === item.id ? { ...c, status: 'Đã xác minh' } : c)),
        }));
        const msg = `Đã xác minh doanh nghiệp "${item.title}".`;
        setNotice(msg);
        showToast('success', msg);
      } else if (item.kind === 'report') {
        await reportApi.updateStatus(item.rawId, 'RESOLVED', 'Quản trị viên đã xử lý nhanh');
        setRecords((prev) => ({
          ...prev,
          reports: prev.reports.map((r) => (r.id === item.id ? { ...r, status: 'Đã xử lý' } : r)),
        }));
        const msg = `Đã đánh dấu xử lý báo cáo "${item.title}".`;
        setNotice(msg);
        showToast('success', msg);
      }
    } catch (e) {
      const msg = extractErrorMessage(e, 'Không thể phê duyệt mục này.');
      setErrorNotice(msg);
      showToast('error', msg);
    }
  };

  // Từ chối / Tạm khóa / Bác bỏ từ tab Kiểm duyệt
  const handleModerationReject = async (item) => {
    setErrorNotice('');
    setNotice('');
    try {
      if (item.kind === 'job') {
        setRejectModal({
          show: true,
          id: item.id,
          rawId: item.rawId,
          title: item.title,
          reason: buildPrefillRejectReason(item.raw),
        });
        return;
      }
      if (item.kind === 'company') {
        if (!window.confirm(`Bạn có chắc muốn tạm khóa doanh nghiệp "${item.title}"? Toàn bộ tin tuyển dụng của doanh nghiệp này sẽ bị ẩn.`)) {
          return;
        }
        await adminApi.updateCompanyStatus(item.rawId, 'SUSPENDED');
        setRecords((prev) => ({
          ...prev,
          companies: prev.companies.map((c) => (c.id === item.id ? { ...c, status: 'Tạm khóa' } : c)),
        }));
        const msg = `Đã tạm khóa doanh nghiệp "${item.title}".`;
        setNotice(msg);
        showToast('success', msg);
      } else if (item.kind === 'report') {
        await reportApi.updateStatus(item.rawId, 'DISMISSED', 'Quản trị viên bác bỏ báo cáo');
        setRecords((prev) => ({
          ...prev,
          reports: prev.reports.map((r) => (r.id === item.id ? { ...r, status: 'Bác bỏ' } : r)),
        }));
        const msg = `Đã bác bỏ báo cáo "${item.title}".`;
        setNotice(msg);
        showToast('success', msg);
      }
    } catch (e) {
      const msg = extractErrorMessage(e, 'Không thể cập nhật mục kiểm duyệt này.');
      setErrorNotice(msg);
      showToast('error', msg);
    }
  };

  const handleReportStatusChange = async (item, nextCode) => {
    setErrorNotice('');
    setNotice('');
    const opts = SECTION_STATUS_OPTIONS.reports || [];
    const matchedOpt = opts.find((o) => o.value === nextCode);
    const nextLabel = matchedOpt?.label || nextCode;
    try {
      const res = await reportApi.updateStatus(item.rawId, nextCode, `Admin chuyển sang ${nextLabel}`);
      setRecords((prev) => ({
        ...prev,
        reports: prev.reports.map((r) => (r.id === item.id ? { ...r, status: nextLabel } : r)),
      }));
      const okMsg = res?.message || `Đã chuyển trạng thái báo cáo sang "${nextLabel}".`;
      setNotice(okMsg);
      showToast('success', okMsg);
    } catch (e) {
      const msg = extractErrorMessage(e, 'Không thể cập nhật trạng thái báo cáo.');
      setErrorNotice(`Lỗi cập nhật báo cáo: ${msg}`);
      showToast('error', msg);
    }
  };

  const handleDeleteReportFromModeration = async (item) => {
    setErrorNotice('');
    setNotice('');
    if (
      !window.confirm(
        `Chuyển báo cáo "${item.title}" vào Thùng rác Admin?\n• Nơi lưu: Quản trị → Thùng rác (lưu 30 ngày).\n• Có thể khôi phục lại nếu cần.`
      )
    ) {
      return;
    }
    try {
      const res = await adminApi.deleteReport(item.rawId);
      setRecords((prev) => ({
        ...prev,
        reports: prev.reports.filter((r) => r.id !== item.id),
      }));
      const okMsg =
        res?.message || 'Đã chuyển báo cáo vào Thùng rác Admin (lưu 30 ngày, có thể khôi phục).';
      setNotice(okMsg);
      showToast('success', okMsg, 'Đã chuyển vào Thùng rác', 6000, {
        label: 'Mở Thùng rác Admin →',
        onClick: () => setTab('trash'),
      });
    } catch (e) {
      const msg = extractErrorMessage(e, 'Không thể xóa báo cáo này trên máy chủ.');
      setErrorNotice(`Lỗi xóa báo cáo: ${msg}`);
      showToast('error', msg);
    }
  };

  const getLinkedJobForReport = (item) => {
    const raw = item?.raw;
    if (!raw || raw.targetType !== 'JOB' || !raw.targetId) return null;
    return records.jobs.find((j) => String(j.raw?.id || j.id.replace(/^job-/, '')) === String(raw.targetId)) || null;
  };

  const openReportModal = (item) => {
    const raw = item?.raw || {};
    const defaultNote =
      raw.adminNote ||
      (raw.reasonLabel ? `Vi phạm chính sách JobNest (${raw.reasonLabel})` : '');
    setReportModal({
      show: true,
      item,
      adminNote: defaultNote,
      submitting: false,
    });
  };

  const handleResolveReportAction = async (mode) => {
    const targetItem = reportModal.item;
    if (!targetItem) return;
    const cleanNote = reportModal.adminNote.trim();
    const raw = targetItem.raw || {};
    const linkedJob = getLinkedJobForReport(targetItem);

    setReportModal((prev) => ({ ...prev, submitting: true }));
    setErrorNotice('');
    setNotice('');

    try {
      if (mode === 'REJECT_JOB_AND_RESOLVE') {
        const finalNote = cleanNote || `Vi phạm chính sách JobNest (${raw.reasonLabel || 'Nội dung không phù hợp'})`;
        if (raw.targetType === 'JOB' && raw.targetId && (!linkedJob || linkedJob.status !== 'Từ chối')) {
          await adminApi.updateJobStatus(raw.targetId, 'REJECTED', finalNote);
          setRecords((prev) => ({
            ...prev,
            jobs: prev.jobs.map((j) =>
              String(j.raw?.id || j.id.replace(/^job-/, '')) === String(raw.targetId)
                ? { ...j, status: 'Từ chối', raw: { ...(j.raw || {}), status: 'REJECTED', rejectionReason: finalNote } }
                : j
            ),
          }));
        }
        await reportApi.updateStatus(targetItem.rawId, 'RESOLVED', finalNote);
        setRecords((prev) => ({
          ...prev,
          reports: prev.reports.map((r) =>
            r.id === targetItem.id
              ? { ...r, status: 'Đã xử lý', raw: { ...(r.raw || {}), status: 'RESOLVED', adminNote: finalNote } }
              : r
          ),
        }));
        const okMsg = linkedJob && linkedJob.status === 'Từ chối'
          ? `Đã đóng báo cáo "${raw.targetTitle || targetItem.title}" (tin đã được từ chối trước đó).`
          : `Đã từ chối/gỡ tin vi phạm "${raw.targetTitle || targetItem.title}" và đánh dấu Đã xử lý báo cáo.`;
        setNotice(okMsg);
        showToast('success', okMsg);
      } else if (mode === 'MARK_REVIEWING') {
        const finalNote = cleanNote || 'Admin đang kiểm tra xác minh nội dung báo cáo.';
        await reportApi.updateStatus(targetItem.rawId, 'REVIEWING', finalNote);
        setRecords((prev) => ({
          ...prev,
          reports: prev.reports.map((r) =>
            r.id === targetItem.id
              ? { ...r, status: 'Đang xử lý', raw: { ...(r.raw || {}), status: 'REVIEWING', adminNote: finalNote } }
              : r
          ),
        }));
        const okMsg = `Đã chuyển báo cáo #${targetItem.rawId} sang trạng thái Đang xử lý.`;
        setNotice(okMsg);
        showToast('info', okMsg);
      } else if (mode === 'DISMISS_REPORT') {
        const finalNote = cleanNote || 'Nội dung tin tuyển dụng hợp lệ, bác bỏ báo cáo.';
        await reportApi.updateStatus(targetItem.rawId, 'DISMISSED', finalNote);
        setRecords((prev) => ({
          ...prev,
          reports: prev.reports.map((r) =>
            r.id === targetItem.id
              ? { ...r, status: 'Bác bỏ', raw: { ...(r.raw || {}), status: 'DISMISSED', adminNote: finalNote } }
              : r
          ),
        }));
        const okMsg = `Đã bác bỏ báo cáo #${targetItem.rawId}.`;
        setNotice(okMsg);
        showToast('info', okMsg);
      }

      setReportModal({ show: false, item: null, adminNote: '', submitting: false });
    } catch (e) {
      const msg = extractErrorMessage(e, 'Không thể xử lý báo cáo vi phạm lúc này.');
      setErrorNotice(`Lỗi xử lý báo cáo: ${msg}`);
      showToast('error', msg);
      setReportModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const handleAiScanJob = async (rawJobId, jobTitle) => {
    const idKey = String(rawJobId);
    setScanningJobId(idKey);
    setErrorNotice('');
    try {
      const res = await aiApi.moderateJob({ jobId: rawJobId });
      const flagsText = Array.isArray(res?.flags) && res.flags.length > 0 ? res.flags.join(' | ') : '';
      setRecords((prev) => ({
        ...prev,
        jobs: prev.jobs.map((j) =>
          String(j.raw?.id || j.id.replace(/^job-/, '')) === idKey
            ? {
                ...j,
                raw: {
                  ...(j.raw || {}),
                  aiRiskScore: res?.riskScore,
                  aiRiskLevel: res?.riskLevel,
                  aiFlags: flagsText,
                  aiSummary: res?.summary || '',
                },
              }
            : j
        ),
      }));
      const level = res?.riskLevel || 'LOW';
      const toastMsg =
        level === 'HIGH'
          ? `AI cảnh báo RỦI RO CAO (${res.riskScore}/100) cho "${jobTitle}": ${flagsText || res.summary}`
          : level === 'MEDIUM'
          ? `AI khuyến nghị XEM XÉT (${res.riskScore}/100) cho "${jobTitle}": ${flagsText || res.summary}`
          : `AI đánh giá AN TOÀN (${res?.riskScore ?? 0}/100) cho "${jobTitle}".`;
      showToast(level === 'HIGH' ? 'error' : level === 'MEDIUM' ? 'info' : 'success', toastMsg);
    } catch (e) {
      const msg = extractErrorMessage(e, 'Không thể chạy AI phân tích bài đăng lúc này.');
      setErrorNotice(`Lỗi AI kiểm duyệt: ${msg}`);
      showToast('error', msg);
    } finally {
      setScanningJobId(null);
    }
  };

  const renderAiRiskInline = (rawJob, compact = false) => {
    const level = rawJob?.aiRiskLevel;
    if (!level) return null;
    const score = rawJob?.aiRiskScore ?? 0;
    const isHigh = level === 'HIGH';
    const isMed = level === 'MEDIUM';
    const bg = isHigh ? '#fef2f2' : isMed ? '#fffbeb' : '#f0fdf4';
    const border = isHigh ? '#fecaca' : isMed ? '#fde68a' : '#bbf7d0';
    const color = isHigh ? '#b91c1c' : isMed ? '#b45309' : '#15803d';
    const label = isHigh
      ? `AI Cảnh báo cao (${score}/100)`
      : isMed
      ? `AI Cần xem kỹ (${score}/100)`
      : `AI An toàn (${score}/100)`;

    return (
      <div
        className="mt-2"
        style={
          isHigh || isMed
            ? {
                padding: '6px 10px',
                borderRadius: '8px',
                background: bg,
                border: `1px solid ${border}`,
                maxWidth: '460px',
              }
            : undefined
        }
      >
        <div className="d-inline-flex align-items-center gap-1 flex-wrap">
          <span
            className="d-inline-flex align-items-center gap-1 fw-bold"
            style={{
              fontSize: '11.5px',
              padding: isHigh || isMed ? '0' : '2px 8px',
              borderRadius: '6px',
              background: isHigh || isMed ? 'transparent' : bg,
              border: isHigh || isMed ? 'none' : `1px solid ${border}`,
              color,
            }}
            title={rawJob?.aiSummary || label}
          >
            <LuSparkles size={12} />
            <span>{label}</span>
          </span>
          {!compact && rawJob?.aiFlags && (
            <span
              className="text-truncate"
              style={{ fontSize: '11.5px', fontWeight: 600, color, maxWidth: '420px' }}
              title={rawJob.aiFlags}
            >
              · {rawJob.aiFlags}
            </span>
          )}
        </div>
        {!compact && (isHigh || isMed) && rawJob?.aiSummary && (
          <div className="text-truncate" style={{ fontSize: '11.5px', color: '#44403c', maxWidth: '440px', marginTop: '2px' }} title={rawJob.aiSummary}>
            {rawJob.aiSummary}
          </div>
        )}
      </div>
    );
  };

  const [clockTick, setClockTick] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setClockTick(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const todayFormatted = useMemo(() => formatLiveClockVN(clockTick), [clockTick]);

  const isExpandedView = railExpanded || mobileMenuOpen;
  const adminAccountLabel = user?.email || user?.username || user?.fullName || 'admin@jobnest.vn';
  const currentPendingCount = currentRecords.filter((r) => pendingStatuses.has(r.status)).length;
  const sectionStatusOpts = SECTION_STATUS_OPTIONS[section] || [];

  return (
    <div className={`ind-shell ${railExpanded ? 'is-expanded' : ''}`}>
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="ind-rail-backdrop d-lg-none"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Collapsible Dark Charcoal Left Rail (Indeed Style) */}
      <aside className={`ind-rail ${mobileMenuOpen ? 'is-mobile-open' : ''}`}>
        <button
          type="button"
          className="ind-rail-toggle"
          onClick={() => {
            if (window.innerWidth < 992) {
              setMobileMenuOpen(false);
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
        <button
          type="button"
          className="ind-rail-cta"
          title="Thêm doanh nghiệp mới"
          onClick={() => {
            setTab('companies');
            setShowCreate(true);
          }}
        >
          <span className="ind-rail-cta-left">
            <LuPlus size={18} strokeWidth={2.5} />
            {isExpandedView && <span>Thêm doanh nghiệp</span>}
          </span>
          {isExpandedView && <LuChevronRight size={15} />}
        </button>

        {/* Navigation Links */}
        <nav className="ind-rail-nav" aria-label="Điều hướng Quản trị viên">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={!isExpandedView ? item.label : undefined}
                onClick={() => setTab(item.id)}
                className={`ind-rail-item ${active ? 'active' : ''}`}
              >
                <span className="ind-rail-item-left">
                  <span className="ind-rail-item-icon">
                    <Icon size={18} />
                  </span>
                  {isExpandedView && <span className="ind-rail-item-label">{item.label}</span>}
                </span>
                {!isExpandedView && item.urgent && item.count && (
                  <span className="ind-rail-dot" aria-hidden="true" />
                )}
                {isExpandedView && (
                  <span className="ind-rail-item-right">
                    {item.count && (
                      <span className={`ind-rail-badge ${item.urgent ? 'is-urgent' : ''}`}>
                        {item.count}
                      </span>
                    )}
                    <LuChevronRight size={14} />
                  </span>
                )}
              </button>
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
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu"
            >
              <LuMenu size={18} />
            </button>

            <button
              type="button"
              className="ind-brand-link border-0 bg-transparent p-0"
              onClick={() => setTab('overview')}
              style={{ cursor: 'pointer' }}
            >
              <img
                src="/images/jobnest-logo.png"
                alt="JobNest"
                className="ind-brand-logo"
              />
              <span className="ind-role-tag d-none d-sm-inline-block">Quản trị</span>
            </button>
          </div>

          <div className="ind-topbar-right">
            {/* Tìm kiếm nhanh toàn hệ thống */}
            <div ref={topSearchRef} className="ind-topbar-search d-none d-md-block me-1">
              <LuSearch size={14} className="ind-topbar-search-icon" />
              <input
                type="text"
                className="ind-topbar-search-input"
                placeholder="Tìm tin, công ty, thành viên..."
                value={search}
                onFocus={() => setTopSearchOpen(true)}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setTopSearchOpen(true);
                  setPage(1);
                }}
              />
              {topSearchOpen && search.trim().length > 0 && (
                <div className="ind-search-popover">
                  <div className="d-flex align-items-center justify-content-between px-2 py-1 border-bottom mb-1">
                    <span className="small fw-bold text-muted">
                      Kết quả tìm kiếm ({globalSearchResults.length})
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-link p-0 text-muted text-decoration-none"
                      onClick={() => {
                        setSearch('');
                        setTopSearchOpen(false);
                      }}
                    >
                      <LuX size={13} />
                    </button>
                  </div>
                  {globalSearchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="ind-dropdown-item justify-content-between"
                      onClick={() => {
                        setTab(item.tab);
                        if (item.subFilter) setModerationFilter(item.subFilter);
                        setSearch(item.primary);
                        setTopSearchOpen(false);
                      }}
                    >
                      <div className="text-truncate me-2" style={{ maxWidth: '215px' }}>
                        <div className="small fw-semibold text-dark text-truncate">{item.primary}</div>
                        <div className="text-muted text-truncate" style={{ fontSize: '11px' }}>
                          {item.secondary}
                        </div>
                      </div>
                      <span
                        className="badge bg-light text-secondary border flex-shrink-0"
                        style={{ fontSize: '10px' }}
                      >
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

            {/* Chuông thông báo kiểm duyệt */}
            <div ref={notifMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="ind-util-btn"
                onClick={() => setNotificationsOpen((o) => !o)}
                title="Thông báo kiểm duyệt"
              >
                <LuBell size={15} />
                <span className="d-none d-lg-inline">Thông báo</span>
                {totalModerationCount > 0 && (
                  <span className="ind-util-badge">{totalModerationCount}</span>
                )}
              </button>

              {notificationsOpen && (
                <div className="ind-dropdown-menu" style={{ width: '320px' }}>
                  <div className="ind-dropdown-header d-flex align-items-center justify-content-between">
                    <span className="fw-bold text-dark small">Hàng đợi kiểm duyệt</span>
                    <span
                      className="ind-metric-pill is-accent"
                      style={{ fontSize: '11px' }}
                    >
                      {totalModerationCount} cần xử lý
                    </span>
                  </div>

                  <div className="d-flex flex-column gap-1" style={{ maxHeight: '280px', overflowY: 'auto' }}>
                    {records.reports
                      .filter((r) => r.status !== 'Đã xử lý' && r.status !== 'Bác bỏ')
                      .map((rep) => (
                        <button
                          key={rep.id}
                          type="button"
                          className="ind-dropdown-item"
                          onClick={() => {
                            setNotificationsOpen(false);
                            setTab('moderation');
                            setModerationFilter('reports');
                          }}
                        >
                          <div className="text-truncate flex-grow-1">
                            <div className="small fw-semibold text-dark text-truncate">
                              Báo cáo: {rep.primary}
                            </div>
                            <div className="text-muted text-truncate" style={{ fontSize: '11px' }}>
                              {rep.secondary} · {rep.date}
                            </div>
                          </div>
                        </button>
                      ))}

                    {records.companies
                      .filter((c) => c.status === 'Chờ xác minh')
                      .slice(0, 2)
                      .map((co) => (
                        <button
                          key={co.id}
                          type="button"
                          className="ind-dropdown-item"
                          onClick={() => {
                            setNotificationsOpen(false);
                            setTab('companies');
                          }}
                        >
                          <div className="text-truncate flex-grow-1">
                            <div className="small fw-semibold text-dark text-truncate">
                              DN chờ duyệt: {co.primary}
                            </div>
                            <div className="text-muted text-truncate" style={{ fontSize: '11px' }}>
                              {co.secondary} · {co.date}
                            </div>
                          </div>
                        </button>
                      ))}

                    {records.jobs
                      .filter((j) => j.status === 'Chờ duyệt')
                      .slice(0, 2)
                      .map((job) => (
                        <button
                          key={job.id}
                          type="button"
                          className="ind-dropdown-item"
                          onClick={() => {
                            setNotificationsOpen(false);
                            setTab('jobs');
                          }}
                        >
                          <div className="text-truncate flex-grow-1">
                            <div className="small fw-semibold text-dark text-truncate">
                              Tin chờ duyệt: {job.primary}
                            </div>
                            <div className="text-muted text-truncate" style={{ fontSize: '11px' }}>
                              {job.secondary} · {job.date}
                            </div>
                          </div>
                        </button>
                      ))}

                    {totalModerationCount === 0 && (
                      <div className="p-3 text-center text-muted small">
                        Không có cảnh báo tồn đọng. Hệ thống ổn định.
                      </div>
                    )}
                  </div>

                  <div className="pt-2 mt-1 border-top px-2 pb-1 d-flex justify-content-between align-items-center">
                    <button
                      type="button"
                      className="btn btn-sm btn-link p-0 text-decoration-none small"
                      style={{ color: '#ea580c', fontWeight: 600 }}
                      onClick={() => {
                        setNotificationsOpen(false);
                        setTab('moderation');
                      }}
                    >
                      Đến trang kiểm duyệt →
                    </button>
                    <button
                      type="button"
                      className="ind-btn ind-btn-outline"
                      style={{ height: '26px', padding: '0 10px', fontSize: '11.5px' }}
                      onClick={() => setNotificationsOpen(false)}
                    >
                      Đóng
                    </button>
                  </div>
                </div>
              )}
            </div>

            <Link to="/jobs" className="ind-util-btn d-none d-lg-inline-flex">
              <LuGlobe size={15} />
              <span>Sàn việc làm</span>
            </Link>

            <span className="ind-util-divider d-none d-sm-inline-block" />

            {/* Menu tài khoản Admin */}
            <div ref={accountMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="ind-util-btn"
                onClick={() => setUserDropdownOpen((o) => !o)}
                aria-expanded={userDropdownOpen}
              >
                <LuUser size={15} />
                <span className="text-truncate d-none d-sm-inline" style={{ maxWidth: '165px' }}>
                  {adminAccountLabel}
                </span>
                <LuChevronDown size={14} />
              </button>

              {userDropdownOpen && (
                <div className="ind-dropdown-menu">
                  <div className="ind-dropdown-header">
                    <div className="fw-bold small text-dark text-truncate">
                      {user?.fullName || 'Quản trị viên'}
                    </div>
                    <div className="text-muted" style={{ fontSize: '11.5px' }}>
                      Quản trị hệ thống · {todayFormatted}
                    </div>
                  </div>
                  <Link
                    to="/employer/company-profile"
                    className="ind-dropdown-item"
                    onClick={() => setUserDropdownOpen(false)}
                  >
                    <LuBuilding2 size={14} />
                    <span>Hồ sơ doanh nghiệp</span>
                  </Link>
                  <Link
                    to="/"
                    className="ind-dropdown-item"
                    onClick={() => setUserDropdownOpen(false)}
                  >
                    <LuGlobe size={14} />
                    <span>Về trang chủ JobNest</span>
                  </Link>
                  <button
                    type="button"
                    className="ind-dropdown-item is-danger"
                    onClick={() => {
                      logout();
                      navigate('/login');
                    }}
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
          {/* Page Title Bar (Indeed Header) */}
          {section !== 'trash' && (
          <div className="ind-page-head">
            <h1 className="ind-page-title">
              {section === 'overview' ? 'Tổng quan hệ thống' : currentSection.title}
            </h1>

            {section === 'overview' ? (
              <button
                type="button"
                className="ind-action-link"
                onClick={() => {
                  setTab('companies');
                  setShowCreate(true);
                }}
              >
                <LuPlus size={15} />
                <span>Thêm doanh nghiệp</span>
              </button>
            ) : section === 'companies' ? (
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <button type="button" className="ind-action-link" onClick={exportCsv}>
                  <LuArrowDownToLine size={15} />
                  <span>Xuất CSV</span>
                </button>
                <button
                  type="button"
                  className="ind-btn ind-btn-primary"
                  onClick={() => setShowCreate((prev) => !prev)}
                >
                  <LuPlus size={15} />
                  <span>Thêm doanh nghiệp</span>
                </button>
              </div>
            ) : (
              <button type="button" className="ind-action-link" onClick={exportCsv}>
                <LuArrowDownToLine size={15} />
                <span>Xuất CSV</span>
              </button>
            )}
          </div>
          )}

          {/* TRASH SECTION */}
          {section === 'trash' && <TrashPage />}

          {/* OVERVIEW SECTION */}
          {section === 'overview' && (() => {
            const activeRangeKey = range === '30 ngày' ? '30 ngày' : '7 ngày';
            const barData = trendsSeries[activeRangeKey] || buildEmptySeries()[activeRangeKey];
            const barMax = Math.max(...barData.map((d) => Number(d.applications || 0)), 1);
            const barTotal = barData.reduce((sum, d) => sum + Number(d.applications || 0), 0);
            const verifiedCompaniesCount = records.companies.filter((c) => c.status === 'Đã xác minh').length;

            // Gom hàng đợi "Cần duyệt gấp" thực tế từ Tin chờ duyệt, DN chờ xác minh, Báo cáo mới
            const urgentQueue = [
              ...records.jobs
                .filter((j) => j.status === 'Chờ duyệt')
                .map((j) => ({
                  id: j.id,
                  rawId: j.raw?.id || j.id.replace(/^job-/, ''),
                  kind: 'job',
                  title: j.primary,
                  subtitle: `${j.secondary} · Tin tuyển dụng`,
                  viewUrl: `/jobs/${j.raw?.id || j.id.replace(/^job-/, '')}`,
                  tab: 'jobs',
                  raw: j.raw,
                })),
              ...records.companies
                .filter((c) => c.status === 'Chờ xác minh')
                .map((c) => ({
                  id: c.id,
                  rawId: c.raw?.id || c.id.replace(/^co-/, ''),
                  kind: 'company',
                  title: c.primary,
                  subtitle: `${c.category} · Chờ xác minh DN`,
                  viewUrl: `/companies?id=${c.raw?.id || c.id.replace(/^co-/, '')}`,
                  tab: 'companies',
                })),
              ...records.reports
                .filter((r) => r.status !== 'Đã xử lý' && r.status !== 'Bác bỏ')
                .map((r) => ({
                  id: r.id,
                  rawId: r.raw?.id || r.id.replace(/^report-/, ''),
                  kind: 'report',
                  title: r.raw?.targetTitle || r.primary,
                  subtitle: `${r.primary} · ${r.secondary}`,
                  viewUrl: r.raw?.targetType === 'JOB' && r.raw?.targetId ? `/jobs/${r.raw.targetId}` : null,
                  tab: 'moderation',
                  status: r.status,
                  raw: r.raw,
                })),
            ].sort((a, b) => {
              const rank = (it) => (it.kind === 'job' && it.raw?.aiRiskLevel === 'HIGH' ? 3 : it.kind === 'report' ? 2 : 1);
              return rank(b) - rank(a);
            }).slice(0, 5);

            // Đếm số việc làm đang tuyển thực tế của từng công ty
            const jobCountByCompanyName = new Map();
            records.jobs.forEach((j) => {
              if (j.status === 'Đang tuyển') {
                const key = String(j.secondary || '').trim().toLowerCase();
                if (key) jobCountByCompanyName.set(key, (jobCountByCompanyName.get(key) || 0) + 1);
              }
            });

            const featuredCompanies = [...records.companies]
              .sort((a, b) => {
                const ca = jobCountByCompanyName.get(String(a.primary || '').trim().toLowerCase()) || 0;
                const cb = jobCountByCompanyName.get(String(b.primary || '').trim().toLowerCase()) || 0;
                return cb - ca;
              })
              .slice(0, 4);

            const totalJobsNum = records.jobs.length;
            const otherJobsCount = Math.max(totalJobsNum - activeJobsCount - pendingJobsCount, 0);
            const jobDonutBg = (() => {
              if (totalJobsNum <= 0) return '#e4e2e0';
              const p1 = Math.round((activeJobsCount / totalJobsNum) * 100);
              const p2 = p1 + Math.round((pendingJobsCount / totalJobsNum) * 100);
              return `conic-gradient(#15803d 0% ${p1}%, #ea580c ${p1}% ${p2}%, #94a3b8 ${p2}% 100%)`;
            })();

            return (
              <div>
                {/* 1. Analytics Snapshot Box (Indeed Analytics Pattern — Donut + Borderless 2x2 Cluster) */}
                <div className="ind-analytics-box">
                  <div className="ind-analytics-head">
                    <div>
                      <h2 className="ind-panel-title" style={{ fontSize: '16px' }}>Tổng quan vận hành nền tảng</h2>
                      <p className="ind-panel-sub">Cập nhật ngày {todayFormatted} · Dữ liệu đồng bộ từ máy chủ</p>
                    </div>
                    <button
                      type="button"
                      className="ind-text-link"
                      onClick={() => {
                        setTab('moderation');
                      }}
                    >
                      Mở hàng đợi kiểm duyệt →
                    </button>
                  </div>

                  <div className="ind-snapshot-layout">
                    <div className="d-flex flex-column align-items-center gap-2">
                      <div className="ind-donut-wrap" style={{ background: jobDonutBg }}>
                        <div className="ind-donut-hole">
                          <strong>{loading ? '—' : totalJobsNum}</strong>
                          <span>Tin tuyển dụng</span>
                        </div>
                      </div>
                      <div
                        className="d-flex flex-wrap justify-content-center"
                        style={{ gap: '4px 10px', maxWidth: '196px', fontSize: '11.5px', color: '#475569' }}
                      >
                        <span className="d-inline-flex align-items-center gap-1">
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#15803d', display: 'inline-block' }} />
                          <span>Đang tuyển ({loading ? '—' : activeJobsCount})</span>
                        </span>
                        <span className="d-inline-flex align-items-center gap-1">
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ea580c', display: 'inline-block' }} />
                          <span>Chờ duyệt ({loading ? '—' : pendingJobsCount})</span>
                        </span>
                        <span className="d-inline-flex align-items-center gap-1">
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#94a3b8', display: 'inline-block' }} />
                          <span>Tạm ẩn / Từ chối ({loading ? '—' : otherJobsCount})</span>
                        </span>
                      </div>
                    </div>

                    <div className="ind-stat-cluster">
                      <button type="button" className="ind-stat-item" onClick={() => setTab('jobs')}>
                        <span className="ind-stat-label">
                          <span className="ind-dot is-green" />
                          <span>Việc làm đang tuyển</span>
                        </span>
                        <span className="ind-stat-num">{loading ? '—' : activeJobsCount}</span>
                        <span className="ind-stat-sub">
                          {loading ? 'Đang đồng bộ...' : `${pausedJobsCount} tạm ẩn · ${pendingJobsCount} chờ duyệt`}
                        </span>
                      </button>

                      <button type="button" className="ind-stat-item" onClick={() => setTab('companies')}>
                        <span className="ind-stat-label">
                          <span className="ind-dot is-amber" />
                          <span>Doanh nghiệp đối tác</span>
                        </span>
                        <span className="ind-stat-num">{loading ? '—' : records.companies.length}</span>
                        <span className="ind-stat-sub">
                          {loading ? 'Đang tải...' : `${verifiedCompaniesCount} đã xác thực`}
                        </span>
                      </button>

                      <button type="button" className="ind-stat-item" onClick={() => setTab('users')}>
                        <span className="ind-stat-label">
                          <span className="ind-dot is-gray" />
                          <span>Hồ sơ ứng tuyển</span>
                        </span>
                        <span className="ind-stat-num">{loading ? '—' : totalApplicationsCount}</span>
                        <span className="ind-stat-sub">
                          {loading ? 'Đang tải...' : `${records.users.length} thành viên đã đăng ký`}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="ind-stat-item"
                        onClick={() => {
                          setTab('moderation');
                        }}
                      >
                        <span className="ind-stat-label">
                          <span className={`ind-dot ${totalModerationCount > 0 ? 'is-orange' : 'is-green'}`} />
                          <span>Cần kiểm duyệt</span>
                        </span>
                        <span
                          className="ind-stat-num"
                          style={totalModerationCount > 0 ? { color: '#ea580c' } : undefined}
                        >
                          {loading ? '—' : totalModerationCount}
                        </span>
                        <span className="ind-stat-sub">
                          {loading ? 'Đang kiểm tra...' : (totalModerationCount > 0 ? 'Bấm để xử lý ngay' : 'Không còn mục tồn đọng')}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* 2. 2-Column Split: Application Trend Chart + Urgent Queue */}
                <div className="ind-split-grid">
                  {/* Trái: Biểu đồ cột ứng tuyển */}
                  <div className="ind-analytics-box mb-0">
                    <div className="ind-analytics-head mb-2">
                      <div>
                        <h2 className="ind-panel-title">Biểu đồ ứng tuyển {activeRangeKey}</h2>
                        <p className="ind-panel-sub">
                          {activeRangeKey === '30 ngày'
                            ? `Gộp theo từng cụm 5 ngày trong 30 ngày gần nhất · Tổng ${barTotal} đơn trong 30 ngày`
                            : `Số lượng hồ sơ nộp thực tế từng ngày · Tổng ${barTotal} đơn trong 7 ngày`}
                        </p>
                      </div>
                      <div className="d-flex align-items-center gap-1">
                        <button
                          type="button"
                          className={`ind-btn ${activeRangeKey === '7 ngày' ? 'ind-btn-dark' : 'ind-btn-outline'}`}
                          style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
                          onClick={() => setRange('7 ngày')}
                        >
                          7 ngày
                        </button>
                        <button
                          type="button"
                          className={`ind-btn ${activeRangeKey === '30 ngày' ? 'ind-btn-dark' : 'ind-btn-outline'}`}
                          style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
                          onClick={() => setRange('30 ngày')}
                        >
                          30 ngày
                        </button>
                      </div>
                    </div>

                    <div className={`ind-bar-chart px-0 ${barData.length === 6 ? 'ind-bar-chart--6' : ''}`}>
                      {barData.map((d, idx) => {
                        const val = Number(d.applications || 0);
                        const heightPct = val > 0 ? Math.max(Math.round((val / barMax) * 100), 14) : 6;
                        return (
                          <div
                            key={idx}
                            className="ind-bar-col"
                            title={`${d.rangeLabel || d.date}: ${val} hồ sơ ứng tuyển`}
                          >
                            <span className={`ind-bar-val ${val === 0 ? 'is-zero' : ''}`}>
                              {val}
                            </span>
                            <div className="ind-bar-track">
                              <div
                                className={`ind-bar-fill ${val === 0 ? 'is-zero' : ''}`}
                                style={{ height: `${heightPct}%` }}
                              />
                            </div>
                            <span className="ind-bar-date">{d.date}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Phải: Hàng đợi Cần duyệt gấp */}
                  <div className="ind-analytics-box mb-0">
                    <div className="ind-analytics-head mb-2">
                      <div>
                        <h2 className="ind-panel-title">Cần duyệt gấp</h2>
                        <p className="ind-panel-sub">
                          {urgentQueue.length > 0
                            ? `${urgentQueue.length} yêu cầu đang chờ quản trị viên duyệt`
                            : 'Không còn mục chờ duyệt — hiển thị tin mới nhất'}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="ind-text-link p-0"
                        style={{ fontSize: '13px' }}
                        onClick={() => setTab('jobs')}
                      >
                        Tất cả →
                      </button>
                    </div>

                    <div>
                      {urgentQueue.length > 0 ? (
                        urgentQueue.map((item) => (
                          <div key={item.id} className="ind-queue-row px-0">
                            <div className="ind-queue-info">
                              <div className="ind-queue-title d-flex align-items-center gap-2" title={item.title}>
                                <span className="text-truncate">{item.title}</span>
                                {item.kind === 'job' && item.raw?.aiRiskLevel === 'HIGH' && (
                                  <span
                                    className="flex-shrink-0 fw-bold"
                                    style={{
                                      fontSize: '10.5px',
                                      padding: '1px 6px',
                                      borderRadius: '4px',
                                      background: '#fef2f2',
                                      border: '1px solid #fecaca',
                                      color: '#b91c1c',
                                    }}
                                  >
                                    AI: Nguy cơ cao
                                  </span>
                                )}
                              </div>
                              <div className="ind-queue-meta" title={item.subtitle}>
                                {item.subtitle}
                              </div>
                            </div>
                            <div className="d-flex align-items-center gap-1 flex-shrink-0">
                              <button
                                type="button"
                                className="ind-btn"
                                style={{
                                  height: '28px',
                                  padding: '0 10px',
                                  fontSize: '12px',
                                  background: item.kind === 'report' ? '#ea580c' : '#15803d',
                                  border: `1px solid ${item.kind === 'report' ? '#ea580c' : '#15803d'}`,
                                  color: '#ffffff',
                                }}
                                onClick={() =>
                                  item.kind === 'report' ? openReportModal(item) : handleQuickApproveOverview(item)
                                }
                              >
                                {item.kind === 'report' ? 'Xử lý' : 'Duyệt'}
                              </button>
                              {item.viewUrl ? (
                                <Link
                                  to={item.viewUrl}
                                  target="_blank"
                                  className="ind-btn ind-btn-outline"
                                  style={{ height: '28px', padding: '0 10px', fontSize: '12px' }}
                                >
                                  Xem
                                </Link>
                              ) : (
                                <button
                                  type="button"
                                  className="ind-btn ind-btn-outline"
                                  style={{ height: '28px', padding: '0 10px', fontSize: '12px' }}
                                  onClick={() => {
                                    setTab(item.tab);
                                    if (item.kind === 'report') setModerationFilter('reports');
                                  }}
                                >
                                  Xem
                                </button>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        records.jobs.slice(0, 4).map((job) => {
                          const rawJobId = job.raw?.id || job.id.replace(/^job-/, '');
                          return (
                            <div key={job.id} className="ind-queue-row px-0">
                              <div className="ind-queue-info">
                                <div className="ind-queue-title" title={job.primary}>
                                  {job.primary}
                                </div>
                                <div className="ind-queue-meta" title={job.secondary}>
                                  {job.secondary} · {job.date}
                                </div>
                              </div>
                              <div className="d-flex align-items-center gap-2 flex-shrink-0">
                                <span className="ind-status-pill" style={{ padding: '3px 9px', fontSize: '11.5px' }}>
                                  <span className="ind-dot is-green" />
                                  <span>{job.status}</span>
                                </span>
                                <Link
                                  to={`/jobs/${rawJobId}`}
                                  target="_blank"
                                  className="ind-btn ind-btn-outline"
                                  style={{ height: '28px', padding: '0 10px', fontSize: '12px' }}
                                >
                                  Xem
                                </Link>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Doanh nghiệp nổi bật */}
                <div className="ind-analytics-box mt-3">
                  <div className="ind-analytics-head mb-3">
                    <div>
                      <h2 className="ind-panel-title">Doanh nghiệp nổi bật</h2>
                      <p className="ind-panel-sub">
                        Các đối tác tuyển dụng hàng đầu đã xác thực trên JobNest
                      </p>
                    </div>
                    <button
                      type="button"
                      className="ind-text-link p-0"
                      style={{ fontSize: '13.5px' }}
                      onClick={() => setTab('companies')}
                    >
                      Quản lý {records.companies.length} công ty →
                    </button>
                  </div>

                  <div className="ind-company-grid p-0">
                    {featuredCompanies.map((co) => {
                      const rawCoId = co.raw?.id || co.id.replace(/^co-/, '');
                      const logoSrc = resolveCompanyLogo(
                        co.raw || { name: co.primary, logo: co.logo, logoUrl: co.logoUrl }
                      );
                      const openCount =
                        jobCountByCompanyName.get(String(co.primary || '').trim().toLowerCase()) || 0;
                      const isVerified = co.status === 'Đã xác minh';
                      return (
                        <Link
                          key={co.id}
                          to={`/companies?id=${rawCoId}`}
                          target="_blank"
                          className="ind-company-tile"
                        >
                          {logoSrc ? (
                            <img
                              src={logoSrc}
                              alt={co.primary}
                              className="ind-company-logo"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                          ) : (
                            <div
                              className="ind-company-logo d-flex align-items-center justify-content-center fw-bold"
                              style={{ background: '#fff7ed', color: '#ea580c' }}
                            >
                              {(co.primary || 'C').charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div className="d-flex align-items-start justify-content-between gap-2">
                              <span className="ind-company-name" title={co.primary}>
                                {co.primary}
                              </span>
                              {isVerified && (
                                <span
                                  className="d-inline-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                                  style={{ width: '15px', height: '15px', marginTop: '2px', background: '#ecfdf5', color: '#15803d' }}
                                  title="Đã xác thực"
                                >
                                  <LuCheck size={10} />
                                </span>
                              )}
                            </div>
                            <div className="ind-company-sub">
                              {openCount} việc làm đang tuyển
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* DEDICATED MODERATION SECTION */}
          {section === 'moderation' && (
            <div>
              {/* Secondary Filter Sub-Tabs */}
              <div className="ind-status-tabs" role="tablist">
                <button
                  type="button"
                  className={`ind-status-tab ${moderationFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setModerationFilter('all')}
                >
                  Tất cả · {moderationQueue.length}
                </button>
                <span className="ind-status-sep" aria-hidden="true" />
                <button
                  type="button"
                  className={`ind-status-tab ${moderationFilter === 'jobs' ? 'active' : ''}`}
                  onClick={() => setModerationFilter('jobs')}
                >
                  Tin chờ duyệt · {pendingJobsCount}
                </button>
                <span className="ind-status-sep" aria-hidden="true" />
                <button
                  type="button"
                  className={`ind-status-tab ${moderationFilter === 'companies' ? 'active' : ''}`}
                  onClick={() => setModerationFilter('companies')}
                >
                  DN chờ xác minh · {pendingCompaniesCount}
                </button>
                <span className="ind-status-sep" aria-hidden="true" />
                <button
                  type="button"
                  className={`ind-status-tab ${moderationFilter === 'reports' ? 'active' : ''}`}
                  onClick={() => setModerationFilter('reports')}
                >
                  Báo cáo vi phạm · {records.reports.length}
                </button>
              </div>

              {/* Borderless Pill Filter Bar + Inline Result Count */}
              <div className="ind-filter-bar">
                <div className="ind-filter-group">
                  <div className="ind-search-pill" style={{ minWidth: '280px' }}>
                    <LuSearch size={15} className="text-muted flex-shrink-0" />
                    <input
                      type="text"
                      placeholder="Tìm tin chờ duyệt, doanh nghiệp, báo cáo..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    {search && (
                      <button
                        type="button"
                        className="border-0 bg-transparent text-muted p-0 d-inline-flex"
                        onClick={() => setSearch('')}
                        aria-label="Xóa tìm kiếm"
                      >
                        <LuX size={14} />
                      </button>
                    )}
                  </div>
                  <span className="small text-muted">
                    <strong className="text-dark">{filteredModerationQueue.length}</strong> /{' '}
                    {moderationFilter === 'reports' ? records.reports.length : moderationQueue.length}{' '}
                    {moderationFilter === 'reports' ? 'báo cáo' : 'mục chờ duyệt'}
                  </span>
                </div>
              </div>

              {/* Error Alert Banner */}
              {errorNotice && (
                <div
                  className="alert alert-danger d-flex align-items-center justify-content-between gap-2 py-2 px-3 mb-3"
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
                <div className="jn-alert-notice mb-3" role="status">
                  {notice}
                </div>
              )}

              {filteredModerationQueue.length === 0 ? (
                <div className="ind-empty-state">
                  <div className="ind-empty-title">
                    {loading
                      ? 'Đang tải hàng đợi kiểm duyệt...'
                      : moderationFilter === 'reports' && records.reports.length === 0
                      ? 'Chưa có báo cáo vi phạm nào'
                      : moderationQueue.length === 0
                      ? 'Hàng đợi kiểm duyệt đã sạch'
                      : 'Không tìm thấy mục phù hợp'}
                  </div>
                  <p className="ind-empty-desc">
                    {loading
                      ? 'Vui lòng chờ trong giây lát khi hệ thống đồng bộ bản ghi mới nhất.'
                      : moderationFilter === 'reports' && records.reports.length === 0
                      ? 'Khi ứng viên hoặc người dùng báo cáo tin tuyển dụng vi phạm, báo cáo sẽ xuất hiện tại đây.'
                      : moderationQueue.length === 0
                      ? 'Hiện chưa có tin tuyển dụng, doanh nghiệp mới hoặc báo cáo vi phạm nào đang chờ xử lý.'
                      : 'Thử thay đổi bộ lọc loại kiểm duyệt hoặc xóa từ khóa tìm kiếm.'}
                  </p>
                  {!loading && moderationQueue.length === 0 && moderationFilter !== 'reports' && (
                    <div className="d-flex flex-wrap justify-content-center gap-2 mt-2">
                      <button type="button" className="ind-btn ind-btn-outline" onClick={() => setTab('jobs')}>
                        Xem tất cả Tin tuyển dụng
                      </button>
                      <button type="button" className="ind-btn ind-btn-outline" onClick={() => setTab('companies')}>
                        Xem Doanh nghiệp
                      </button>
                      {records.reports.length > 0 && (
                        <button
                          type="button"
                          className="ind-btn ind-btn-outline"
                          onClick={() => setModerationFilter('reports')}
                        >
                          Xem lịch sử Báo cáo ({records.reports.length})
                        </button>
                      )}
                    </div>
                  )}
                  {!loading && (moderationFilter !== 'all' || search) && (
                    <button
                      type="button"
                      className="ind-btn ind-btn-outline"
                      onClick={() => {
                        setModerationFilter('all');
                        setSearch('');
                      }}
                    >
                      Đặt lại bộ lọc
                    </button>
                  )}
                </div>
              ) : (
                <div className="ind-fullbleed-table-wrap">
                  <table className="ind-table">
                    <thead>
                      <tr>
                        <th>Nội dung cần duyệt</th>
                        <th>Phân loại</th>
                        <th>Ngày gửi</th>
                        <th>Trạng thái</th>
                        <th className="text-end">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredModerationQueue.map((item) => {
                        const isReport = item.kind === 'report';
                        const isReportOpen = item.status !== 'Đã xử lý' && item.status !== 'Bác bỏ';
                        const linkedJob = isReport ? getLinkedJobForReport(item) : null;
                        const approveLabel =
                          item.kind === 'job'
                            ? 'Duyệt'
                            : 'Xác minh';
                        const rejectLabel =
                          item.kind === 'job'
                            ? 'Từ chối'
                            : 'Tạm khóa';
                        return (
                          <tr key={item.id}>
                            <td>
                              {isReport ? (
                                <div>
                                  <div className="d-flex align-items-center gap-2 flex-wrap">
                                    <span className="fw-semibold text-dark text-truncate" style={{ maxWidth: '340px' }}>
                                      {item.raw?.targetTitle || item.title}
                                    </span>
                                    {linkedJob && (
                                      <span
                                        className="ind-status-pill"
                                        style={{ padding: '2px 8px', fontSize: '11px' }}
                                        title={`Trạng thái bài đăng bị báo cáo: ${linkedJob.status}`}
                                      >
                                        <span
                                          className={`ind-dot ${
                                            linkedJob.status === 'Đang tuyển'
                                              ? 'is-amber'
                                              : linkedJob.status === 'Từ chối'
                                              ? 'is-red'
                                              : 'is-gray'
                                          }`}
                                        />
                                        <span>Tin: {linkedJob.status}</span>
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-muted small text-truncate" style={{ maxWidth: '380px' }}>
                                    <strong style={{ color: '#b91c1c' }}>{item.raw?.reasonLabel || item.title}</strong> · {item.subtitle}
                                  </div>
                                  {item.raw?.description && (
                                    <div className="text-muted text-truncate" style={{ fontSize: '11.5px', maxWidth: '380px' }}>
                                      “{item.raw.description}”
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <>
                                  <div className="fw-semibold text-dark text-truncate" style={{ maxWidth: '360px' }}>
                                    {item.title}
                                  </div>
                                  <div className="text-muted small text-truncate" style={{ maxWidth: '360px' }}>
                                    {item.subtitle}
                                  </div>
                                  {item.kind === 'job' && renderAiRiskInline(item.raw)}
                                </>
                              )}
                            </td>
                            <td>
                              <div className="fw-medium text-dark" style={{ fontSize: '13px' }}>
                                {item.typeLabel}
                              </div>
                              <div className="text-muted text-truncate" style={{ fontSize: '12px', maxWidth: '220px' }}>
                                {item.category}
                              </div>
                            </td>
                            <td className="text-muted">{item.date}</td>
                            <td>
                              {isReport ? (
                                <select
                                  className={`sg-status-select ${getStatusSelectTone(item.status)}`}
                                  value={statusLabelToCode('reports', item.status)}
                                  onChange={(e) => handleReportStatusChange(item, e.target.value)}
                                  aria-label={`Trạng thái ${item.title}`}
                                >
                                  {(SECTION_STATUS_OPTIONS.reports || []).map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className={getStatusBadgeClass(item.status)}>{item.status}</span>
                              )}
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex align-items-center gap-1">
                                {isReport ? (
                                  isReportOpen ? (
                                    <>
                                      <button
                                        type="button"
                                        className="ind-btn"
                                        style={{
                                          height: '28px',
                                          padding: '0 11px',
                                          fontSize: '12px',
                                          background: '#ea580c',
                                          border: '1px solid #ea580c',
                                          color: '#ffffff',
                                        }}
                                        onClick={() => openReportModal(item)}
                                      >
                                        Xử lý vi phạm
                                      </button>
                                      <button
                                        type="button"
                                        className="ind-btn ind-btn-outline"
                                        style={{
                                          height: '28px',
                                          padding: '0 10px',
                                          fontSize: '12px',
                                          color: '#595959',
                                        }}
                                        onClick={() => handleModerationReject(item)}
                                      >
                                        Bác bỏ
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      className="ind-btn ind-btn-outline"
                                      style={{ height: '28px', padding: '0 10px', fontSize: '12px' }}
                                      onClick={() => openReportModal(item)}
                                    >
                                      Xem chi tiết
                                    </button>
                                  )
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      className="ind-btn"
                                      style={{
                                        height: '28px',
                                        padding: '0 10px',
                                        fontSize: '12px',
                                        background: '#15803d',
                                        border: '1px solid #15803d',
                                        color: '#ffffff',
                                      }}
                                      onClick={() => handleQuickApproveOverview(item)}
                                    >
                                      {approveLabel}
                                    </button>
                                    <button
                                      type="button"
                                      className="ind-btn ind-btn-outline"
                                      style={{
                                        height: '28px',
                                        padding: '0 10px',
                                        fontSize: '12px',
                                        color: '#b91c1c',
                                      }}
                                      onClick={() => handleModerationReject(item)}
                                    >
                                      {rejectLabel}
                                    </button>
                                  </>
                                )}
                                {!isReport && item.kind === 'job' && (
                                  <button
                                    type="button"
                                    className="ind-btn ind-btn-outline"
                                    style={{ height: '28px', padding: '0 9px', fontSize: '12px' }}
                                    disabled={scanningJobId === String(item.rawId)}
                                    onClick={() => handleAiScanJob(item.rawId, item.title)}
                                    title="Dùng AI quét lại từ khóa & nội dung bài đăng"
                                  >
                                    <LuSparkles size={12} />
                                    <span>{scanningJobId === String(item.rawId) ? 'Đang quét...' : 'AI Quét'}</span>
                                  </button>
                                )}
                                {!isReport && item.viewUrl && (
                                  <Link
                                    to={item.viewUrl}
                                    target="_blank"
                                    className="ind-btn ind-btn-outline"
                                    style={{ height: '28px', padding: '0 10px', fontSize: '12px' }}
                                  >
                                    Xem
                                  </Link>
                                )}
                                {isReport && (
                                  <button
                                    type="button"
                                    className="jn-btn-icon text-danger"
                                    title="Xóa báo cáo này"
                                    onClick={() => handleDeleteReportFromModeration(item)}
                                  >
                                    <LuTrash2 />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* MANAGEMENT SECTION (Jobs, Companies, Users, Reports) */}
          {section !== 'overview' && section !== 'moderation' && section !== 'trash' && (
            <div>
              {/* Secondary Status Pipeline Sub-Tabs (Exact Indeed Pattern: Label · count) */}
              <div className="ind-status-tabs" role="tablist">
                <button
                  type="button"
                  className={`ind-status-tab ${statusFilter === 'all' ? 'active' : ''}`}
                  onClick={() => {
                    setStatusFilter('all');
                    setPage(1);
                  }}
                >
                  Tất cả · {currentRecords.length}
                </button>
                <span className="ind-status-sep" aria-hidden="true" />
                <button
                  type="button"
                  className={`ind-status-tab ${statusFilter === 'pending' ? 'active' : ''}`}
                  onClick={() => {
                    setStatusFilter('pending');
                    setPage(1);
                  }}
                >
                  Cần xử lý · {currentPendingCount}
                </button>
                {sectionStatusOpts.length > 0 && (
                  <>
                    <span className="ind-status-sep" aria-hidden="true" />
                    {sectionStatusOpts.map((opt) => {
                      const optCount = currentRecords.filter((r) => r.status === opt.label).length;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          className={`ind-status-tab ${statusFilter === opt.label ? 'active' : ''}`}
                          onClick={() => {
                            setStatusFilter(opt.label);
                            setPage(1);
                          }}
                        >
                          {opt.label} · {optCount}
                        </button>
                      );
                    })}
                  </>
                )}
              </div>

              {/* Borderless Pill Filter Bar + Inline Result Count */}
              <div className="ind-filter-bar">
                <div className="ind-filter-group">
                  <div className="ind-search-pill" style={{ minWidth: '280px' }}>
                    <LuSearch size={15} className="text-muted flex-shrink-0" />
                    <input
                      type="text"
                      placeholder={`Tìm ${copy.singular} theo tên, danh mục...`}
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                    />
                    {search && (
                      <button
                        type="button"
                        className="border-0 bg-transparent text-muted p-0 d-inline-flex"
                        onClick={() => {
                          setSearch('');
                          setPage(1);
                        }}
                        aria-label="Xóa tìm kiếm"
                      >
                        <LuX size={14} />
                      </button>
                    )}
                  </div>
                  <span className="small text-muted">
                    <strong className="text-dark">{filteredRecords.length}</strong> / {currentRecords.length} {copy.singular}
                  </span>
                </div>
              </div>

              {/* Error Alert Banner (explicit BE error display) */}
              {errorNotice && (
                <div
                  className="alert alert-danger d-flex align-items-center justify-content-between gap-2 py-2 px-3 mb-3"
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
                <div className="jn-alert-notice mb-3" role="status">
                  {notice}
                </div>
              )}

              {/* Inline Add Company + Provision Employer Account Form */}
              {showCreate && (
                <div className="ind-form-section mb-3">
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
                      <button type="submit" className="ind-btn ind-btn-primary w-100 justify-content-center">
                        Tạo
                      </button>
                    </div>
                    <div className="col-12">
                      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-1">
                        <label className="form-label small fw-bold text-dark mb-0">
                          Thẻ kỹ năng / Lĩnh vực nổi bật (hiển thị trên trang Công ty)
                        </label>
                        <div className="d-flex align-items-center flex-wrap gap-1">
                          {[
                            { label: 'IT & AI', val: 'ReactJS, Java, Spring Boot, AI, Cloud' },
                            { label: 'Tài chính - NH', val: 'Tài chính, Thẻ tín dụng, Bán lẻ, CSKH, Đàm phán' },
                            { label: 'Bán lẻ & CSKH', val: 'Bán lẻ, CSKH, Đàm phán, Quản lý bán hàng, FMCG' },
                            { label: 'Bất động sản', val: 'Bất động sản, Tư vấn KH, Kinh doanh, Đàm phán, B2C' },
                          ].map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              className="btn btn-sm py-0 px-2"
                              style={{
                                fontSize: '11px',
                                borderRadius: '999px',
                                border: '1px solid #fed7aa',
                                background: '#fff7ed',
                                color: '#c2410c',
                                fontWeight: 600,
                              }}
                              onClick={() => setNewSkills(preset.val)}
                            >
                              + {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="VD: Tài chính, Thẻ tín dụng, Bán lẻ, CSKH, Đàm phán (cách nhau bằng dấu phẩy)"
                        value={newSkills}
                        onChange={(e) => setNewSkills(e.target.value)}
                      />
                    </div>
                    <div className="col-12 mt-1 d-flex align-items-center justify-content-between flex-wrap gap-2">
                      <span className="text-muted" style={{ fontSize: '12px' }}>
                        Nhập <strong>Tài khoản NTD &amp; Mật khẩu</strong> để công ty tự đăng nhập sửa Ảnh bìa, Logo, Tools và đăng tin tuyển dụng riêng.
                      </span>
                      <button
                        type="button"
                        className="ind-text-link ind-text-link--muted p-0"
                        style={{ fontSize: '12.5px' }}
                        onClick={() => setShowCreate(false)}
                      >
                        Đóng form
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Full-Bleed Flat Table on Pure White Canvas (Exact Indeed Pattern) */}
              {filteredRecords.length === 0 ? (
                <div className="ind-empty-state">
                  <div className="ind-empty-title">
                    {loading ? 'Đang tải dữ liệu từ máy chủ...' : `Không tìm thấy ${copy.singular} nào`}
                  </div>
                  <p className="ind-empty-desc">
                    {loading
                      ? 'Vui lòng chờ trong giây lát khi hệ thống đồng bộ bản ghi mới nhất.'
                      : 'Thử thay đổi bộ lọc trạng thái hoặc xóa từ khóa tìm kiếm để xem toàn bộ danh sách.'}
                  </p>
                  {!loading && (statusFilter !== 'all' || search) && (
                    <button
                      type="button"
                      className="ind-btn ind-btn-outline"
                      onClick={() => {
                        setStatusFilter('all');
                        setSearch('');
                        setPage(1);
                      }}
                    >
                      Đặt lại bộ lọc
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="ind-fullbleed-table-wrap">
                    <table className="ind-table">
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
                          <React.Fragment key={record.id}>
                            <tr>
                              <td>
                                <div className="fw-semibold text-dark text-truncate" style={{ maxWidth: '340px' }}>
                                  {record.primary}
                                </div>
                                <div className="text-muted small text-truncate" style={{ maxWidth: '340px' }}>
                                  {record.secondary}
                                </div>
                                {section === 'jobs' && renderAiRiskInline(record.raw)}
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
                                <div className="d-inline-flex gap-1 align-items-center">
                                  {section === 'jobs' && (
                                    <button
                                      type="button"
                                      className="ind-btn ind-btn-outline ind-btn-sm"
                                      disabled={scanningJobId === String(record.raw?.id || record.id.replace(/^job-/, ''))}
                                      onClick={() =>
                                        handleAiScanJob(
                                          record.raw?.id || record.id.replace(/^job-/, ''),
                                          record.primary
                                        )
                                      }
                                      title="Chạy AI phân tích từ khóa & nội dung"
                                    >
                                      <LuSparkles size={12} />
                                      <span>
                                        {scanningJobId === String(record.raw?.id || record.id.replace(/^job-/, ''))
                                          ? 'Đang quét...'
                                          : 'AI Quét'}
                                      </span>
                                    </button>
                                  )}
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
                            {section === 'jobs' && record.status === 'Từ chối' && record.raw?.rejectionReason && (
                              <tr>
                                <td colSpan={5} style={{ paddingTop: '4px', paddingBottom: '12px' }}>
                                  <div className="ind-row-warning-strip">
                                    <span>
                                      <strong>Lý do từ chối:</strong> {record.raw.rejectionReason}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Flat Pagination Row */}
                  <div className="d-flex align-items-center justify-content-between pt-3 small text-muted">
                    <span>
                      Hiển thị {filteredRecords.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredRecords.length)} trên {filteredRecords.length} kết quả
                    </span>
                    <div className="d-flex align-items-center gap-2">
                      <button
                        type="button"
                        className="ind-btn ind-btn-outline"
                        style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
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
                        className="ind-btn ind-btn-outline"
                        style={{ height: '30px', padding: '0 10px', fontSize: '12px' }}
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Sau
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </main>

        {/* Minimal Indeed-style Bottom Footer */}
        <footer className="ind-footer">
          <span>© 2026 JobNest · Trung tâm Quản trị</span>
          <div className="ind-footer-links">
            <Link to="/jobs">Sàn việc làm</Link>
            <Link to="/companies">Doanh nghiệp</Link>
            <Link to="/about">Về JobNest</Link>
            <Link to="/support">Hỗ trợ</Link>
          </div>
        </footer>
      </div>

      {/* Modal nhập lý do từ chối tin tuyển dụng */}
      {rejectModal.show && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          style={{ background: 'rgba(15, 23, 42, 0.55)', zIndex: 2000 }}
        >
          <div className="bg-white rounded-3 shadow-lg p-4 w-100" style={{ maxWidth: '480px', border: '1px solid #d4d2d0' }}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <div>
                <h5 className="fw-bold text-dark mb-1">Từ chối tin tuyển dụng</h5>
                <div className="small text-muted">{rejectModal.title}</div>
              </div>
              <button
                type="button"
                className="btn-close"
                aria-label="Đóng"
                onClick={() => setRejectModal({ show: false, id: '', rawId: '', title: '', reason: '' })}
              />
            </div>
            <form onSubmit={handleConfirmRejectJob}>
              <div className="mb-3 mt-3">
                <label className="form-label small fw-semibold text-dark">
                  Lý do từ chối (sẽ gửi thông báo trực tiếp tới Nhà tuyển dụng) *
                </label>
                <textarea
                  className="form-control"
                  rows={3}
                  required
                  autoFocus
                  placeholder="VD: Thiếu mô tả công việc chi tiết, mức lương chưa rõ ràng hoặc nội dung vi phạm chính sách..."
                  value={rejectModal.reason}
                  onChange={(e) => setRejectModal((prev) => ({ ...prev, reason: e.target.value }))}
                />
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="ind-btn ind-btn-outline"
                  onClick={() => setRejectModal({ show: false, id: '', rawId: '', title: '', reason: '' })}
                >
                  Hủy bỏ
                </button>
                <button type="submit" className="btn btn-danger fw-semibold px-3" style={{ borderRadius: '8px' }}>
                  Xác nhận từ chối
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Chi tiết & Xử lý báo cáo vi phạm */}
      {reportModal.show && reportModal.item && (() => {
        const repItem = reportModal.item;
        const raw = repItem.raw || {};
        const linkedJob = getLinkedJobForReport(repItem);
        const isReportOpen = repItem.status !== 'Đã xử lý' && repItem.status !== 'Bác bỏ';
        const isJobAlreadyRejected = linkedJob?.status === 'Từ chối';

        return (
          <div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style={{ background: 'rgba(15, 23, 42, 0.55)', zIndex: 2000 }}
          >
            <div
              className="bg-white rounded-3 shadow-lg p-4 w-100"
              style={{ maxWidth: '580px', border: '1px solid #d4d2d0', maxHeight: '90vh', overflowY: 'auto' }}
            >
              <div className="d-flex justify-content-between align-items-start gap-3 mb-3">
                <div>
                  <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                    <span className="ind-role-tag">Báo cáo #{repItem.rawId}</span>
                    <span className="ind-status-pill" style={{ padding: '2px 9px', fontSize: '11.5px' }}>
                      <span
                        className={`ind-dot ${
                          repItem.status === 'Đã xử lý'
                            ? 'is-green'
                            : repItem.status === 'Bác bỏ'
                            ? 'is-gray'
                            : repItem.status === 'Đang xử lý'
                            ? 'is-orange'
                            : 'is-amber'
                        }`}
                      />
                      <span>Trạng thái: {repItem.status}</span>
                    </span>
                    <span className="small text-muted">{repItem.date}</span>
                  </div>
                  <h5 className="fw-bold text-dark mb-0" style={{ fontSize: '17px' }}>
                    {raw.targetTitle || repItem.title}
                  </h5>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Đóng"
                  disabled={reportModal.submitting}
                  onClick={() => setReportModal({ show: false, item: null, adminNote: '', submitting: false })}
                />
              </div>

              {/* Thông tin bài đăng bị báo cáo */}
              <div
                className="p-3 mb-3"
                style={{ background: '#faf9f8', border: '1px solid #e4e2e0', borderRadius: '8px' }}
              >
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                  <div>
                    <div className="small text-muted">Doanh nghiệp / Đối tượng</div>
                    <div className="fw-semibold text-dark" style={{ fontSize: '13.5px' }}>
                      {raw.companyName || repItem.category}
                    </div>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    {linkedJob && (
                      <span className="ind-status-pill" style={{ padding: '3px 9px', fontSize: '11.5px' }}>
                        <span
                          className={`ind-dot ${
                            linkedJob.status === 'Đang tuyển'
                              ? 'is-amber'
                              : linkedJob.status === 'Từ chối'
                              ? 'is-red'
                              : 'is-gray'
                          }`}
                        />
                        <span>Tin hiện tại: {linkedJob.status}</span>
                      </span>
                    )}
                    {raw.targetType === 'JOB' && raw.targetId && (
                      <>
                        <button
                          type="button"
                          className="ind-btn ind-btn-outline ind-btn-sm"
                          disabled={scanningJobId === String(raw.targetId)}
                          onClick={() => handleAiScanJob(raw.targetId, raw.targetTitle || repItem.title)}
                        >
                          <LuSparkles size={12} />
                          <span>{scanningJobId === String(raw.targetId) ? 'Đang quét...' : 'Chạy AI phân tích'}</span>
                        </button>
                        <Link
                          to={`/jobs/${raw.targetId}`}
                          target="_blank"
                          className="ind-btn ind-btn-outline ind-btn-sm"
                        >
                          <span>Mở bài đăng</span>
                          <LuExternalLink size={12} />
                        </Link>
                      </>
                    )}
                  </div>
                </div>
                {linkedJob?.raw && renderAiRiskInline(linkedJob.raw)}
              </div>

              {/* Nội dung tố cáo chi tiết */}
              <div
                className="p-3 mb-3"
                style={{ background: '#ffffff', border: '1px solid #e4e2e0', borderRadius: '8px' }}
              >
                <div className="small text-muted mb-1">
                  Nhóm vi phạm: <strong style={{ color: '#b91c1c' }}>{raw.reasonLabel || repItem.title}</strong>
                  {raw.reasonId ? ` (${raw.reasonId})` : ''}
                </div>
                <div className="small text-muted mb-2">
                  Người báo cáo: <strong className="text-dark">{raw.reporterName || raw.reporterUsername || 'Ẩn danh'}</strong>
                  {raw.reporterUsername ? ` (@${raw.reporterUsername})` : ''}
                </div>
                <div className="small fw-semibold text-dark mb-1">Mô tả chi tiết từ người báo cáo:</div>
                <div
                  className="small text-dark p-2"
                  style={{ background: '#f8f7f6', borderRadius: '6px', whiteSpace: 'pre-wrap' }}
                >
                  {raw.description || 'Không có mô tả bổ sung.'}
                </div>
              </div>

              {/* Ghi chú xử lý của Admin */}
              <div className="mb-3">
                <label className="ind-label">
                  Ghi chú xử lý của Quản trị viên / Lý do gửi về Nhà tuyển dụng
                </label>
                <textarea
                  className="ind-textarea"
                  rows={3}
                  disabled={!isReportOpen || reportModal.submitting}
                  placeholder="Nhập lý do xử lý hoặc kết quả kiểm tra bài đăng..."
                  value={reportModal.adminNote}
                  onChange={(e) => setReportModal((prev) => ({ ...prev, adminNote: e.target.value }))}
                />
              </div>

              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pt-2" style={{ borderTop: '1px solid #efeeec' }}>
                <button
                  type="button"
                  className="ind-btn ind-btn-outline"
                  disabled={reportModal.submitting}
                  onClick={() => setReportModal({ show: false, item: null, adminNote: '', submitting: false })}
                >
                  Đóng
                </button>

                {isReportOpen && (
                  <div className="d-flex flex-wrap gap-2">
                    {repItem.status === 'Mới' && (
                      <button
                        type="button"
                        className="ind-btn ind-btn-outline"
                        disabled={reportModal.submitting}
                        onClick={() => handleResolveReportAction('MARK_REVIEWING')}
                      >
                        Chuyển Đang xử lý
                      </button>
                    )}
                    <button
                      type="button"
                      className="ind-btn ind-btn-outline"
                      disabled={reportModal.submitting}
                      onClick={() => handleResolveReportAction('DISMISS_REPORT')}
                    >
                      Bác bỏ báo cáo
                    </button>
                    <button
                      type="button"
                      className="ind-btn"
                      style={{
                        background: isJobAlreadyRejected ? '#ea580c' : '#b91c1c',
                        border: `1px solid ${isJobAlreadyRejected ? '#ea580c' : '#b91c1c'}`,
                        color: '#ffffff',
                      }}
                      disabled={reportModal.submitting}
                      onClick={() => handleResolveReportAction('REJECT_JOB_AND_RESOLVE')}
                    >
                      {reportModal.submitting
                        ? 'Đang xử lý...'
                        : isJobAlreadyRejected
                        ? 'Xác nhận hoàn tất xử lý'
                        : 'Từ chối tin & Đóng báo cáo'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Cảnh báo AI trước khi Admin bấm Duyệt tin có rủi ro */}
      {aiApproveWarnModal.show && aiApproveWarnModal.item && (() => {
        const warnItem = aiApproveWarnModal.item;
        const raw = warnItem.raw || {};
        const isHigh = raw.aiRiskLevel === 'HIGH';
        const score = raw.aiRiskScore ?? 0;

        return (
          <div
            className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style={{ background: 'rgba(15, 23, 42, 0.58)', zIndex: 2010 }}
          >
            <div
              className="bg-white rounded-3 shadow-lg p-4 w-100"
              style={{ maxWidth: '520px', border: `1.5px solid ${isHigh ? '#fca5a5' : '#fcd34d'}` }}
            >
              <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
                <div>
                  <span
                    className="d-inline-flex align-items-center gap-1 fw-bold mb-2"
                    style={{
                      fontSize: '11.5px',
                      padding: '3px 9px',
                      borderRadius: '6px',
                      background: isHigh ? '#fef2f2' : '#fffbeb',
                      border: `1px solid ${isHigh ? '#fecaca' : '#fde68a'}`,
                      color: isHigh ? '#b91c1c' : '#b45309',
                    }}
                  >
                    <LuSparkles size={12} />
                    <span>
                      {isHigh ? `AI CẢNH BÁO RỦI RO CAO (${score}/100)` : `AI CẦN XEM XÉT KỸ (${score}/100)`}
                    </span>
                  </span>
                  <h5 className="fw-bold text-dark mb-1" style={{ fontSize: '17px' }}>
                    Tin tuyển dụng có dấu hiệu vi phạm trước khi duyệt
                  </h5>
                  <div className="small text-muted">{warnItem.title}</div>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Đóng"
                  disabled={aiApproveWarnModal.submitting}
                  onClick={() => setAiApproveWarnModal({ show: false, item: null, mode: 'moderation', submitting: false })}
                />
              </div>

              <div
                className="p-3 mb-3"
                style={{
                  background: isHigh ? '#fef2f2' : '#fffbeb',
                  border: `1px solid ${isHigh ? '#fecaca' : '#fde68a'}`,
                  borderRadius: '8px',
                  fontSize: '13px',
                }}
              >
                {raw.aiFlags && (
                  <div className="fw-semibold mb-1" style={{ color: isHigh ? '#991b1b' : '#92400e' }}>
                    Dấu hiệu phát hiện: {raw.aiFlags}
                  </div>
                )}
                <div className="text-dark">
                  {raw.aiSummary || 'AI phát hiện nội dung/từ khóa có rủi ro cao hoặc thiếu minh bạch. Bạn nên từ chối để bảo vệ ứng viên.'}
                </div>
              </div>

              <div className="d-flex justify-content-end align-items-center flex-wrap gap-2">
                <button
                  type="button"
                  className="ind-btn ind-btn-outline"
                  disabled={aiApproveWarnModal.submitting}
                  onClick={() => setAiApproveWarnModal({ show: false, item: null, mode: 'moderation', submitting: false })}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="ind-btn"
                  style={{ background: '#b91c1c', border: '1px solid #b91c1c', color: '#ffffff' }}
                  disabled={aiApproveWarnModal.submitting}
                  onClick={() => {
                    setAiApproveWarnModal({ show: false, item: null, mode: 'moderation', submitting: false });
                    setRejectModal({
                      show: true,
                      id: warnItem.id,
                      rawId: warnItem.rawId,
                      title: warnItem.title,
                      reason: buildPrefillRejectReason(raw) || 'Tin có dấu hiệu vi phạm chính sách JobNest.',
                    });
                  }}
                >
                  Từ chối tin theo gợi ý AI
                </button>
                <button
                  type="button"
                  className="ind-btn ind-btn-outline"
                  disabled={aiApproveWarnModal.submitting}
                  onClick={async () => {
                    const target = warnItem;
                    const mode = aiApproveWarnModal.mode;
                    setAiApproveWarnModal({ show: false, item: null, mode: 'moderation', submitting: false });
                    if (mode === 'table') {
                      await handleStatusChange(target.id, 'ACTIVE', true);
                    } else {
                      await handleQuickApproveOverview(target, true);
                    }
                  }}
                >
                  Vẫn xác nhận duyệt
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
