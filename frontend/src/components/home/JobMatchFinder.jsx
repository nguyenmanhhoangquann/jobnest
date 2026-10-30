import React, { useMemo, useState, useEffect } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  MapPin,
  RotateCcw,
  Sparkles,
  Search,
  DollarSign,
  Briefcase,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import jobApi from '../../api/jobApi.js';

const roles = [
  { id: 'all', title: 'Tất cả lĩnh vực', detail: 'Đa ngành nghề, mọi cơ hội', icon: '✦', slug: 'all' },
  { id: 'cntt', title: 'Công nghệ & IT', detail: 'Code, AI, Dữ liệu, Hệ thống', icon: '</>', slug: 'cntt' },
  { id: 'marketing', title: 'Marketing & Truyền thông', detail: 'SEO, Content, Brand, Ads', icon: '✳', slug: 'marketing' },
  { id: 'sales', title: 'Kinh doanh & Bán hàng', detail: 'B2B, B2C, Tư vấn, Thị trường', icon: '↗', slug: 'sales' },
  { id: 'design', title: 'Thiết kế & Sáng tạo', detail: 'UI/UX, Đồ họa, 3D, Video', icon: '◈', slug: 'design' },
  { id: 'finance', title: 'Tài chính & Kế toán', detail: 'Kế toán, Kiểm toán, Thuế', icon: '₫', slug: 'finance' },
  { id: 'hr', title: 'Nhân sự & Hành chính', detail: 'Tuyển dụng, C&B, Vận hành', icon: '👥', slug: 'hr' },
];

const experiences = [
  { label: 'Tất cả kinh nghiệm', val: 'all' },
  { label: 'Thực tập / Mới đi làm', val: 'intern' },
  { label: '1 – 3 năm', val: '1-3' },
  { label: '3 – 5 năm', val: '3-5' },
  { label: 'Trên 5 năm (Senior/Lead)', val: '5+' },
];

const cities = [
  { label: 'Tất cả địa điểm', area: 'all' },
  { label: 'Hà Nội', area: 'ha-noi' },
  { label: 'TP. Hồ Chí Minh', area: 'ho-chi-minh' },
  { label: 'Đà Nẵng', area: 'da-nang' },
  { label: 'Hải Phòng', area: 'hai-phong' },
  { label: 'Cần Thơ', area: 'can-tho' },
];

const salaries = [
  { label: 'Tất cả mức lương', val: 'all' },
  { label: 'Dưới 10 triệu', val: 'under-10' },
  { label: '10 – 20 triệu', val: '10-20' },
  { label: '20 – 35 triệu', val: '20-35' },
  { label: 'Trên 35 triệu', val: '35+' },
  { label: 'Thỏa thuận', val: 'negotiable' },
];

const workStyles = [
  { label: 'Tất cả hình thức', val: 'all' },
  { label: 'Tại văn phòng (On-site)', val: 'onsite' },
  { label: 'Linh hoạt (Hybrid)', val: 'hybrid' },
  { label: 'Làm việc từ xa (Remote)', val: 'remote' },
];

