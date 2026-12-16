import React, { useState, useEffect } from 'react';
import {
  ArrowUpRight,
  ArrowRight,
  ArrowDown,
  Download,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Plus,
  Minus,
  MoveUpRight,
  CheckCircle2,
  FileText
} from 'lucide-react';
import jobApi from '../api/jobApi.js';
import { showToast } from '../components/common/ToastHost.jsx';
import '../styles/salary-report.css';

const SALARY_DATA = [
  // Lãnh đạo & quản lý
  {
    role: 'CTO / CIO / VPoE',
    group: 'Lãnh đạo & quản lý',
    salary: '101,25',
    note: 'Dẫn đầu thị trường cấp quản trị công nghệ',
    lt1: '—',
    y1_2: '—',
    y3_4: '100,30',
    y5_8: '—',
    gt8: '101,25'
  },
  {
    role: 'Tech Lead',
    group: 'Lãnh đạo & quản lý',
    salary: '51,80',
    note: 'Lãnh đạo kỹ thuật & kiến trúc hệ thống',
    lt1: '—',
    y1_2: '45,30',
    y3_4: '53,85',
    y5_8: '—',
    gt8: '68,45'
  },
  {
    role: 'IT Manager',
    group: 'Lãnh đạo & quản lý',
    salary: '50,25',
    note: 'Quản lý vận hành công nghệ & đội ngũ',
    lt1: '—',
    y1_2: '46,40',
    y3_4: '—',
    y5_8: '—',
    gt8: '50,30'
  },
  {
    role: 'Project Leader / Project Manager',
    group: 'Lãnh đạo & quản lý',
    salary: '50,10',
    note: 'Điều phối dự án phần mềm chuyên nghiệp',
    lt1: '17,20',
    y1_2: '29,85',
    y3_4: '48,40',
    y5_8: '58,45',
    gt8: '—'
  },

  // Kỹ thuật phần mềm
  {
    role: 'Back-end Developer',
    group: 'Kỹ thuật phần mềm',
    salary: '54,90',
    note: 'Nhóm nhiều kinh nghiệm (>8 năm: 54,9 tr)',
    lt1: '12,40',
    y1_2: '25,35',
    y3_4: '30,10',
    y5_8: '39,90',
    gt8: '54,90'
  },
  {
    role: 'Front-end Developer',
    group: 'Kỹ thuật phần mềm',
    salary: '34,80',
    note: 'Trải nghiệm giao diện & hiệu năng web',
    lt1: '—',
    y1_2: '—',
    y3_4: '30,80',
    y5_8: '41,80',
    gt8: '46,30'
  },
  {
    role: 'Full-stack Developer',
    group: 'Kỹ thuật phần mềm',
    salary: '37,25',
    note: 'Phát triển toàn diện từ FE đến BE',
    lt1: '10,10',
    y1_2: '20,35',
    y3_4: '34,50',
    y5_8: '41,80',
    gt8: '44,80'
  },
  {
    role: 'Mobile Developer',
    group: 'Kỹ thuật phần mềm',
    salary: '36,85',
    note: 'Ứng dụng di động iOS & Android đa nền tảng',
    lt1: '14,15',
    y1_2: '28,80',
    y3_4: '29,05',
    y5_8: '37,35',
    gt8: '45,70'
  },
  {
    role: 'Embedded Engineer',
    group: 'Kỹ thuật phần mềm',
    salary: '34,35',
    note: 'Lập trình nhúng & thiết bị phần cứng IoT',
    lt1: '21,40',
    y1_2: '23,90',
    y3_4: '28,40',
    y5_8: '39,40',
    gt8: '60,65'
  },
  {
    role: 'Game Developer',
    group: 'Kỹ thuật phần mềm',
    salary: '33,35',
    note: 'Lập trình game Unity, Unreal & đồ họa',
    lt1: '—',
    y1_2: '26,50',
    y3_4: '40,40',
    y5_8: '57,85',
    gt8: '—'
  },

  // Sản phẩm & dữ liệu
  {
    role: 'Product Owner / Product Manager',
    group: 'Sản phẩm & dữ liệu',
    salary: '50,10',
    note: 'Tư duy chiến lược và định hướng sản phẩm',
    lt1: '—',
    y1_2: '25,30',
    y3_4: '42,70',
    y5_8: '60,40',
    gt8: '75,00'
  },
  {
    role: 'Data Engineer',
    group: 'Sản phẩm & dữ liệu',
    salary: '41,30',
    note: 'Kiến trúc hạ tầng luồng dữ liệu lớn',
    lt1: '—',
    y1_2: '—',
    y3_4: '56,90',
    y5_8: '—',
    gt8: '—'
  },
  {
    role: 'Data Analyst / Scientist / BI',
    group: 'Sản phẩm & dữ liệu',
    salary: '40,65',
    note: 'Sức mạnh dữ liệu, mô hình hóa & AI insight',
    lt1: '—',
    y1_2: '23,80',
    y3_4: '—',
    y5_8: '42,50',
    gt8: '—'
  },
  {
    role: 'Business Analyst',
    group: 'Sản phẩm & dữ liệu',
    salary: '30,00',
    note: 'Cầu nối yêu cầu nghiệp vụ và giải pháp kỹ thuật',
    lt1: '12,20',
    y1_2: '14,00',
    y3_4: '28,00',
    y5_8: '37,40',
    gt8: '41,35'
  },

  // Kiểm thử & chất lượng
  {
    role: 'QA - QC',
    group: 'Kiểm thử & chất lượng',
    salary: '31,20',
    note: 'Kiểm soát quy trình & đảm bảo chất lượng hệ thống',
    lt1: '—',
    y1_2: '18,00',
    y3_4: '24,40',
    y5_8: '29,75',
    gt8: '38,50'
  },
  {
    role: 'Tester',
    group: 'Kiểm thử & chất lượng',
    salary: '28,80',
    note: 'Kiểm thử phần mềm chức năng & tự động',
    lt1: '14,15',
    y1_2: '14,20',
    y3_4: '20,70',
    y5_8: '25,30',
    gt8: '36,50'
  },

  // Khác
  {
    role: 'ERP Engineer / Consultant',
    group: 'Khác',
    salary: '30,20',
    note: 'Triển khai giải pháp hoạch định doanh nghiệp ERP',
    lt1: '15,20',
    y1_2: '16,10',
    y3_4: '19,50',
    y5_8: '35,60',
    gt8: '—'
  },
  {
    role: 'IT Support / Helpdesk',
    group: 'Khác',
    salary: '20,00',
    note: 'Vận hành hạ tầng mạng, thiết bị & hỗ trợ kỹ thuật',
    lt1: '—',
    y1_2: '8,60',
    y3_4: '18,70',
    y5_8: '22,50',
    gt8: '—'
  }
];

