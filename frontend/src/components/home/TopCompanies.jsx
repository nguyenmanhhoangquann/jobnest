import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FaChevronLeft,
  FaChevronRight,
  FaBriefcase,
  FaCheckCircle,
} from 'react-icons/fa';
import companyApi from '../../api/companyApi.js';
import posterFeaturedImg from '../../assets/poster-featured.jpg';
import proCompanyBannerImg from '../../assets/pro-company-banner.jpg';

const COMPANY_TABS = [
  'Tất cả',
  'Ngân hàng',
  'Bất động sản',
  'Xây dựng',
  'IT - Phần mềm',
  'Tài chính',
  'Bán lẻ - Hàng tiêu dùng - FMCG',
  'Sản xuất',
];

export default function TopCompanies() {
  const [activeTab, setActiveTab] = useState('Tất cả');
  const [companies, setCompanies] = useState([]);
  const scrollRef = useRef(null);

  useEffect(() => {
    let active = true;
    companyApi
      .getCompanies()
      .then((list) => {
        if (!active || !Array.isArray(list)) return;
        const mapped = list
          .filter((c) => String(c.status || '').toUpperCase() !== 'SUSPENDED')
          .map((c) => ({
            id: c.id,
            name: c.name || 'Doanh nghiệp JobNest',
            industry: c.industry || 'Đa ngành',
            size: c.size || '200 - 500 nhân sự',
            tagline: c.headline || c.description || 'Đối tác tuyển dụng đã xác thực trên nền tảng JobNest',
            statusTag: c.verified ? 'Đã xác thực' : 'Đối tác',
            logo: c.logo || '',
            cover: c.cover || '',
            openJobs: Array.isArray(c.jobs) ? c.jobs.length : 0,
            verified: c.verified !== false,
          }))
          .sort((a, b) => b.openJobs - a.openJobs);
        setCompanies(mapped);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const tabLower = activeTab.toLowerCase();
    return companies
      .filter((c) => {
        if (activeTab === 'Tất cả') return true;
        const ind = (c.industry || '').toLowerCase();
        if (tabLower.includes('it')) return ind.includes('it') || ind.includes('phần mềm') || ind.includes('công nghệ') || ind.includes('viễn thông');
        if (tabLower.includes('ngân hàng')) return ind.includes('ngân hàng') || ind.includes('tài chính');
        if (tabLower.includes('bất động sản')) return ind.includes('bất động sản');
        if (tabLower.includes('xây dựng')) return ind.includes('xây dựng');
        if (tabLower.includes('tài chính')) return ind.includes('tài chính') || ind.includes('chứng khoán') || ind.includes('bảo hiểm');
        if (tabLower.includes('fmcg') || tabLower.includes('bán lẻ')) return ind.includes('fmcg') || ind.includes('tiêu dùng') || ind.includes('bán lẻ');
        if (tabLower.includes('sản xuất')) return ind.includes('sản xuất') || ind.includes('công nghiệp');
        return ind.includes(tabLower);
      })
      .slice(0, 6);
  }, [companies, activeTab]);

  const scrollTabs = (direction) => {
    if (scrollRef.current) {
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -200 : 200,
        behavior: 'smooth',
      });
    }
  };

  return (
    <section className="top-companies-section py-4">
      <div className="container-app">
        {/* Khung duy nhất bao bọc toàn bộ Thương hiệu lớn tiêu biểu và các công ty */}
        <div className="top-companies-box p-3 p-md-4">
          {/* 1. Banner có ảnh JobNest làm nền nhìn rõ, không có chữ Pro Company, bỏ Pro ở sau JobNest */}
          <div className="brand-header-banner p-4 rounded-4 mb-3 position-relative overflow-hidden">
            {/* Ảnh banner nền JobNest nhìn rõ ràng */}
            <img
              src={proCompanyBannerImg}
              alt="Thương hiệu lớn tiêu biểu"
              className="brand-header-banner__bg"
              loading="lazy"
            />
            <div className="brand-header-banner__overlay" />

            <div className="position-relative z-2">
              <h2 className="brand-header-title mb-2">Thương hiệu lớn tiêu biểu</h2>
              <p className="brand-header-desc mb-0">
                Hàng trăm thương hiệu lớn tiêu biểu đang tuyển dụng trên JobNest
              </p>
            </div>
          </div>

          {/* 2. Dải button tab lọc ngành nghề nằm bên dưới banner trên nền trắng */}
          <div className="d-flex align-items-center justify-content-between gap-3 mb-4">
            <div className="company-tabs-track flex-grow-1" ref={scrollRef}>
              {COMPANY_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  className={`company-tab-pill ${activeTab === tab ? 'company-tab-pill--active' : ''}`}
                  onClick={() => setActiveTab(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Nút mũi tên điều hướng tròn nhỏ bên phải */}
            <div className="d-flex gap-1 flex-shrink-0">
              <button
                type="button"
                className="circle-nav-btn circle-nav-btn--sm"
                onClick={() => scrollTabs('left')}
                aria-label="Cuộn tab sang trái"
              >
                <FaChevronLeft size={11} />
              </button>
              <button
                type="button"
                className="circle-nav-btn circle-nav-btn--sm"
                onClick={() => scrollTabs('right')}
                aria-label="Cuộn tab sang phải"
              >
                <FaChevronRight size={11} />
              </button>
            </div>
          </div>

          {/* 3. Phần thân: Cột trái (Tấm poster nguyên bản không nằm trong ô nào, click sang /jobs) + Cột phải (2 công ty / hàng ngang) */}
          <div className="row g-4 align-items-start">
            {/* Cột trái: Poster độc lập, không bị co giật/lệch khi đổi tab */}
            <div className="col-12 col-lg-4">
              <Link
                to="/jobs"
                className="featured-poster-link d-block"
                title="Khám phá ngay 2000+ việc làm hấp dẫn"
              >
                <img
                  src={posterFeaturedImg}
                  alt="2000+ Việc làm phổ thông thu nhập hấp dẫn - Khám phá ngay"
                  className="featured-poster-img shadow-sm"
                  loading="lazy"
                />
              </Link>
            </div>

            {/* Cột phải: Đúng 6 công ty (3 hàng x 2 cột), độ rộng căn vừa vặn với poster */}
            <div className="col-12 col-lg-8">
              <div className="row g-3 row-cols-1 row-cols-md-2">
                {filtered.map((company) => (
                  <div key={company.id} className="col">
                    <div className="company-card h-100 d-flex flex-column">
                      {/* Ảnh bìa */}
                      <div className="company-card__cover" style={{ background: 'linear-gradient(135deg, #1E293B 0%, #334155 100%)' }}>
                        <img
                          src={company.cover}
                          alt=""
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                        <div className="company-card__cover-overlay" />
                      </div>

                      {/* Logo & Thông tin */}
                      <div className="company-card__body p-3 pt-0 flex-grow-1 d-flex flex-column">
                        <div className="company-card__logo-wrap position-relative">
                          <img 
                            src={company.logo} 
                            alt={company.name} 
                            className="company-card__logo" 
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                              if (e.currentTarget.nextElementSibling) {
                                e.currentTarget.nextElementSibling.style.display = 'flex';
                              }
                            }}
                          />
                          <div 
                            className="company-card__logo-fallback fw-bold text-dark d-none align-items-center justify-content-center w-100 h-100 rounded-3 bg-light"
                            style={{ fontSize: '18px' }}
                          >
                            {company.name.charAt(0).toUpperCase()}
                          </div>
                        </div>

                        <h3 className="company-card__name mt-2 mb-1 d-inline-flex align-items-center gap-1.5" title={company.name}>
                          <Link to={`/companies?id=${company.id}`} className="text-dark text-decoration-none text-truncate">
                            {company.name}
                          </Link>
                          <FaCheckCircle className="text-success flex-shrink-0" size={13} title="Doanh nghiệp xác thực" />
                        </h3>

                        {/* Wellfound style tags: size & status */}
                        <div className="d-flex flex-wrap align-items-center gap-1 mb-2">
                          {company.size && (
                            <span className="badge-company-tag badge-company-tag--size">
                              {company.size}
                            </span>
                          )}
                          {company.statusTag && (
                            <span className="badge-company-tag badge-company-tag--status">
                              {company.statusTag}
                            </span>
                          )}
                        </div>

                        {/* 1-line mission / tagline */}
                        {company.tagline && (
                          <p className="company-card__tagline text-muted small mb-3">
                            {company.tagline}
                          </p>
                        )}

                        <div className="mt-auto pt-2 border-top d-flex align-items-center justify-content-between">
                          <span
                            className="badge font-monospace fw-semibold"
                            style={{ backgroundColor: '#FEF3C7', color: '#92400E' }}
                          >
                            <FaBriefcase className="me-1" size={10} />
                            {company.openJobs} việc làm đang tuyển
                          </span>

                          <Link
                            to={`/companies?id=${company.id}`}
                            className="btn btn-sm btn-outline-dark fw-semibold"
                          >
                            Xem việc làm →
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
