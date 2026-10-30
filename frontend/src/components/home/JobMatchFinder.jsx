import React, { useMemo, useState } from 'react';
import { ArrowRight, Bookmark, Check, MapPin, RotateCcw, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

const roles = [
  { id: 'tech', title: 'Công nghệ & IT', detail: 'Code, dữ liệu, sản phẩm số', icon: '</>' },
  { id: 'marketing', title: 'Marketing', detail: 'Sáng tạo, thương hiệu, tăng trưởng', icon: '✳' },
  { id: 'sales', title: 'Kinh doanh', detail: 'Tư vấn, khách hàng, phát triển', icon: '↗' },
];

const experiences = ['Mới bắt đầu', '1–3 năm', '3–5 năm', 'Trên 5 năm'];
const cities = ['Tất cả địa điểm', 'Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng'];
const styles = ['Tại văn phòng', 'Linh hoạt', 'Từ xa'];

const jobs = [
  {
    title: 'Fullstack Developer (NodeJS / ReactJS / SQL Server)',
    company: 'CÔNG TY CỔ PHẦN MISA',
    city: 'Hà Nội',
    salary: '20 – 35 triệu',
    category: 'tech',
    tags: ['ReactJS', 'NodeJS', 'SQL Server'],
    match: 96,
  },
  {
    title: 'Trade Marketing Manager / Trưởng phòng Trade Marketing',
    company: 'HSC SMART RETAIL VIỆT NAM',
    city: 'TP. Hồ Chí Minh',
    salary: '15 – 18 triệu',
    category: 'marketing',
    tags: ['Marketing', 'Bán lẻ', 'Chiến lược'],
    match: 91,
  },
  {
    title: 'Nhân viên kinh doanh / Sales Consultant (Night Shift)',
    company: 'MAC MARKETING',
    city: 'TP. Hồ Chí Minh',
    salary: '30 – 60 triệu',
    category: 'sales',
    tags: ['Tư vấn', 'Khách hàng', 'Full-time'],
    match: 94,
  },
  {
    title: 'Nhân viên kinh doanh & Marketing Online - Ngành Thủy Sản',
    company: 'INTRON LIFE SCIENCES VIỆT NAM',
    city: 'TP. Hồ Chí Minh',
    salary: 'Thỏa thuận',
    category: 'marketing',
    tags: ['Marketing online', 'Kinh doanh'],
    match: 87,
  },
  {
    title: 'Nhân viên kinh doanh thiết bị tự động hóa',
    company: 'THƯƠNG MẠI DỊCH VỤ KỸ THUẬT BIA',
    city: 'TP. Hồ Chí Minh',
    salary: 'Thỏa thuận',
    category: 'sales',
    tags: ['B2B', 'Tư vấn', 'Kỹ thuật'],
    match: 89,
  },
  {
    title: 'Phát triển kinh doanh sàn SPC Vân Gỗ',
    company: 'MOTIF VIETNAM',
    city: 'Hà Nội',
    salary: 'Từ 15 triệu',
    category: 'sales',
    tags: ['Phát triển kinh doanh', 'Thị trường'],
    match: 85,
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
  const [role, setRole] = useState('tech');
  const [experience, setExperience] = useState('Mới bắt đầu');
  const [city, setCity] = useState('Tất cả địa điểm');
  const [style, setStyle] = useState('Linh hoạt');
  const [showResults, setShowResults] = useState(false);

  const recommendations = useMemo(
    () => jobs.filter((job) => job.category === role && (city === 'Tất cả địa điểm' || job.city === city)),
    [role, city]
  );
  const roleLabel = roles.find((item) => item.id === role)?.title ?? roles[0].title;

  function reset() {
    setRole('tech');
    setExperience('Mới bắt đầu');
    setCity('Tất cả địa điểm');
    setStyle('Linh hoạt');
    setShowResults(false);
  }

  return (
    <div className="finder-shell">
      <div className="finder-content">
        {!showResults ? (
          <div className="finder-form">
            <div className="finder-form-header">
              <div>
                <span className="form-kicker">CHỌN TIÊU CHÍ</span>
                <h3>Bạn muốn thử sức ở đâu?</h3>
                <p>Chọn một hướng đi đang khiến bạn tò mò.</p>
              </div>
              <div className="form-sparkle">
                <Sparkles size={20} />
              </div>
            </div>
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
            <div className="finder-fields">
              <div className="field-block">
                <label htmlFor="experience">KINH NGHIỆM CỦA BẠN</label>
                <div className="choice-row" id="experience" role="group" aria-label="Chọn kinh nghiệm">
                  {experiences.map((item) => (
                    <ChoiceButton key={item} selected={experience === item} onClick={() => setExperience(item)}>
                      {item}
                    </ChoiceButton>
                  ))}
                </div>
              </div>
              <div className="field-block">
                <label>ĐỊA ĐIỂM BẠN QUAN TÂM</label>
                <div className="choice-row city-row" role="group" aria-label="Chọn địa điểm">
                  {cities.map((item) => (
                    <ChoiceButton key={item} selected={city === item} onClick={() => setCity(item)}>
                      {item === 'Tất cả địa điểm' ? (
                        <>
                          <MapPin size={13} /> {item}
                        </>
                      ) : (
                        item
                      )}
                    </ChoiceButton>
                  ))}
                </div>
              </div>
              <div className="field-block">
                <label>KIỂU LÀM VIỆC</label>
                <div className="choice-row" role="group" aria-label="Chọn kiểu làm việc">
                  {styles.map((item) => (
                    <ChoiceButton key={item} selected={style === item} onClick={() => setStyle(item)}>
                      {item}
                    </ChoiceButton>
                  ))}
                </div>
              </div>
            </div>
            <div className="finder-form-footer">
              <p>
                <span className="privacy-dot" /> Không lưu thông tin cá nhân. Chỉ dùng lựa chọn để gợi ý việc làm.
              </p>
              <button className="find-matches-button" type="button" onClick={() => setShowResults(true)}>
                Tìm cơ hội phù hợp <ArrowRight size={17} />
              </button>
            </div>
          </div>
        ) : (
          <div className="results-view" aria-live="polite">
            <div className="results-header">
              <div>
                <span className="form-kicker">GỢI Ý DÀNH CHO BẠN</span>
                <h3>
                  Hướng đi {roleLabel}
                  <br />
                  <span>có tín hiệu tốt.</span>
                </h3>
                <p>
                  {experience} <span>·</span> {city} <span>·</span> {style}
                </p>
              </div>
              <div className="match-orb">
                <Sparkles size={20} />
                <strong>{recommendations.length}</strong>
                <small>
                  cơ hội
                  <br />
                  đang mở
                </small>
              </div>
            </div>
            {recommendations.length > 0 ? (
              <div className="recommendation-list">
                {recommendations.map((job) => (
                  <article className="recommendation-card" key={job.title}>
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
                        <span>{job.salary}</span>
                      </div>
                    </div>
                    <Link to="/jobs" className="recommendation-save" aria-label={`Xem việc làm ${job.title}`}>
                      <Bookmark size={17} />
                      <span>Chi tiết</span>
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <div className="no-recommendations">
                <span className="no-results-icon">
                  <Sparkles size={19} />
                </span>
                <strong>Chưa có tin nổi bật khớp hoàn toàn.</strong>
                <p>Hãy mở rộng địa điểm hoặc xem tất cả việc làm đang tuyển trên JobNest.</p>
                <Link to="/jobs">
                  Khám phá tất cả việc làm <ArrowRight size={15} />
                </Link>
              </div>
            )}
            <div className="results-footer">
              <p>
                <span className="privacy-dot" /> Gợi ý dựa trên các tin nổi bật hiện có trên JobNest.
              </p>
              <button type="button" onClick={reset}>
                <RotateCcw size={15} /> Thay đổi lựa chọn
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
