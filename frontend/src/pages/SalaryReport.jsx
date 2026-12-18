import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  Building2,
  Briefcase,
  BadgeCheck,
  Download,
  TrendingUp,
  X,
  ArrowLeft,
  SlidersHorizontal,
} from 'lucide-react';
import jobApi from '../api/jobApi.js';
import { resolveCompanyLogo } from '../utils/companyLogo.js';
import { showToast } from '../components/common/ToastHost.jsx';
import '../styles/salary-report.css';

// Bộ dữ liệu chuẩn lương IT Việt Nam 2025–2026 (đơn vị: triệu VNĐ/tháng — mức trung vị)
const SALARY_BENCHMARKS = [
  {
    id: 'cto',
    role: 'CTO / CIO / VPoE',
    group: 'Lãnh đạo & quản lý',
    salary: 101.25,
    note: 'Lãnh đạo cấp cao về chiến lược và kiến trúc công nghệ',
    keywords: ['cto', 'cio', 'vpoe', 'director', 'giám đốc'],
    tiers: { lt1: null, y1_2: null, y3_4: 82.0, y5_8: 95.5, gt8: 101.25 },
  },
  {
    id: 'tech-lead',
    role: 'Tech Lead',
    group: 'Lãnh đạo & quản lý',
    salary: 51.8,
    note: 'Dẫn dắt kỹ thuật, thiết kế hệ thống & review mã nguồn',
    keywords: ['tech lead', 'lead', 'architect', 'trưởng nhóm'],
    tiers: { lt1: null, y1_2: 36.5, y3_4: 48.8, y5_8: 56.0, gt8: 68.45 },
  },
  {
    id: 'it-manager',
    role: 'IT Manager',
    group: 'Lãnh đạo & quản lý',
    salary: 50.25,
    note: 'Quản lý vận hành hệ thống công nghệ và đội ngũ kỹ sư',
    keywords: ['it manager', 'engineering manager', 'quản lý'],
    tiers: { lt1: null, y1_2: 34.0, y3_4: 44.5, y5_8: 50.25, gt8: 62.3 },
  },
  {
    id: 'pm',
    role: 'Project Manager / Scrum Master',
    group: 'Lãnh đạo & quản lý',
    salary: 46.5,
    note: 'Điều phối tiến độ, nguồn lực và quy trình phát triển phần mềm',
    keywords: ['project manager', 'pm', 'scrum', 'quản lý dự án'],
    tiers: { lt1: 17.2, y1_2: 29.85, y3_4: 46.5, y5_8: 58.45, gt8: 68.0 },
  },
  {
    id: 'backend',
    role: 'Back-end Developer',
    group: 'Kỹ thuật phần mềm',
    salary: 38.5,
    note: 'Java Spring Boot, Node.js, Go, .NET & kiến trúc Microservices',
    keywords: ['back-end', 'backend', 'java', 'spring', 'node', 'golang', '.net', 'python'],
    tiers: { lt1: 12.4, y1_2: 25.35, y3_4: 34.1, y5_8: 43.9, gt8: 54.9 },
  },
  {
    id: 'fullstack',
    role: 'Full-stack Developer',
    group: 'Kỹ thuật phần mềm',
    salary: 37.25,
    note: 'Phát triển trọn gói giao diện Web và dịch vụ máy chủ',
    keywords: ['full-stack', 'fullstack', 'web'],
    tiers: { lt1: 10.8, y1_2: 21.35, y3_4: 34.5, y5_8: 41.8, gt8: 48.8 },
  },
  {
    id: 'mobile',
    role: 'Mobile Developer (iOS / Android)',
    group: 'Kỹ thuật phần mềm',
    salary: 36.85,
    note: 'Phát triển ứng dụng Swift, Kotlin, Flutter & React Native',
    keywords: ['mobile', 'ios', 'android', 'flutter', 'react native'],
    tiers: { lt1: 14.15, y1_2: 25.8, y3_4: 33.05, y5_8: 40.35, gt8: 47.7 },
  },
  {
    id: 'frontend',
    role: 'Front-end Developer',
    group: 'Kỹ thuật phần mềm',
    salary: 34.8,
    note: 'React, Vue, Next.js, TypeScript & tối ưu hiệu năng giao diện',
    keywords: ['front-end', 'frontend', 'react', 'vue', 'angular', 'ui'],
    tiers: { lt1: 11.5, y1_2: 21.8, y3_4: 31.8, y5_8: 41.8, gt8: 46.3 },
  },
  {
    id: 'devops',
    role: 'DevOps / Cloud Engineer',
    group: 'Kỹ thuật phần mềm',
    salary: 44.2,
    note: 'AWS, GCP, Kubernetes, CI/CD & tự động hóa hạ tầng',
    keywords: ['devops', 'cloud', 'sre', 'kubernetes', 'aws', 'docker'],
    tiers: { lt1: 15.0, y1_2: 27.5, y3_4: 40.2, y5_8: 52.0, gt8: 66.5 },
  },
  {
    id: 'embedded',
    role: 'Embedded / IoT Engineer',
    group: 'Kỹ thuật phần mềm',
    salary: 34.35,
    note: 'C/C++, Firmware, RTOS & hệ thống nhúng thiết bị thông minh',
    keywords: ['embedded', 'iot', 'firmware', 'c++', 'nhúng'],
    tiers: { lt1: 16.4, y1_2: 23.9, y3_4: 31.4, y5_8: 41.4, gt8: 58.65 },
  },
  {
    id: 'game',
    role: 'Game Developer',
    group: 'Kỹ thuật phần mềm',
    salary: 33.35,
    note: 'Lập trình game Unity, Unreal Engine & đồ họa thời gian thực',
    keywords: ['game', 'unity', 'unreal'],
    tiers: { lt1: 13.0, y1_2: 24.5, y3_4: 36.4, y5_8: 52.85, gt8: 60.0 },
  },
  {
    id: 'po-pm',
    role: 'Product Owner / Product Manager',
    group: 'Sản phẩm & dữ liệu',
    salary: 50.1,
    note: 'Định hướng lộ trình sản phẩm, tăng trưởng và trải nghiệm người dùng',
    keywords: ['product owner', 'product manager', 'sản phẩm'],
    tiers: { lt1: 18.0, y1_2: 28.3, y3_4: 44.7, y5_8: 60.4, gt8: 75.0 },
  },
  {
    id: 'ai-ml',
    role: 'AI / Machine Learning Engineer',
    group: 'Sản phẩm & dữ liệu',
    salary: 48.6,
    note: 'LLM, Computer Vision, NLP & triển khai mô hình AI sản xuất',
    keywords: ['ai', 'machine learning', 'ml', 'deep learning', 'llm', 'nlp'],
    tiers: { lt1: 17.5, y1_2: 31.0, y3_4: 45.8, y5_8: 61.5, gt8: 78.0 },
  },
  {
    id: 'data-eng',
    role: 'Data Engineer',
    group: 'Sản phẩm & dữ liệu',
    salary: 41.3,
    note: 'Xây dựng Data Pipeline, Data Warehouse & Big Data (Spark, Kafka)',
    keywords: ['data engineer', 'big data', 'etl', 'dữ liệu'],
    tiers: { lt1: 14.5, y1_2: 26.0, y3_4: 39.9, y5_8: 51.5, gt8: 63.0 },
  },
  {
    id: 'data-analyst',
    role: 'Data Analyst / BI',
    group: 'Sản phẩm & dữ liệu',
    salary: 32.6,
    note: 'SQL, Power BI, phân tích số liệu kinh doanh và tối ưu chuyển đổi',
    keywords: ['data analyst', 'bi', 'scientist', 'phân tích dữ liệu'],
    tiers: { lt1: 12.5, y1_2: 22.8, y3_4: 32.6, y5_8: 42.5, gt8: 51.0 },
  },
  {
    id: 'ba',
    role: 'Business Analyst (IT BA)',
    group: 'Sản phẩm & dữ liệu',
    salary: 30.0,
    note: 'Phân tích yêu cầu nghiệp vụ, viết đặc tả SRS & phối hợp đội Dev',
    keywords: ['business analyst', 'ba', 'nghiệp vụ'],
    tiers: { lt1: 12.2, y1_2: 18.0, y3_4: 28.5, y5_8: 37.4, gt8: 44.35 },
  },
  {
    id: 'qa-qc',
    role: 'QA / Automation Tester',
    group: 'Kiểm thử & chất lượng',
    salary: 31.2,
    note: 'Kiểm thử tự động Selenium, Playwright, API & đảm bảo chất lượng',
    keywords: ['qa', 'qc', 'automation', 'kiểm thử'],
    tiers: { lt1: 12.0, y1_2: 18.5, y3_4: 27.4, y5_8: 34.75, gt8: 42.5 },
  },
  {
    id: 'tester',
    role: 'Manual Tester',
    group: 'Kiểm thử & chất lượng',
    salary: 22.8,
    note: 'Thiết kế Testcase, kiểm thử chức năng & hồi quy sản phẩm',
    keywords: ['tester', 'test', 'manual'],
    tiers: { lt1: 10.5, y1_2: 15.2, y3_4: 21.7, y5_8: 27.3, gt8: 35.5 },
  },
  {
    id: 'erp',
    role: 'ERP Engineer / Consultant',
    group: 'Hệ thống & Hỗ trợ',
    salary: 32.2,
    note: 'Triển khai giải pháp SAP, Odoo, Oracle ERP cho doanh nghiệp',
    keywords: ['erp', 'sap', 'odoo'],
    tiers: { lt1: 14.2, y1_2: 20.1, y3_4: 29.5, y5_8: 39.6, gt8: 51.0 },
  },
  {
    id: 'it-support',
    role: 'IT Support / Helpdesk',
    group: 'Hệ thống & Hỗ trợ',
    salary: 18.5,
    note: 'Vận hành mạng nội bộ, phần cứng & hỗ trợ kỹ thuật người dùng',
    keywords: ['support', 'helpdesk', 'system admin', 'mạng'],
    tiers: { lt1: 9.0, y1_2: 12.6, y3_4: 18.7, y5_8: 24.5, gt8: 30.0 },
  },
];