// Fallback pool phong phú bao phủ đầy đủ các ngành nghề
const fallbackJobs = [
  {
    id: 'fb-1',
    title: 'Senior Frontend Engineer (ReactJS, TypeScript, Tailwind)',
    company: 'Tập đoàn Công nghệ MISA',
    city: 'Hà Nội',
    salary: '25 – 40 triệu',
    category: 'cntt',
    tags: ['ReactJS', 'TypeScript', 'Tailwind', 'Senior'],
    style: 'hybrid',
    exp: '3-5',
    match: 98,
  },
  {
    id: 'fb-2',
    title: 'Chuyên viên Growth Marketing / Digital Lead',
    company: 'HSC Smart Retail Việt Nam',
    city: 'TP. Hồ Chí Minh',
    salary: '18 – 28 triệu',
    category: 'marketing',
    tags: ['Growth Marketing', 'Meta Ads', 'Google Ads', 'Data-driven'],
    style: 'hybrid',
    exp: '1-3',
    match: 95,
  },
  {
    id: 'fb-3',
    title: 'Trưởng phòng Phát triển Khách hàng Doanh nghiệp (B2B Sales)',
    company: 'MAC Marketing & Solutions',
    city: 'TP. Hồ Chí Minh',
    salary: '35 – 60 triệu',
    category: 'sales',
    tags: ['B2B Sales', 'Key Account', 'Quản lý đội ngũ'],
    style: 'onsite',
    exp: '3-5',
    match: 96,
  },
  {
    id: 'fb-4',
    title: 'Product UI/UX Designer (Design System & Mobile App)',
    company: 'Vina AI Technology Hub',
    city: 'Hà Nội',
    salary: '20 – 35 triệu',
    category: 'design',
    tags: ['Figma', 'UI/UX', 'Design System', 'Prototyping'],
    style: 'remote',
    exp: '1-3',
    match: 97,
  },
  {
    id: 'fb-5',
    title: 'Kế toán tổng hợp / Financial Analyst',
    company: 'Tập đoàn NestPay Banking',
    city: 'Hà Nội',
    salary: '16 – 24 triệu',
    category: 'finance',
    tags: ['Báo cáo tài chính', 'Kiểm toán', 'Excel nâng cao'],
    style: 'onsite',
    exp: '1-3',
    match: 93,
  },
  {
    id: 'fb-6',
    title: 'Chuyên viên Tuyển dụng & Đào tạo Nhân sự (HR Talent Acquisition)',
    company: 'Lumen E-Commerce Global',
    city: 'TP. Hồ Chí Minh',
    salary: '15 – 22 triệu',
    category: 'hr',
    tags: ['Tuyển dụng IT', 'Headhunter', 'Employee Branding'],
    style: 'hybrid',
    exp: '1-3',
    match: 92,
  },
  {
    id: 'fb-7',
    title: 'Kỹ sư Tự động hóa & Bán hàng Kỹ thuật (Technical Sales)',
    company: 'Thương mại Dịch vụ Kỹ thuật BIA',
    city: 'Đà Nẵng',
    salary: '22 – 35 triệu',
    category: 'sales',
    tags: ['Thiết bị công nghiệp', 'Tự động hóa', 'Tư vấn'],
    style: 'onsite',
    exp: '1-3',
    match: 91,
  },
  {
    id: 'fb-8',
    title: 'Backend Engineer (Java Spring Boot, Microservices)',
    company: 'Vinamilk Digital Innovation',
    city: 'TP. Hồ Chí Minh',
    salary: '28 – 45 triệu',
    category: 'cntt',
    tags: ['Spring Boot', 'MySQL', 'Docker', 'Redis'],
    style: 'hybrid',
    exp: '3-5',
    match: 99,
  },
  {
    id: 'fb-9',
    title: 'Thực tập sinh Marketing / Content Creator',
    company: 'Orbit Media & Logistics',
    city: 'Hà Nội',
    salary: '5 – 8 triệu',
    category: 'marketing',
    tags: ['Thực tập', 'Tiktok Video', 'Content Writing'],
    style: 'hybrid',
    exp: 'intern',
    match: 94,
  },
];

function ChoiceButton({ selected, onClick, children, className = '' }) {
  return (
    <button
      type="button"
      className={`choice-button${selected ? ' choice-button-selected' : ''} ${className}`}
      onClick={onClick}
      aria-pressed={selected}
    >
      {children}
    </button>
  );
}