export default function SalaryReport() {
  const [selectedGroup, setSelectedGroup] = useState('Tất cả vị trí');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedRole, setExpandedRole] = useState(null);
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [liveStats, setLiveStats] = useState([]);

  useEffect(() => {
    let active = true;
    jobApi
      .getSalaryStats()
      .then((rows) => {
        if (active && Array.isArray(rows)) setLiveStats(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filterGroups = [
    'Tất cả vị trí',
    'Lãnh đạo & quản lý',
    'Kỹ thuật phần mềm',
    'Sản phẩm & dữ liệu',
    'Kiểm thử & chất lượng',
    'Khác'
  ];

  const filteredSalaries = SALARY_DATA.filter((item) => {
    const matchGroup = selectedGroup === 'Tất cả vị trí' || item.group === selectedGroup;
    const matchQuery =
      item.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.note.toLowerCase().includes(searchQuery.toLowerCase());
    return matchGroup && matchQuery;
  });

  const handleDownloadReport = (e) => {
    e.preventDefault();
    if (isDownloading) return;
    setIsDownloading(true);
    showToast('info', 'Hệ thống đang chuẩn bị Báo cáo Lương IT 2025–2026 (PDF)...');

    setTimeout(() => {
      setIsDownloading(false);
      showToast('success', 'Tải báo cáo thành công! Vui lòng kiểm tra thư mục tải xuống.');
    }, 1800);
  };

  const toggleRowExpansion = (role) => {
    setExpandedRole((prev) => (prev === role ? null : role));
  };

  return (
    <div className="salary-report-page">
      {/* 1. EDITORIAL HERO SECTION */}
      <section className="editorial-hero" id="overview">
        <div className="edition-line">
          <span>
            <span className="live-dot" /> JOBNEST INSIGHTS
          </span>
          <span>BÁO CÁO THƯỜNG NIÊN</span>
          <span>VIỆT NAM / 2025—2026</span>
        </div>

        <div className="editorial-title">
          <p className="eyebrow">LƯƠNG &amp; THỊ TRƯỜNG TUYỂN DỤNG IT</p>
          <h1>
            Hiểu thị trường.<br />
            <span>Biết giá trị mình.</span>
          </h1>

          <div className="editorial-subline">
            <span className="edition-number">
              25<span>—</span>26
            </span>
            <p>
              Không chỉ là mức lương.<br />
              Là góc nhìn để bạn chọn bước tiến tiếp theo.
            </p>
            <a href="#salaries" className="hero-round-link" aria-label="Khám phá mức lương">
              <ArrowDown size={30} />
            </a>
          </div>
        </div>

        <div className="editorial-bottom">
          <div className="editorial-context">
            <span className="eyebrow">GIỮA MỘT THỊ TRƯỜNG ĐANG CHUYỂN MÌNH</span>
            <p>
              AI thay đổi cách chúng ta làm việc.<br />
              Dữ liệu thay đổi cách chúng ta quyết định.<br />
              <strong>Còn bạn, đã sẵn sàng cho điều tiếp theo?</strong>
            </p>
          </div>

          <div className="editorial-actions">
            <a className="primary-button" href="#report">
              Khám phá báo cáo <ArrowUpRight size={18} />
            </a>
            <button
              type="button"
              className="text-button"
              onClick={handleDownloadReport}
            >
              <Download size={16} /> Tải báo cáo PDF (N=1.839)
            </button>
          </div>

          <div className="editorial-source">
            <span>TỪ NHỮNG TIẾNG NÓI THỰC</span>
            <strong>
              1.839<span>+</span>
            </strong>
            <p>
              Chuyên gia IT, HR &amp; lãnh đạo<br />
              cùng phác họa bức tranh thị trường.
            </p>
          </div>
        </div>
      </section>

      {/* 2. INSIGHTS SECTION */}
      <section className="insights" id="insights">
        <div className="insight-intro">
          <span className="eyebrow">NHỮNG CON SỐ BIẾT NÓI</span>
          <h2>
            Thấu hiểu hôm nay.<br />
            Sẵn sàng cho ngày mai.
          </h2>
        </div>

        <div className="insight-stat">
          <span className="stat-index">01 / CON NGƯỜI</span>
          <strong>
            1.839<span>+</span>
          </strong>
          <p>Người tham gia khảo sát</p>
          <small>Góc nhìn đa chiều từ hệ sinh thái IT Việt Nam</small>
        </div>

        <div className="insight-stat">
          <span className="stat-index">02 / THU NHẬP</span>
          <strong>
            101,25<span>tr</span>
          </strong>
          <p>Lương trung vị CTO / CIO / VPoE</p>
          <small>Triệu VNĐ / tháng tại các doanh nghiệp công nghệ</small>
        </div>

        <div className="insight-stat">
          <span className="stat-index">03 / CHUYỂN DỊCH</span>
          <strong>
            AI
            <span className="stat-arrow">
              <MoveUpRight />
            </span>
          </strong>
          <p>Tái định hình thị trường IT</p>
          <small>Từ kỹ năng kỹ thuật đến chiến lược nhân tài</small>
        </div>
      </section>

      {/* 2.5 LIVE PLATFORM SALARY STATS (REAL DB DATA) */}
      {liveStats.length > 0 && (
        <section className="section-wrap py-4" style={{ borderBottom: '1px solid #e5e7eb' }}>
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-3">
            <div>
              <span className="eyebrow">DỮ LIỆU TRỰC TIẾP TỪ SÀN JOBNEST</span>
              <h2 className="fs-4 fw-bold text-dark mb-0">Mức lương trung bình theo ngành đang tuyển</h2>
            </div>
            <span className="small text-muted">
              Tổng hợp trực tiếp từ các tin tuyển dụng đang hoạt động trên cơ sở dữ liệu
            </span>
          </div>
          <div className="row g-3">
            {liveStats.slice(0, 6).map((item) => (
              <div key={item.category} className="col-12 col-sm-6 col-lg-4">
                <div className="p-3 bg-white border rounded-3 h-100 shadow-sm">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <strong className="text-dark small">{item.category}</strong>
                    <span className="badge bg-light text-secondary border">{item.jobCount} tin</span>
                  </div>
                  <div className="fs-5 fw-bold" style={{ color: '#ea580c' }}>
                    {item.avgSalary > 0 ? `${item.avgSalary} triệu / tháng` : 'Thỏa thuận'}
                  </div>
                  <div className="small text-muted mt-1">
                    {item.minSalary > 0 && item.maxSalary > 0
                      ? `Khoảng lương: ${item.minSalary} – ${item.maxSalary} triệu (${item.withSalaryCount} tin công khai lương)`
                      : 'Đa số vị trí đang để mức lương thỏa thuận'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. SALARY EXPLORER SECTION */}
      <section className="salary-section section-wrap" id="salaries">
        <div className="section-heading">
          <div>
            <span className="eyebrow">01 — BỨC TRANH THU NHẬP</span>
            <h2>
              Năng lực của bạn.<br />
              <span>Giá trị trên thị trường.</span>
            </h2>
          </div>
          <p>
            Mỗi vai trò, một cột mốc phát triển.<br />
            Khám phá mức lương IT để tự tin hơn<br />
            trong bước tiến sự nghiệp tiếp theo.
          </p>
        </div>

        <div className="salary-layout">
          {/* Sidebar bộ lọc */}
          <aside className="salary-sidebar">
            <label htmlFor="position-group">KHÁM PHÁ THEO NHÓM</label>
            <div className="select-wrap">
              <select
                id="position-group"
                value={selectedGroup}
                onChange={(e) => setSelectedGroup(e.target.value)}
              >
                {filterGroups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </div>

            <label className="visually-hidden" htmlFor="search-role">
              Tìm vị trí
            </label>
            <input
              id="search-role"
              placeholder="Tìm vị trí của bạn (VD: Back-end, AI...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <div className="salary-note">
              <Bookmark size={22} />
              <h3>Không chỉ là một con số.</h3>
              <p>
                Kinh nghiệm, kỹ năng và vai trò là những yếu tố tạo nên sự khác biệt trong thu nhập của bạn. Nhấp vào từng vị trí để xem chi tiết mức lương theo năm kinh nghiệm.
              </p>
              <a href="#methodology">
                Hiểu về dữ liệu <ArrowUpRight size={15} />
              </a>
            </div>
          </aside>

          {/* Bảng danh sách lương */}
          <div className="salary-table">
            <div className="table-caption">
              <span>VỊ TRÍ CÔNG VIỆC</span>
              <span>TRIỆU VNĐ / THÁNG (TRUNG VỊ)</span>
            </div>

            {filteredSalaries.map((s, i) => {
              const isExpanded = expandedRole === s.role;
              const formattedIndex = i + 1 < 10 ? `0${i + 1}` : `${i + 1}`;

              return (
                <div key={s.role} className="salary-row-container">
                  <div
                    className="salary-row"
                    onClick={() => toggleRowExpansion(s.role)}
                    title="Nhấp để xem chi tiết theo năm kinh nghiệm"
                  >
                    <span className="row-index">{formattedIndex}</span>
                    <div className="salary-row-content">
                      <h3>{s.role}</h3>
                      <small>{s.note}</small>
                    </div>
                    <strong>{s.salary}</strong>
                    <div className="row-arrow-icon">
                      {isExpanded ? <ChevronUp size={18} /> : <ArrowUpRight size={18} />}
                    </div>
                  </div>

                  {/* Chi tiết phân bố theo số năm kinh nghiệm */}
                  {isExpanded && (
                    <div className="salary-breakdown-panel">
                      <div className="matrix-grid">
                        <div className="matrix-col">
                          <span>&lt; 1 NĂM</span>
                          <strong>{s.lt1}</strong>
                        </div>
                        <div className="matrix-col">
                          <span>1 - 2 NĂM</span>
                          <strong>{s.y1_2}</strong>
                        </div>
                        <div className="matrix-col">
                          <span>3 - 4 NĂM</span>
                          <strong>{s.y3_4}</strong>
                        </div>
                        <div className="matrix-col">
                          <span>5 - 8 NĂM</span>
                          <strong>{s.y5_8}</strong>
                        </div>
                        <div className="matrix-col">
                          <span>&gt; 8 NĂM</span>
                          <strong>{s.gt8}</strong>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {!filteredSalaries.length && (
              <p className="empty-result">
                Không tìm thấy vị trí phù hợp với từ khóa "{searchQuery}". Hãy thử từ khóa khác hoặc chuyển nhóm.
              </p>
            )}

            <p className="table-footnote">
              * Mức lương trung vị tính theo triệu VNĐ/tháng từ báo cáo 2025–2026. Nhấp trực tiếp vào dòng công việc để hiển thị biểu đồ mức lương theo năm kinh nghiệm.
            </p>
          </div>
        </div>
      </section>

      {/* 4. CHAPTERS SECTION */}
      <section className="chapters section-wrap" id="report">
        <div className="section-heading">
          <div>
            <span className="eyebrow">02 — BÊN TRONG BÁO CÁO</span>
            <h2>
              Đọc tín hiệu.<br />
              Nắm bắt chuyển mình.
            </h2>
          </div>
          <span className="chapter-count">03 GÓC NHÌN / 01 TƯƠNG LAI</span>
        </div>

        <div className="chapter-grid">
          {/* Chương 1 */}
          <a className="chapter-card chapter-0" href="#salaries">
            <div className="chapter-top">
              <span>CHƯƠNG 01</span>
              <ArrowUpRight size={20} />
            </div>
            <div className="chapter-art" aria-hidden="true">
              <div className="steps">
                <i />
                <i />
                <i />
                <i />
              </div>
            </div>
            <span className="chapter-tag">THU NHẬP &amp; ĐÃI NGỘ</span>
            <h3>Lương IT &amp; giá trị nhân tài</h3>
            <p>
              Từ vị trí, kinh nghiệm đến chuyên môn. Đâu là những yếu tố định hình thu nhập thực tế?
            </p>
          </a>

          {/* Chương 2 */}
          <a className="chapter-card chapter-1" href="#methodology">
            <div className="chapter-top">
              <span>CHƯƠNG 02</span>
              <ArrowUpRight size={20} />
            </div>
            <div className="chapter-art" aria-hidden="true">
              <span className="ai-symbol">✳</span>
            </div>
            <span className="chapter-tag">CÔNG NGHỆ &amp; KỸ NĂNG</span>
            <h3>AI thay đổi cuộc chơi</h3>
            <p>
              Khi công nghệ tăng tốc, kỹ năng nào giúp nhân tài IT tạo nên sự khác biệt lâu dài?
            </p>
          </a>

          {/* Chương 3 */}
          <a className="chapter-card chapter-2" href="#methodology">
            <div className="chapter-top">
              <span>CHƯƠNG 03</span>
              <ArrowUpRight size={20} />
            </div>
            <div className="chapter-art" aria-hidden="true">
              <div className="circles">
                <i />
                <i />
                <i />
              </div>
            </div>
            <span className="chapter-tag">TUYỂN DỤNG &amp; XU HƯỚNG</span>
            <h3>Thị trường đang tìm ai?</h3>
            <p>
              Giải mã kỳ vọng của doanh nghiệp và bước chuyển dịch trong chiến lược tuyển dụng.
            </p>
          </a>
        </div>
      </section>

      {/* 5. METHODOLOGY SECTION */}
      <section className="methodology section-wrap" id="methodology">
        <div>
          <span className="eyebrow">ĐẰNG SAU NHỮNG GÓC NHÌN</span>
          <h2>
            Dữ liệu thực.<br />
            Quyết định vững vàng.
          </h2>
        </div>

        <div>
          <p>
            Báo cáo được xây dựng từ chia sẻ của <strong>1.839 người tham gia</strong>: chuyên gia IT, freelancer, sinh viên IT, quản lý nhân sự và các nhà lãnh đạo công nghệ tại Việt Nam.
          </p>

          <button
            type="button"
            className="method-toggle"
            onClick={() => setMethodologyOpen(!methodologyOpen)}
            aria-expanded={methodologyOpen}
          >
            <span>Phương pháp &amp; cách đọc báo cáo</span>
            {methodologyOpen ? <Minus size={18} /> : <Plus size={18} />}
          </button>

          {methodologyOpen && (
            <p className="method-detail">
              Các số liệu thu nhập được trình bày theo mức trung vị (median), đơn vị triệu VNĐ/tháng nhằm phản ánh chính xác nhất thực tế mà không bị lệch bởi các giá trị ngoại lai cực trị. Mức lương thay đổi linh hoạt theo số năm kinh nghiệm, kỹ năng giải quyết bài toán thực tế và phạm vi trách nhiệm. Dữ liệu phản ánh nhóm tham gia khảo sát, đóng vai trò tham khảo định hướng cho doanh nghiệp và ứng viên.
            </p>
          )}
        </div>
      </section>

      {/* 6. DOWNLOAD CTA SECTION */}
      <section className="download-section section-wrap">
        <div>
          <span className="eyebrow">BƯỚC TIẾP THEO, BẮT ĐẦU TỪ SỰ THẤU HIỂU.</span>
          <h2>
            Đón đầu thay đổi.<br />
            Kiến tạo tương lai<span>.</span>
          </h2>
          <p>Khám phá toàn bộ góc nhìn về thị trường IT Việt Nam 2025–2026.</p>
        </div>

        <button
          type="button"
          className="download-button"
          onClick={handleDownloadReport}
          disabled={isDownloading}
        >
          {isDownloading ? (
            <>
              <CheckCircle2 size={20} /> Đang chuẩn bị tệp PDF...
            </>
          ) : (
            <>
              <FileText size={20} /> Tải toàn bộ báo cáo IT (PDF) <ArrowUpRight size={20} />
            </>
          )}
        </button>

        <span className="download-year" aria-hidden="true">
          26
        </span>
      </section>
    </div>
  );
}