const LOCATIONS = [
  { id: 'all', label: 'Toàn quốc (Việt Nam)', short: 'Toàn quốc', factor: 1.0, areaParam: 'all' },
  { id: 'hcm', label: 'TP. Hồ Chí Minh', short: 'TP. HCM', factor: 1.08, areaParam: 'ho-chi-minh' },
  { id: 'hn', label: 'Hà Nội', short: 'Hà Nội', factor: 1.03, areaParam: 'ha-noi' },
  { id: 'dn', label: 'Đà Nẵng', short: 'Đà Nẵng', factor: 0.87, areaParam: 'da-nang' },
  { id: 'other', label: 'Tỉnh thành khác / Remote', short: 'Khác / Remote', factor: 0.84, areaParam: 'all' },
];

const INDUSTRIES = [
  'Tất cả ngành nghề',
  'Kỹ thuật phần mềm',
  'Sản phẩm & dữ liệu',
  'Lãnh đạo & quản lý',
  'Kiểm thử & chất lượng',
  'Hệ thống & Hỗ trợ',
];

const POPULAR_IDS = ['backend', 'frontend', 'fullstack', 'ai-ml', 'data-eng', 'po-pm', 'qa-qc'];

const FAQS = [
  {
    q: 'Dữ liệu mức lương trên JobNest được tổng hợp từ nguồn nào?',
    a: 'Mức lương được tổng hợp kết hợp giữa bộ khảo sát thu nhập nhân sự IT Việt Nam 2025–2026 (1.839+ mẫu khảo sát ẩn danh) và dữ liệu mức lương công khai trực tiếp từ các tin tuyển dụng đang hoạt động trên cơ sở dữ liệu JobNest.',
  },
  {
    q: 'Tại sao báo cáo sử dụng mức trung vị (Median) thay vì chỉ dùng trung bình cộng?',
    a: 'Mức trung vị phản ánh đúng thu nhập phổ biến nhất trên thị trường mà không bị kéo lệch bởi một số ít vị trí siêu cao hoặc thực tập sinh. Nhờ đó, ứng viên và nhà tuyển dụng có mốc tham chiếu sát thực tế hơn khi đàm phán.',
  },
  {
    q: 'Mức lương theo năm (×13) được tính như thế nào?',
    a: 'Tại Việt Nam, đa số doanh nghiệp công nghệ áp dụng chính sách 13 tháng lương/năm (gồm tháng lương thứ 13 cuối năm). Mức lương theo giờ được quy đổi dựa trên 168 giờ làm việc tiêu chuẩn mỗi tháng để tiện so sánh.',
  },
  {
    q: 'Sự chênh lệch lương giữa TP. Hồ Chí Minh, Hà Nội và Đà Nẵng hiện ra sao?',
    a: 'TP. Hồ Chí Minh thường dẫn đầu mặt bằng lương IT (+5% đến +8% so với trung bình toàn quốc) nhờ mật độ tập đoàn đa quốc gia và công ty sản phẩm lớn; Hà Nội theo rất sát (+2% đến +4%); Đà Nẵng có mức lương dễ tiếp cận hơn nhưng chi phí sinh hoạt thấp hơn đáng kể.',
  },
  {
    q: 'Những kỹ năng nào giúp tăng thu nhập nhanh nhất trong giai đoạn 2025–2026?',
    a: 'Khả năng thiết kế kiến trúc hệ thống (System Design), Cloud/DevOps (AWS, Kubernetes), ứng dụng AI/LLM vào quy trình phát triển và ngoại ngữ (Tiếng Anh/Tiếng Nhật giao tiếp công việc) thường tạo mức chênh lệch thu nhập từ +20% đến +45%.',
  },
];

