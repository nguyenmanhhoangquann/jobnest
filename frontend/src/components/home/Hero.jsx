import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaSearch, FaMapMarkerAlt, FaChevronDown, FaGamepad, FaTrophy } from 'react-icons/fa';
import FlappyBirdModal from '../common/FlappyBirdModal.jsx';

const SUGGESTED_TAGS = [
  'AI',
  'Cloud',
  'SQL',
  'Security',
  'Java',
  'AWS',
  'Design',
  'Tester',
  'React',
];

const CITIES = [
  { value: 'all', label: 'Tất cả thành phố' },
  { value: 'ha-noi', label: 'Hà Nội' },
  { value: 'ho-chi-minh', label: 'TP. Hồ Chí Minh' },
  { value: 'da-nang', label: 'Đà Nẵng' },
  { value: 'hai-phong', label: 'Hải Phòng' },
  { value: 'can-tho', label: 'Cần Thơ' },
];

export default function Hero() {
  const [keyword, setKeyword] = useState('');
  const [area, setArea] = useState('all');
  const [isGameOpen, setIsGameOpen] = useState(false);
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.append('keyword', keyword.trim());
    if (area && area !== 'all') params.append('area', area);
    navigate(`/jobs/search?${params.toString()}`);
  };

  const handleTagClick = (tag) => {
    navigate(`/jobs/search?keyword=${encodeURIComponent(tag)}`);
  };

  return (
    <section className="hero-section--itsearch">
      <div className="itsearch-container">
        {/* 1. Tiêu đề chính & Khối Thách thức Mini Game Phá Đảo 1 Triệu */}
        <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 mb-3">
          <h1 className="itsearch-headline mb-0">
            1.250+ Việc làm IT dành cho Developer <span className="itsearch-headline-highlight">"Chất"</span>
          </h1>

          {/* Banner Mini Game Flappy Bird Thu Hút - Nhận 1 Triệu */}
          <div
            onClick={() => setIsGameOpen(true)}
            role="button"
            className="d-flex align-items-center gap-3 px-3 py-2 text-white shadow-sm"
            style={{
              background: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 50%, #4338CA 100%)',
              border: '1.5px solid #F59E0B',
              borderRadius: '6px',
              cursor: 'pointer',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 6px 16px rgba(245, 158, 11, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'none';
              e.currentTarget.style.boxShadow = 'none';
            }}
            title="Click để chơi ngay Flappy Bird!"
          >
            <div
              className="d-flex align-items-center justify-content-center bg-warning text-dark rounded-circle"
              style={{ width: '38px', height: '38px', flexShrink: 0 }}
            >
              <FaGamepad size={20} />
            </div>
            <div>
              <div className="d-flex align-items-center gap-1">
                <span className="badge bg-danger text-uppercase" style={{ fontSize: '10px', letterSpacing: '0.04em' }}>
                  Mini Game
                </span>
                <span className="fw-black text-warning small">THỬ THÁCH PHÁ ĐẢO</span>
              </div>
              <div style={{ fontSize: '12.5px', fontWeight: 700, lineHeight: 1.3 }}>
                Phá đảo nhận ngay <span className="text-warning">1.000.000 VNĐ</span>!
              </div>
            </div>
            <div className="d-none d-lg-block">
              <span className="btn btn-warning btn-sm fw-bold px-2 py-1" style={{ fontSize: '11px', borderRadius: '4px' }}>
                Chơi ngay
              </span>
            </div>
          </div>
        </div>

        {/* 2. Thanh tìm kiếm khung chuẩn ITviec (K tròn, bo góc kỹ thuật 6px) */}
        <form className="itsearch-bar itsearch-bar--tech" onSubmit={handleSearch}>
          {/* Dropdown địa điểm */}
          <div className="itsearch-location-wrap itsearch-location-wrap--tech">
            <FaMapMarkerAlt className="itsearch-location-icon" />
            <select
              className="itsearch-location-select"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              aria-label="Chọn thành phố"
            >
              {CITIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <FaChevronDown className="itsearch-location-chevron" />
          </div>

          <div className="itsearch-divider" />

          {/* Ô nhập từ khóa kỹ năng / chức danh / công ty */}
          <div className="itsearch-input-wrap">
            <input
              type="text"
              className="itsearch-input"
              placeholder="Nhập từ khóa kỹ năng (Java, iOS...), chức danh, công ty..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              aria-label="Nhập từ khóa kỹ năng, chức danh hoặc công ty"
            />
          </div>

          {/* Nút Tìm kiếm cam chuẩn ITviec bo góc nhẹ 6px (K tròn) */}
          <button type="submit" className="itsearch-btn itsearch-btn--tech">
            <FaSearch size={14} />
            <span>Tìm kiếm</span>
          </button>
        </form>

        {/* 4. Dải từ khóa gợi ý (Suggestions for you dạng Tech Chips k tròn) */}
        <div className="itsearch-suggestions">
          <span className="itsearch-suggestions-label">Gợi ý dành cho bạn:</span>
          <div className="d-flex flex-wrap gap-2">
            {SUGGESTED_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                className="itsearch-tag-chip itsearch-tag-chip--tech"
                onClick={() => handleTagClick(tag)}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Modal Game Flappy Bird Thách Thức 1 Triệu */}
      <FlappyBirdModal
        isOpen={isGameOpen}
        onClose={() => setIsGameOpen(false)}
      />
    </section>
  );
}