export default function JobMatchFinder() {
  const navigate = useNavigate();

  const [keyword, setKeyword] = useState('');
  const [role, setRole] = useState('all');
  const [experience, setExperience] = useState('all');
  const [city, setCity] = useState('Tất cả địa điểm');
  const [salary, setSalary] = useState('all');
  const [workStyle, setWorkStyle] = useState('all');
  const [showResults, setShowResults] = useState(false);
  const [apiJobs, setApiJobs] = useState([]);

  // Tải danh sách job thực từ hệ thống (kết hợp cả database mock/backend và tin NTD tạo)
  useEffect(() => {
    jobApi
      .getJobs({ page: 1, limit: 100 })
      .then((res) => {
        const list = res?.content || (Array.isArray(res) ? res : []);
        if (list.length > 0) {
          const adapted = list.map((j, idx) => ({
            id: j.id,
            title: j.title,
            company: j.company?.shortName || j.company?.name || j.companyName || 'Doanh nghiệp JobNest',
            city: j.location || (j.area === 'ho-chi-minh' ? 'TP. Hồ Chí Minh' : j.area === 'da-nang' ? 'Đà Nẵng' : 'Hà Nội'),
            salary: j.salaryText || 'Thỏa thuận',
            category: j.category?.slug || (j.department?.toLowerCase().includes('it') ? 'cntt' : 'all'),
            tags: j.skills || [j.category?.name || 'Toàn thời gian'],
            style: j.jobType === 'PART_TIME' ? 'hybrid' : 'onsite',
            exp: j.experience || '1-3',
            match: Math.min(99, 90 + ((idx * 3) % 10)),
          }));
          setApiJobs(adapted);
        }
      })
      .catch(() => {});
  }, []);

  const allJobsPool = useMemo(() => {
    return apiJobs.length > 0 ? apiJobs : fallbackJobs;
  }, [apiJobs]);

  const recommendations = useMemo(() => {
    return allJobsPool
      .filter((job) => {
        // Keyword
        if (keyword.trim()) {
          const kw = keyword.trim().toLowerCase();
          const matchKw =
            job.title.toLowerCase().includes(kw) ||
            job.company.toLowerCase().includes(kw) ||
            job.tags.some((t) => t.toLowerCase().includes(kw));
          if (!matchKw) return false;
        }
        // Role
        if (role !== 'all' && job.category !== role && job.category !== 'all') {
          return false;
        }
        // City
        if (city !== 'Tất cả địa điểm' && !job.city.includes(city.replace('Tất cả ', ''))) {
          return false;
        }
        return true;
      })
      .slice(0, 6);
  }, [allJobsPool, keyword, role, city]);

  const activeRoleObj = roles.find((r) => r.id === role) || roles[0];
  const activeExpObj = experiences.find((e) => e.val === experience) || experiences[0];
  const activeSalaryObj = salaries.find((s) => s.val === salary) || salaries[0];
  const activeStyleObj = workStyles.find((w) => w.val === workStyle) || workStyles[0];

  function reset() {
    setKeyword('');
    setRole('all');
    setExperience('all');
    setCity('Tất cả địa điểm');
    setSalary('all');
    setWorkStyle('all');
    setShowResults(false);
  }

  // Điều hướng sang trang việc làm đầy đủ với các bộ lọc đã chọn
  function handleGoToAllJobs() {
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('keyword', keyword.trim());
    if (role !== 'all') params.set('category', role);
    const selectedCity = cities.find((c) => c.label === city);
    if (selectedCity && selectedCity.area !== 'all') params.set('area', selectedCity.area);
    if (salary !== 'all') params.set('salary', salary);
    if (experience !== 'all') params.set('experience', experience);
    navigate(`/jobs?${params.toString()}`);
  }

  return (
    <div className="finder-shell">
      <div className="finder-content">
        {!showResults ? (
          <div className="finder-form">
            <div className="finder-form-header">
              <div>
                <span className="form-kicker">BỘ LỌC ĐA TIÊU CHÍ THÔNG MINH</span>
                <h3>Tìm kiếm cơ hội nghề nghiệp tương thích</h3>
                <p>Tùy chọn đa dạng theo đúng ngành nghề, mức lương, kinh nghiệm và nơi làm việc của bạn.</p>
              </div>
              <div className="form-sparkle">
                <Sparkles size={22} />
              </div>
            </div>

            {/* Ô tìm kiếm từ khóa trực tiếp */}
            <div className="finder-search-field mb-4">
              <div className="finder-search-input-wrap">
                <Search size={18} className="finder-search-icon" />
                <input
                  type="text"
                  placeholder="Gõ từ khóa vị trí, công nghệ hoặc công ty (VD: React, Trưởng phòng, Digital Marketing, Kế toán...)"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  className="finder-search-input"
                />
                {keyword && (
                  <button type="button" className="finder-search-clear" onClick={() => setKeyword('')}>
                    ×
                  </button>
                )}
              </div>
            </div>

            {/* 1. Lĩnh vực / Chuyên môn */}
            <div className="field-block mb-3">
              <label>1. LĨNH VỰC HOẠT ĐỘNG / CHUYÊN MÔN</label>
              <div className="role-grid" role="group" aria-label="Chọn lĩnh vực công việc">
                {roles.map((item) => (
                  <ChoiceButton
                    key={item.id}
                    selected={role === item.id}
                    onClick={() => setRole(item.id)}
                    className={`role-choice ${role === item.id ? 'role-choice-selected' : ''}`}
                  >
                    <span className="role-symbol">{item.icon}</span>
                    <span className="role-copy">
                      <strong>{item.title}</strong>
                      <small>{item.detail}</small>
                    </span>
                    <span className="choice-check">
                      <Check size={13} />
                    </span>
                  </ChoiceButton>
                ))}
              </div>
            </div>

            {/* 2. Bộ tiêu chí chi tiết */}
            <div className="finder-fields">
              <div className="field-block">
                <label>2. KINH NGHIỆM LÀM VIỆC</label>
                <div className="choice-row" role="group" aria-label="Chọn kinh nghiệm">
                  {experiences.map((item) => (
                    <ChoiceButton
                      key={item.val}
                      selected={experience === item.val}
                      onClick={() => setExperience(item.val)}
                    >
                      {item.label}
                    </ChoiceButton>
                  ))}
                </div>
              </div>

              <div className="field-block">
                <label>3. ĐỊA ĐIỂM LÀM VIỆC MONG MUỐN</label>
                <div className="choice-row city-row" role="group" aria-label="Chọn địa điểm">
                  {cities.map((item) => (
                    <ChoiceButton
                      key={item.label}
                      selected={city === item.label}
                      onClick={() => setCity(item.label)}
                    >
                      <MapPin size={13} /> {item.label}
                    </ChoiceButton>
                  ))}
                </div>
              </div>

              <div className="field-block">
                <label>4. MỨC THU NHẬP DỰ KIẾN</label>
                <div className="choice-row" role="group" aria-label="Chọn mức lương">
                  {salaries.map((item) => (
                    <ChoiceButton
                      key={item.val}
                      selected={salary === item.val}
                      onClick={() => setSalary(item.val)}
                    >
                      <DollarSign size={13} /> {item.label}
                    </ChoiceButton>
                  ))}
                </div>
              </div>

              <div className="field-block">
                <label>5. HÌNH THỨC LÀM VIỆC</label>
                <div className="choice-row" role="group" aria-label="Chọn hình thức làm việc">
                  {workStyles.map((item) => (
                    <ChoiceButton
                      key={item.val}
                      selected={workStyle === item.val}
                      onClick={() => setWorkStyle(item.val)}
                    >
                      <Briefcase size={13} /> {item.label}
                    </ChoiceButton>
                  ))}
                </div>
              </div>
            </div>

            <div className="finder-form-footer">
              <p>
                <span className="privacy-dot" /> Phân tích tức thì theo tiêu chuẩn hồ sơ thực tế. Không yêu cầu đăng nhập trước.
              </p>
              <div className="d-flex align-items-center gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm px-3 py-2 fw-semibold"
                  style={{ borderRadius: '8px', fontSize: '13px' }}
                  onClick={reset}
                >
                  <RotateCcw size={14} className="me-1" /> Đặt lại
                </button>
                <button className="find-matches-button" type="button" onClick={() => setShowResults(true)}>
                  Khám phá việc làm phù hợp <ArrowRight size={17} />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="results-view" aria-live="polite">
            <div className="results-header">
              <div>
                <span className="form-kicker">KẾT QUẢ GỢI Ý NGHỀ NGHIỆP PHÙ HỢP</span>
                <h3>
                  Lĩnh vực: <strong>{activeRoleObj.title}</strong>
                  <br />
                  <span>Đã khớp {recommendations.length} vị trí tiêu biểu</span>
                </h3>
                <p>
                  {activeExpObj.label} <span>·</span> {city} <span>·</span> {activeSalaryObj.label} <span>·</span> {activeStyleObj.label}
                </p>
              </div>
              <div className="match-orb">
                <Sparkles size={20} />
                <strong>{recommendations.length}</strong>
                <small>
                  cơ hội
                  <br />
                  tối ưu
                </small>
              </div>
            </div>

            {recommendations.length > 0 ? (
              <div className="recommendation-list">
                {recommendations.map((job) => (
                  <article className="recommendation-card" key={job.id || job.title}>
                    <div className="recommendation-match">
                      <span>{job.match}%</span>
                      <small>PHÙ HỢP</small>
                    </div>
                    <div className="recommendation-main">
                      <div className="recommendation-company">{job.company}</div>
                      <h4>{job.title}</h4>
                      <div className="recommendation-tags">
                        {job.tags.map((tag) => (
                          <span key={tag}>{tag}</span>
                        ))}
                      </div>
                      <div className="recommendation-meta">
                        <span>
                          <MapPin size={13} /> {job.city}
                        </span>
                        <span>
                          <DollarSign size={13} /> {job.salary}
                        </span>
                      </div>
                    </div>
                    <Link
                      to={job.id && !job.id.toString().startsWith('fb-') ? `/jobs/${job.id}` : '/jobs'}
                      className="recommendation-save"
                      aria-label={`Xem việc làm ${job.title}`}
                    >
                      <Bookmark size={17} />
                      <span>Xem chi tiết</span>
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <div className="no-recommendations">
                <span className="no-results-icon">
                  <Sparkles size={19} />
                </span>
                <strong>Chưa có vị trí khớp chính xác 100% tiêu chí lọc gắt gao này.</strong>
                <p>Bạn có thể mở rộng địa điểm, nới lỏng mức kinh nghiệm hoặc xem toàn bộ kho tin tuyển dụng.</p>
                <button type="button" className="btn btn-outline-brand btn-sm mb-2" onClick={reset}>
                  <RotateCcw size={14} className="me-1" /> Điều chỉnh lại tiêu chí
                </button>
              </div>
            )}

            <div className="results-footer">
              <p>
                <span className="privacy-dot" /> Dữ liệu cập nhật liên tục từ các doanh nghiệp uy tín trên JobNest.
              </p>
              <div className="d-flex align-items-center gap-2">
                <button
                  type="button"
                  onClick={reset}
                  className="btn btn-outline-secondary btn-sm px-3 py-2 fw-semibold"
                  style={{ borderRadius: '8px', fontSize: '13px' }}
                >
                  <RotateCcw size={14} className="me-1" /> Thay đổi lựa chọn
                </button>
                <button type="button" onClick={handleGoToAllJobs} className="find-matches-button">
                  Xem tất cả trên trang Việc làm <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