function formatNumberVN(val, digits = 1) {
  if (val == null || Number.isNaN(val)) return '—';
  return Number(val).toLocaleString('vi-VN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function formatPay(monthlyMillions, period = 'month') {
  if (monthlyMillions == null) return { value: '—', unit: '' };
  if (period === 'year') {
    return { value: `${formatNumberVN(monthlyMillions * 13, 0)} tr ₫`, unit: '/ năm (×13)' };
  }
  if (period === 'hour') {
    const vndPerHour = Math.round((monthlyMillions * 1_000_000) / 168 / 1000);
    return { value: `${vndPerHour.toLocaleString('vi-VN')}k ₫`, unit: '/ giờ' };
  }
  return { value: `${formatNumberVN(monthlyMillions, 1)} tr ₫`, unit: '/ tháng' };
}

function getMinMaxTiers(tiers, factor = 1) {
  const vals = Object.values(tiers)
    .filter((v) => typeof v === 'number' && v > 0)
    .map((v) => v * factor);
  if (!vals.length) return { min: 0, max: 0 };
  return { min: Math.min(...vals), max: Math.max(...vals) };
}

function normalizeJobSalaryMillions(job) {
  let min = Number(job?.salaryMin || 0);
  let max = Number(job?.salaryMax || 0);
  if (min > 1000) min = min / 1_000_000;
  if (max > 1000) max = max / 1_000_000;
  return { min, max };
}

export default function SalaryReport() {
  const [searchInput, setSearchInput] = useState('');
  const [selectedLocId, setSelectedLocId] = useState('all');
  const [showSuggest, setShowSuggest] = useState(false);

  const [selectedRoleId, setSelectedRoleId] = useState('backend');
  const [detailOpen, setDetailOpen] = useState(true);
  const [payPeriod, setPayPeriod] = useState('month'); // month | year | hour

  const [selectedIndustry, setSelectedIndustry] = useState('Tất cả ngành nghề');
  const [sortBy, setSortBy] = useState('salary_desc'); // salary_desc | name_asc

  // Location comparator state ("Where can you earn more?")
  const [cmpRoleId, setCmpRoleId] = useState('backend');
  const [cmpLocA, setCmpLocA] = useState('hn');
  const [cmpLocB, setCmpLocB] = useState('hcm');

  const [openFaq, setOpenFaq] = useState(0);

  // Live backend data
  const [liveStats, setLiveStats] = useState([]);
  const [liveJobs, setLiveJobs] = useState([]);

  const detailRef = useRef(null);
  const suggestRef = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([jobApi.getSalaryStats(), jobApi.getJobs({ size: 100 })]).then(
      ([statsRes, jobsRes]) => {
        if (!active) return;
        if (statsRes.status === 'fulfilled' && Array.isArray(statsRes.value)) {
          setLiveStats(statsRes.value);
        }
        if (jobsRes.status === 'fulfilled') {
          const content = Array.isArray(jobsRes.value)
            ? jobsRes.value
            : jobsRes.value?.content || [];
          setLiveJobs(content);
        }
      }
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e) => {
      if (suggestRef.current && !suggestRef.current.contains(e.target)) {
        setShowSuggest(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const currentLoc = useMemo(
    () => LOCATIONS.find((l) => l.id === selectedLocId) || LOCATIONS[0],
    [selectedLocId]
  );

  const selectedRole = useMemo(
    () => SALARY_BENCHMARKS.find((r) => r.id === selectedRoleId) || SALARY_BENCHMARKS[4],
    [selectedRoleId]
  );

  const suggestions = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) return SALARY_BENCHMARKS.slice(0, 6);
    return SALARY_BENCHMARKS.filter(
      (r) =>
        r.role.toLowerCase().includes(q) ||
        r.group.toLowerCase().includes(q) ||
        r.keywords.some((k) => k.includes(q))
    ).slice(0, 6);
  }, [searchInput]);

  // Match live jobs for a role
  const matchJobsForRole = useMemo(() => {
    return (roleObj) => {
      if (!roleObj || !liveJobs.length) return [];
      const kws = roleObj.keywords || [];
      return liveJobs.filter((j) => {
        const hay = `${j.title || ''} ${(j.skills || []).join(' ')}`.toLowerCase();
        return kws.some((k) => hay.includes(k));
      });
    };
  }, [liveJobs]);

  const matchingLiveJobsForSelected = useMemo(() => {
    const direct = matchJobsForRole(selectedRole);
    if (direct.length >= 3) return direct.slice(0, 4);
    const seen = new Set(direct.map((j) => String(j.id)));
    const fallback = liveJobs.filter((j) => !seen.has(String(j.id))).slice(0, 4 - direct.length);
    return [...direct, ...fallback];
  }, [selectedRole, matchJobsForRole, liveJobs]);

  // Filtered + sorted grid roles
  const gridRoles = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    let list = SALARY_BENCHMARKS.filter((r) => {
      const okInd = selectedIndustry === 'Tất cả ngành nghề' || r.group === selectedIndustry;
      const okQ =
        !q ||
        r.role.toLowerCase().includes(q) ||
        r.note.toLowerCase().includes(q) ||
        r.keywords.some((k) => k.includes(q));
      return okInd && okQ;
    });
    if (sortBy === 'name_asc') {
      list = [...list].sort((a, b) => a.role.localeCompare(b.role, 'vi'));
    } else {
      list = [...list].sort((a, b) => b.salary - a.salary);
    }
    return list;
  }, [selectedIndustry, searchInput, sortBy]);

  // Top-paying verified companies computed live from active jobs
  const topPayingCompanies = useMemo(() => {
    if (!liveJobs.length) return [];
    const byComp = new Map();
    liveJobs.forEach((job) => {
      const comp = job.company;
      if (!comp || !comp.name) return;
      const { min, max } = normalizeJobSalaryMillions(job);
      const mid = min > 0 && max > 0 ? (min + max) / 2 : Math.max(min, max);
      const key = String(comp.name).trim().toLowerCase();
      if (!byComp.has(key)) {
        byComp.set(key, {
          id: comp.id,
          name: comp.name,
          logo: resolveCompanyLogo(comp),
          verified: !!comp.verified,
          location: job.location || comp.location || 'Việt Nam',
          salaries: [],
          jobCount: 0,
        });
      }
      const entry = byComp.get(key);
      entry.jobCount += 1;
      if (mid > 0) entry.salaries.push(mid);
    });

    return Array.from(byComp.values())
      .filter((c) => c.salaries.length > 0)
      .map((c) => ({
        ...c,
        avgSalary: c.salaries.reduce((a, b) => a + b, 0) / c.salaries.length,
        maxSalary: Math.max(...c.salaries),
      }))
      .sort((a, b) => b.avgSalary - a.avgSalary)
      .slice(0, 6);
  }, [liveJobs]);

  const handleSelectRole = (roleObj, shouldScroll = true) => {
    setSelectedRoleId(roleObj.id);
    setDetailOpen(true);
    setShowSuggest(false);
    if (shouldScroll && detailRef.current) {
      setTimeout(() => {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 40);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setShowSuggest(false);
    const q = searchInput.trim().toLowerCase();
    if (!q) {
      setDetailOpen(true);
      detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const found = SALARY_BENCHMARKS.find(
      (r) =>
        r.role.toLowerCase().includes(q) ||
        r.keywords.some((k) => k.includes(q)) ||
        r.note.toLowerCase().includes(q)
    );
    if (found) {
      handleSelectRole(found, true);
    } else {
      showToast('info', `Đang lọc bảng lương theo từ khóa "${searchInput.trim()}"`);
    }
  };

  // Real CSV Export (UTF-8 BOM opens cleanly in Excel)
  const handleExportCsv = () => {
    const header = [
      'Chức danh',
      'Ngành nghề',
      'Trung vị (triệu VNĐ/tháng)',
      'Năm x13 (triệu VNĐ/năm)',
      '< 1 năm',
      '1-2 năm',
      '3-4 năm',
      '5-8 năm',
      '> 8 năm',
    ];
    const rows = SALARY_BENCHMARKS.map((r) => [
      `"${r.role}"`,
      `"${r.group}"`,
      r.salary.toFixed(2),
      (r.salary * 13).toFixed(1),
      r.tiers.lt1 ?? 'N/A',
      r.tiers.y1_2 ?? 'N/A',
      r.tiers.y3_4 ?? 'N/A',
      r.tiers.y5_8 ?? 'N/A',
      r.tiers.gt8 ?? 'N/A',
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'JobNest_BaoCaoLuong_IT_2025_2026.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('success', 'Đã tải xuống bảng báo cáo lương (CSV Excel).', 'XUẤT FILE');
  };

  // Computed Deep-Dive metrics for selectedRole
  const roleAdjustedAvg = selectedRole.salary * currentLoc.factor;
  const rolePayDisplay = formatPay(roleAdjustedAvg, payPeriod);
  const roleMinMax = getMinMaxTiers(selectedRole.tiers, currentLoc.factor);
  const spectrumPercent =
    roleMinMax.max > roleMinMax.min
      ? Math.min(92, Math.max(8, ((roleAdjustedAvg - roleMinMax.min) / (roleMinMax.max - roleMinMax.min)) * 100))
      : 50;

  const tierEntries = [
    { key: 'lt1', label: 'Dưới 1 năm', val: selectedRole.tiers.lt1 },
    { key: 'y1_2', label: '1 – 2 năm', val: selectedRole.tiers.y1_2 },
    { key: 'y3_4', label: '3 – 4 năm', val: selectedRole.tiers.y3_4 },
    { key: 'y5_8', label: '5 – 8 năm', val: selectedRole.tiers.y5_8 },
    { key: 'gt8', label: 'Trên 8 năm', val: selectedRole.tiers.gt8 },
  ];
  const maxTierVal = Math.max(...tierEntries.map((t) => (t.val || 0) * currentLoc.factor), 1);

  // Location comparator computation
  const cmpRole = SALARY_BENCHMARKS.find((r) => r.id === cmpRoleId) || SALARY_BENCHMARKS[4];
  const locObjA = LOCATIONS.find((l) => l.id === cmpLocA) || LOCATIONS[2];
  const locObjB = LOCATIONS.find((l) => l.id === cmpLocB) || LOCATIONS[1];
  const payA = cmpRole.salary * locObjA.factor;
  const payB = cmpRole.salary * locObjB.factor;
  const diffPct = payA > 0 ? Math.round(((payB - payA) / payA) * 100) : 0;
  const diffAnnual = Math.abs(payB - payA) * 13;

  const totalLiveJobsCount = liveJobs.length || liveStats.reduce((sum, s) => sum + (s.jobCount || 0), 0);

  return (
    <div className="sr-page">
      {/* 1. INDEED SALARIES HERO + FLOATING DUAL-INPUT SEARCH */}
      <section className="sr-hero-band">
        <div className="sr-container">
          <div className="sr-hero-card">
            <div className="sr-hero-top">
              <div className="sr-hero-copy">
                <div className="sr-hero-eyebrow">
                  <span className="sr-hero-dot" />
                  <span>JobNest Salaries · Báo cáo lương 2025–2026</span>
                </div>
                <h1 className="sr-hero-title">Khám phá mức thu nhập của bạn</h1>
                <p className="sr-hero-sub">
                  Tra cứu mức lương trung vị theo chức danh, số năm kinh nghiệm, khu vực và doanh nghiệp đang tuyển dụng tại Việt Nam.
                </p>
              </div>

              <div className="sr-hero-metrics">
                <div className="sr-hero-stat">
                  <strong>{SALARY_BENCHMARKS.length}</strong>
                  <span>Nhóm chức danh IT</span>
                </div>
                <div className="sr-hero-stat">
                  <strong>{totalLiveJobsCount > 0 ? `${totalLiveJobsCount}+` : '1.839+'}</strong>
                  <span>{totalLiveJobsCount > 0 ? 'Tin đang tuyển thực tế' : 'Mẫu khảo sát thực tế'}</span>
                </div>
              </div>
            </div>

            {/* Dual Search Box */}
            <div className="sr-search-shell" ref={suggestRef}>
              <form className="sr-search-form" onSubmit={handleSearchSubmit}>
                <div className="sr-search-field">
                  <Search size={18} className="sr-field-icon" />
                  <div className="sr-field-input-wrap">
                    <label htmlFor="sr-role-input" className="sr-field-label">
                      Chức danh / vị trí
                    </label>
                    <input
                      id="sr-role-input"
                      type="text"
                      className="sr-field-input"
                      placeholder="VD: Back-end Developer, Product Manager, AI..."
                      value={searchInput}
                      onFocus={() => setShowSuggest(true)}
                      onChange={(e) => {
                        setSearchInput(e.target.value);
                        setShowSuggest(true);
                      }}
                    />
                  </div>
                  {searchInput && (
                    <button
                      type="button"
                      className="sr-field-clear"
                      onClick={() => setSearchInput('')}
                      aria-label="Xóa từ khóa"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="sr-search-divider" aria-hidden="true" />

                <div className="sr-search-field">
                  <MapPin size={18} className="sr-field-icon" />
                  <div className="sr-field-input-wrap">
                    <label htmlFor="sr-loc-select" className="sr-field-label">
                      Khu vực
                    </label>
                    <select
                      id="sr-loc-select"
                      className="sr-field-select"
                      value={selectedLocId}
                      onChange={(e) => setSelectedLocId(e.target.value)}
                    >
                      {LOCATIONS.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button type="submit" className="sr-search-btn">
                  <Search size={16} />
                  <span>Tra cứu lương</span>
                </button>
              </form>

              {showSuggest && suggestions.length > 0 && (
                <div className="sr-suggest-menu" role="listbox">
                  {suggestions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="sr-suggest-item"
                      onClick={() => {
                        setSearchInput(item.role);
                        handleSelectRole(item, true);
                      }}
                    >
                      <div>
                        <div className="sr-suggest-role">{item.role}</div>
                        <div className="sr-suggest-group">{item.group}</div>
                      </div>
                      <span className="sr-suggest-pay">
                        {formatNumberVN(item.salary * currentLoc.factor, 1)} tr ₫/tháng
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Popular Role Pills */}
            <div className="sr-quick-row">
              <span className="sr-quick-label">Tra cứu phổ biến:</span>
              {POPULAR_IDS.map((pid) => {
                const r = SALARY_BENCHMARKS.find((x) => x.id === pid);
                if (!r) return null;
                return (
                  <button
                    key={r.id}
                    type="button"
                    className={`sr-quick-pill ${detailOpen && selectedRoleId === r.id ? 'is-active' : ''}`}
                    onClick={() => handleSelectRole(r, true)}
                  >
                    {r.role.replace(/\s*\([^)]*\)/g, '')}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 2. INDEED DEEP-DIVE ROLE SALARY OVERVIEW */}
      {detailOpen && (
        <section className="sr-deep-section" ref={detailRef}>
          <div className="sr-container">
            <div className="sr-deep-card">
              {/* Breadcrumb */}
              <div className="sr-deep-breadcrumb">
                <div className="sr-crumb-trail">
                  <span>Báo cáo lương</span>
                  <ChevronRight size={13} />
                  <span>{selectedRole.group}</span>
                  <ChevronRight size={13} />
                  <strong>{selectedRole.role}</strong>
                </div>
                <button
                  type="button"
                  className="sr-deep-close"
                  onClick={() => setDetailOpen(false)}
                >
                  <ArrowLeft size={13} />
                  <span>Thu gọn chi tiết</span>
                </button>
              </div>

              {/* Upper 2-column: Overview + Experience Progression */}
              <div className="sr-deep-main">
                <div>
                  <div className="sr-deep-kicker">
                    Mức lương trung vị tại {currentLoc.label}
                  </div>
                  <h2 className="sr-deep-role-title">{selectedRole.role}</h2>

                  <div className="sr-salary-hero-box">
                    <div className="sr-salary-top-row">
                      <span className="sr-salary-caption">Lương cơ bản trung bình</span>
                      <div className="sr-period-switch" role="group" aria-label="Đơn vị kỳ lương">
                        <button
                          type="button"
                          className={`sr-period-btn ${payPeriod === 'month' ? 'is-active' : ''}`}
                          onClick={() => setPayPeriod('month')}
                        >
                          Tháng
                        </button>
                        <button
                          type="button"
                          className={`sr-period-btn ${payPeriod === 'year' ? 'is-active' : ''}`}
                          onClick={() => setPayPeriod('year')}
                        >
                          Năm (×13)
                        </button>
                        <button
                          type="button"
                          className={`sr-period-btn ${payPeriod === 'hour' ? 'is-active' : ''}`}
                          onClick={() => setPayPeriod('hour')}
                        >
                          Giờ
                        </button>
                      </div>
                    </div>

                    <div className="sr-salary-big">
                      <strong>{rolePayDisplay.value}</strong>
                      <span>{rolePayDisplay.unit}</span>
                    </div>

                    <div className="sr-salary-meta">
                      {selectedRole.note} · Tổng hợp từ khảo sát IT 2025–2026 &amp; dữ liệu tin tuyển dụng JobNest.
                    </div>

                    {/* Low — Median — High Spectrum */}
                    <div className="sr-spectrum">
                      <div className="sr-spectrum-bar">
                        <div
                          className="sr-spectrum-pin"
                          style={{ left: `${spectrumPercent}%` }}
                          title={`Trung vị: ${rolePayDisplay.value}`}
                        />
                      </div>
                      <div className="sr-spectrum-labels">
                        <div>
                          <span>Thấp nhất</span>
                          <strong>{formatPay(roleMinMax.min, payPeriod).value}</strong>
                        </div>
                        <div>
                          <span>Trung vị</span>
                          <strong>{rolePayDisplay.value}</strong>
                        </div>
                        <div>
                          <span>Cao nhất</span>
                          <strong>{formatPay(roleMinMax.max, payPeriod).value}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Experience Level Bar Chart */}
                <div className="sr-exp-panel">
                  <h3>Phân bổ mức lương theo số năm kinh nghiệm</h3>
                  <p className="sr-exp-sub">
                    Lộ trình tăng trưởng thu nhập trung vị của {selectedRole.role} tại {currentLoc.short}
                  </p>

                  <div className="sr-exp-bars">
                    {tierEntries.map((t) => {
                      const adj = t.val ? t.val * currentLoc.factor : null;
                      const pct = adj ? Math.max(10, Math.round((adj / maxTierVal) * 100)) : 0;
                      const formatted = adj ? formatPay(adj, payPeriod).value : 'Chưa đủ mẫu';

                      return (
                        <div key={t.key} className="sr-exp-row">
                          <span className="sr-exp-tier">{t.label}</span>
                          <div className="sr-exp-track">
                            <div
                              className={`sr-exp-fill ${adj ? '' : 'is-empty'}`}
                              style={{ width: adj ? `${pct}%` : '100%' }}
                            />
                          </div>
                          <span className={`sr-exp-val ${adj ? '' : 'is-muted'}`}>
                            {formatted}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Lower 2-column: Highest-Paying Cities + Live Matching Jobs */}
              <div className="sr-deep-lower">
                <div className="sr-deep-col">
                  <div className="sr-deep-col-head">
                    <h4>Khu vực trả lương cao nhất cho vị trí này</h4>
                  </div>
                  <div className="sr-city-list">
                    {LOCATIONS.filter((l) => l.id !== 'all').map((loc) => {
                      const cityMonthly = selectedRole.salary * loc.factor;
                      const pctDiff = Math.round((loc.factor - 1) * 100);
                      return (
                        <div
                          key={loc.id}
                          className={`sr-city-item ${selectedLocId === loc.id ? 'is-selected' : ''}`}
                        >
                          <div>
                            <div className="sr-city-name">{loc.label}</div>
                            <div className="sr-city-diff">
                              {pctDiff > 0
                                ? `+${pctDiff}% so với trung bình cả nước`
                                : pctDiff < 0
                                ? `${pctDiff}% so với trung bình cả nước`
                                : 'Bằng mức trung bình cả nước'}
                            </div>
                          </div>
                          <div className="sr-city-pay">
                            {formatPay(cityMonthly, payPeriod).value}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="sr-deep-col">
                  <div className="sr-deep-col-head">
                    <h4>Việc làm đang tuyển trên JobNest</h4>
                    <Link
                      to={`/jobs?keyword=${encodeURIComponent(selectedRole.keywords[0] || selectedRole.role)}${
                        currentLoc.areaParam !== 'all' ? `&area=${currentLoc.areaParam}` : ''
                      }`}
                      className="sr-inline-cta"
                    >
                      <span>Xem tất cả</span>
                      <ArrowUpRight size={14} />
                    </Link>
                  </div>

                  {matchingLiveJobsForSelected.length > 0 ? (
                    <div className="sr-live-job-list">
                      {matchingLiveJobsForSelected.map((job) => {
                        const logoUrl = resolveCompanyLogo(job.company);
                        const compName = job.company?.name || 'Doanh nghiệp đối tác';
                        return (
                          <Link
                            key={job.id}
                            to={`/jobs/${job.id}`}
                            className="sr-live-job-item"
                          >
                            {logoUrl ? (
                              <img src={logoUrl} alt={compName} className="sr-job-logo" />
                            ) : (
                              <div className="sr-job-logo-fallback">
                                {compName.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="sr-live-job-body">
                              <div className="sr-live-job-title">{job.title}</div>
                              <div className="sr-live-job-meta">
                                <span>{compName}</span>
                                <span>·</span>
                                <span>{job.location || 'Việt Nam'}</span>
                              </div>
                            </div>
                            <span className="sr-live-job-salary">
                              {job.salaryText || 'Thỏa thuận'}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="sr-empty">
                      <strong>Chưa có tin tuyển dụng khớp trực tiếp</strong>
                      <span>Hãy mở danh sách việc làm để xem toàn bộ vị trí đang tuyển.</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. BROWSE TOP-PAYING JOBS BY INDUSTRY (INDEED 3-COLUMN CARD GRID) */}
      <section className="sr-section" id="browse-industries">
        <div className="sr-container">
          <div className="sr-sec-head">
            <div>
              <h2 className="sr-sec-title">Khám phá mức lương theo ngành nghề</h2>
              <p className="sr-sec-desc">
                Chọn bất kỳ chức danh nào để xem phổ lương chi tiết, phân bổ theo kinh nghiệm và tin tuyển dụng tương ứng tại{' '}
                <strong>{currentLoc.short}</strong>.
              </p>
            </div>
          </div>

          <div className="sr-filter-bar">
            <div className="sr-industry-pills" role="tablist" aria-label="Lọc ngành nghề">
              {INDUSTRIES.map((ind) => (
                <button
                  key={ind}
                  type="button"
                  role="tab"
                  aria-selected={selectedIndustry === ind}
                  className={`sr-pill ${selectedIndustry === ind ? 'is-active' : ''}`}
                  onClick={() => setSelectedIndustry(ind)}
                >
                  {ind}
                </button>
              ))}
            </div>

            <div className="sr-controls-right">
              <SlidersHorizontal size={14} color="#64748b" />
              <select
                className="sr-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sắp xếp chức danh"
              >
                <option value="salary_desc">Lương cao nhất</option>
                <option value="name_asc">Tên chức danh A → Z</option>
              </select>
            </div>
          </div>

          {gridRoles.length > 0 ? (
            <div className="sr-role-grid">
              {gridRoles.map((r) => {
                const adjSalary = r.salary * currentLoc.factor;
                const pay = formatPay(adjSalary, payPeriod);
                const mm = getMinMaxTiers(r.tiers, currentLoc.factor);
                const barWidth = Math.min(100, Math.max(18, Math.round((r.salary / 101.25) * 100)));
                const liveCount = matchJobsForRole(r).length;

                return (
                  <article
                    key={r.id}
                    className={`sr-role-card ${detailOpen && selectedRoleId === r.id ? 'is-selected' : ''}`}
                  >
                    <div className="sr-role-card-top">
                      <button
                        type="button"
                        className="sr-role-name-btn"
                        onClick={() => handleSelectRole(r, true)}
                      >
                        {r.role}
                      </button>
                      <ChevronRight size={17} className="sr-role-chevron" />
                    </div>

                    <div className="sr-role-group-tag">{r.group}</div>

                    <div className="sr-role-pay-row">
                      <strong>{pay.value}</strong>
                      <span>{pay.unit}</span>
                    </div>

                    <div className="sr-role-range">
                      Khoảng lương: {formatNumberVN(mm.min, 0)} – {formatNumberVN(mm.max, 0)} tr/tháng
                    </div>

                    <div className="sr-mini-bar" aria-hidden="true">
                      <div className="sr-mini-bar-fill" style={{ width: `${barWidth}%` }} />
                    </div>

                    <div className="sr-role-card-foot">
                      <button
                        type="button"
                        className="sr-card-link-btn"
                        onClick={() => handleSelectRole(r, true)}
                      >
                        <span>Phân tích lương</span>
                      </button>
                      <Link
                        to={`/jobs?keyword=${encodeURIComponent(r.keywords[0] || r.role)}${
                          currentLoc.areaParam !== 'all' ? `&area=${currentLoc.areaParam}` : ''
                        }`}
                        className="sr-card-job-link"
                      >
                        <span>{liveCount > 0 ? `${liveCount} việc làm` : 'Tìm việc làm'}</span>
                        <ArrowUpRight size={13} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="sr-empty">
              <strong>Không tìm thấy chức danh khớp "{searchInput}"</strong>
              <span>Thử từ khóa khác hoặc bấm nút đặt lại bộ lọc bên dưới.</span>
              <div style={{ marginTop: 14 }}>
                <button
                  type="button"
                  className="sr-cta-btn"
                  onClick={() => {
                    setSearchInput('');
                    setSelectedIndustry('Tất cả ngành nghề');
                  }}
                >
                  Xem toàn bộ chức danh
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 4. LIVE DB INDUSTRY SALARY STATS */}
      {liveStats.length > 0 && (
        <section className="sr-section">
          <div className="sr-container">
            <div className="sr-sec-head">
              <div>
                <h2 className="sr-sec-title">Mức lương thực tế từ tin đang tuyển trên JobNest</h2>
                <p className="sr-sec-desc">
                  Tổng hợp tự động theo thời gian thực từ các tin tuyển dụng công khai lương trong cơ sở dữ liệu.
                </p>
              </div>
              <Link to="/jobs" className="sr-inline-cta">
                <span>Xem toàn bộ sàn việc làm</span>
                <ArrowUpRight size={15} />
              </Link>
            </div>

            <div className="sr-live-grid">
              {liveStats.slice(0, 6).map((item) => (
                <div key={item.category} className="sr-live-card">
                  <div className="sr-live-top">
                    <span className="sr-live-cat">{item.category}</span>
                    <span className="sr-live-count">{item.jobCount} tin tuyển</span>
                  </div>
                  <div className="sr-live-avg">
                    {item.avgSalary > 0 ? `${item.avgSalary} triệu ₫ / tháng` : 'Mức lương thỏa thuận'}
                  </div>
                  <div className="sr-live-range">
                    {item.minSalary > 0 && item.maxSalary > 0
                      ? `Dao động ${item.minSalary} – ${item.maxSalary} triệu (${item.withSalaryCount} tin công khai)`
                      : 'Đa số doanh nghiệp đang để lương thỏa thuận theo năng lực'}
                  </div>
                  <Link
                    to={`/jobs?keyword=${encodeURIComponent(item.category)}`}
                    className="sr-inline-cta"
                    style={{ marginTop: 4 }}
                  >
                    <span>Xem tin tuyển dụng</span>
                    <ChevronRight size={14} />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. TOP-PAYING COMPANIES ON JOBNEST (INDEED STYLE) */}
      {topPayingCompanies.length > 0 && (
        <section className="sr-section">
          <div className="sr-container">
            <div className="sr-sec-head">
              <div>
                <h2 className="sr-sec-title">Doanh nghiệp trả lương hấp dẫn trên JobNest</h2>
                <p className="sr-sec-desc">
                  Xếp hạng dựa trên mức lương trung bình các vị trí đang tuyển dụng công khai của doanh nghiệp.
                </p>
              </div>
              <Link to="/companies" className="sr-inline-cta">
                <span>Xem danh sách công ty</span>
                <ArrowUpRight size={15} />
              </Link>
            </div>

            <div className="sr-company-grid">
              {topPayingCompanies.map((comp) => (
                <Link
                  key={comp.name}
                  to={`/jobs?keyword=${encodeURIComponent(comp.name)}`}
                  className="sr-company-card"
                >
                  {comp.logo ? (
                    <img src={comp.logo} alt={comp.name} className="sr-company-logo" />
                  ) : (
                    <div className="sr-company-logo-fb">
                      <Building2 size={20} />
                    </div>
                  )}
                  <div className="sr-company-info">
                    <div className="sr-company-name" title={comp.name}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{comp.name}</span>
                      {comp.verified && <BadgeCheck size={14} color="#2563eb" style={{ flexShrink: 0 }} />}
                    </div>
                    <div className="sr-company-pay">
                      ~{formatNumberVN(comp.avgSalary, 1)} tr ₫ / tháng
                    </div>
                    <div className="sr-company-meta">
                      {comp.jobCount} vị trí đang tuyển · Lên tới {formatNumberVN(comp.maxSalary, 0)} tr
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 6. INTERACTIVE LOCATION COMPARATOR ("WHERE CAN YOU EARN MORE?") */}
      <section className="sr-section">
        <div className="sr-container">
          <div className="sr-sec-head">
            <div>
              <h2 className="sr-sec-title">Bạn có thể kiếm nhiều hơn ở đâu?</h2>
              <p className="sr-sec-desc">
                So sánh nhanh mặt bằng thu nhập cùng một vị trí giữa hai khu vực làm việc tại Việt Nam.
              </p>
            </div>
          </div>

          <div className="sr-compare-card">
            <div className="sr-compare-controls">
              <div className="sr-ctrl-box">
                <label htmlFor="cmp-role">Chọn chức danh so sánh</label>
                <select
                  id="cmp-role"
                  value={cmpRoleId}
                  onChange={(e) => setCmpRoleId(e.target.value)}
                >
                  {SALARY_BENCHMARKS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.role}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sr-ctrl-box">
                <label htmlFor="cmp-loc-a">Khu vực A</label>
                <select
                  id="cmp-loc-a"
                  value={cmpLocA}
                  onChange={(e) => setCmpLocA(e.target.value)}
                >
                  {LOCATIONS.filter((l) => l.id !== 'all').map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sr-ctrl-box">
                <label htmlFor="cmp-loc-b">Khu vực B</label>
                <select
                  id="cmp-loc-b"
                  value={cmpLocB}
                  onChange={(e) => setCmpLocB(e.target.value)}
                >
                  {LOCATIONS.filter((l) => l.id !== 'all').map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="sr-compare-result">
              <div className={`sr-compare-pane ${payA > payB ? 'is-higher' : ''}`}>
                <div className="sr-compare-city">
                  <span>{locObjA.label}</span>
                  {payA > payB && <span className="sr-compare-winner">Cao hơn</span>}
                </div>
                <div className="sr-compare-amount">{formatNumberVN(payA, 1)} tr ₫ / tháng</div>
                <div className="sr-compare-annual">
                  Ước tính ~{formatNumberVN(payA * 13, 0)} triệu ₫ / năm (×13 tháng)
                </div>
              </div>

              <div className="sr-compare-vs">
                <span className="sr-compare-delta">
                  <TrendingUp size={13} style={{ marginRight: 5 }} />
                  {diffPct === 0
                    ? 'Tương đương'
                    : diffPct > 0
                    ? `${locObjB.short} +${diffPct}%`
                    : `${locObjA.short} +${Math.abs(diffPct)}%`}
                </span>
                <small>
                  {diffPct === 0
                    ? 'Cùng khu vực'
                    : `Chênh ~${formatNumberVN(diffAnnual, 0)} tr ₫/năm`}
                </small>
              </div>

              <div className={`sr-compare-pane ${payB > payA ? 'is-higher' : ''}`}>
                <div className="sr-compare-city">
                  <span>{locObjB.label}</span>
                  {payB > payA && <span className="sr-compare-winner">Cao hơn</span>}
                </div>
                <div className="sr-compare-amount">{formatNumberVN(payB, 1)} tr ₫ / tháng</div>
                <div className="sr-compare-annual">
                  Ước tính ~{formatNumberVN(payB * 13, 0)} triệu ₫ / năm (×13 tháng)
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. FAQ ACCORDION */}
      <section className="sr-section">
        <div className="sr-container">
          <div className="sr-sec-head">
            <div>
              <h2 className="sr-sec-title">Câu hỏi thường gặp về báo cáo lương</h2>
              <p className="sr-sec-desc">
                Phương pháp tính lương trung vị và kinh nghiệm tham chiếu khi đàm phán thu nhập.
              </p>
            </div>
          </div>

          <div className="sr-faq-list">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="sr-faq-item">
                  <button
                    type="button"
                    className="sr-faq-btn"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  >
                    <span>{item.q}</span>
                    {isOpen ? <ChevronUp size={18} color="#ea580c" /> : <ChevronDown size={18} color="#64748b" />}
                  </button>
                  {isOpen && <div className="sr-faq-answer">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. BOTTOM ACTION STRIP */}
      <section className="sr-section">
        <div className="sr-container">
          <div className="sr-bottom-grid">
            <div className="sr-cta-card sr-cta-card--accent">
              <div>
                <h3>Sẵn sàng tìm công việc đúng giá trị của bạn?</h3>
                <p>
                  Lọc việc làm IT theo mức lương công khai, kỹ năng và địa điểm ngay trên sàn JobNest.
                </p>
              </div>
              <Link to="/jobs" className="sr-cta-btn">
                <Briefcase size={15} />
                <span>Khám phá việc làm</span>
              </Link>
            </div>

            <div className="sr-cta-card">
              <div>
                <h3>Tải bảng tổng hợp lương</h3>
                <p>Xuất toàn bộ {SALARY_BENCHMARKS.length} vị trí &amp; 5 cấp độ kinh nghiệm dạng Excel CSV.</p>
              </div>
              <button type="button" className="sr-cta-btn sr-cta-btn--dark" onClick={handleExportCsv}>
                <Download size={15} />
                <span>Tải CSV</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
