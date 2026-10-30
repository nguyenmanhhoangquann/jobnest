import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useScrollProgress } from '../../hooks/useScrollProgress.js';

const partners = [
  { name: 'FPT', fullName: 'FPT Software & Telecom', industry: 'Công nghệ & Chuyển đổi số', x: 26, y: 20, size: 76, style: 'wm-bold' },
  { name: 'Viettel', fullName: 'Tập đoàn Viettel', industry: 'Viễn thông & Giải pháp số', x: 50, y: 15, size: 78, style: 'wm-serif' },
  { name: 'Vinamilk', fullName: 'Công ty Cổ phần Vinamilk', industry: 'Hàng tiêu dùng & Bán lẻ', x: 74, y: 25, size: 84, style: 'wm-wide' },
  { name: 'MB Bank', fullName: 'Ngân hàng TMCP Quân Đội', industry: 'Tài chính - Ngân hàng số', x: 27, y: 43, size: 88, style: 'wm-bold' },
  { name: 'MISA', fullName: 'Công ty Cổ phần MISA', industry: 'Phần mềm kế toán & SaaS', x: 50, y: 37, size: 82, style: 'wm-italic' },
  { name: 'Toshiba', fullName: 'Toshiba Software Việt Nam', industry: 'Hệ thống nhúng & IoT', x: 60, y: 58, size: 74, style: 'wm-mono' },
  { name: 'VIB', fullName: 'Ngân hàng Quốc Tế VIB', industry: 'Ngân hàng bán lẻ số', x: 81, y: 52, size: 90, style: 'wm-bold' },
  { name: 'Vinhomes', fullName: 'Tập đoàn Vinhomes', industry: 'Bất động sản & Đô thị', x: 42, y: 66, size: 92, style: 'wm-ring' },
  { name: 'Hòa Phát', fullName: 'Tập đoàn Hòa Phát', industry: 'Sản xuất công nghiệp', x: 17, y: 69, size: 94, style: 'wm-wide' },
  { name: 'SSI', fullName: 'Chứng khoán SSI', industry: 'Tài chính & Quản lý quỹ', x: 48, y: 85, size: 82, style: 'wm-mono' },
  { name: 'Concentrix', fullName: 'Concentrix Vietnam', industry: 'Dịch vụ BPO & Trải nghiệm KH', x: 70, y: 80, size: 96, style: 'wm-light' },
];

export default function PartnerOrbit() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [count, setCount] = useState(0);
  const ref = useScrollProgress(() => {
    const element = ref.current;
    if (!element) return;
    const entered = (window.innerHeight - element.getBoundingClientRect().top) / (window.innerHeight * 0.9);
    setCount(Math.round(Math.min(1, Math.max(0, entered)) * 100));
  });

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => setActive((index) => (index + 1) % partners.length), 2200);
    return () => window.clearInterval(timer);
  }, [paused]);

  const visibleStart = Math.min(Math.max(active - 2, 0), partners.length - 6);
  const visible = partners.slice(visibleStart, visibleStart + 6);

  return (
    <section className="partners" id="doi-tac" ref={ref} aria-labelledby="partners-title">
      <header className="section-head">
        <span className="section-index">03</span>
        <span className="section-stem" aria-hidden="true" />
        <h2 id="partners-title">Ai đang tuyển cùng JobNest?</h2>
        <p>
          Chúng tôi đồng hành cùng những doanh nghiệp dám đổi mới và không ngừng nâng chuẩn, để mỗi ứng viên được kết nối với
          nơi đang dẫn đầu trong lĩnh vực của mình.
        </p>
      </header>

      <div className="partners-grid" onMouseLeave={() => setPaused(false)}>
        <div className="orbit-disc" aria-hidden="true">
          <svg className="orbit-rings" viewBox="0 0 500 500">
            <circle cx="250" cy="250" r="246" className="orbit-ring-outer" />
            <circle cx="250" cy="250" r="228" className="orbit-ring-inner" />
            <circle cx="250" cy="250" r="228" className="orbit-arc orbit-arc-a" pathLength="100" />
            <circle cx="250" cy="250" r="246" className="orbit-arc orbit-arc-b" pathLength="100" />
          </svg>
          {partners.map((partner, index) => (
            <span
              key={partner.name}
              className={`orbit-bubble${index === active ? ' orbit-bubble-active' : ''}`}
              style={{
                left: `${partner.x}%`,
                top: `${partner.y}%`,
                width: partner.size,
                height: partner.size,
                animationDelay: `${index * -0.7}s`,
              }}
            >
              <b className={partner.style}>{partner.name}</b>
            </span>
          ))}
        </div>

        <div className="partners-board">
          <p className="partners-count"><span>{count}</span>+</p>
          <p className="partners-lede">Doanh nghiệp đã tìm được ứng viên cùng chung khát vọng qua JobNest.</p>
          <div className="partners-list-wrap">
            <ul className="partners-list" onMouseEnter={() => setPaused(true)}>
              {visible.map((partner) => {
                const index = partners.indexOf(partner);
                return (
                  <li key={partner.name}>
                    <button
                      type="button"
                      className={index === active ? 'partner-row partner-row-active' : 'partner-row'}
                      onMouseEnter={() => setActive(index)}
                      onFocus={() => {
                        setPaused(true);
                        setActive(index);
                      }}
                      onClick={() => setActive(index)}
                    >
                      <div className="d-flex flex-column gap-0.5">
                        <strong style={{ fontSize: '15px', color: index === active ? '#ffffff' : '#e2e8f0' }}>
                          {partner.fullName || partner.name}
                        </strong>
                        <span style={{ fontSize: '12px', color: '#94a3b8' }}>{partner.industry}</span>
                      </div>
                      <b className={partner.style}>{partner.name}</b>
                    </button>
                  </li>
                );
              })}
            </ul>
            <span className="partners-track" aria-hidden="true">
              <i style={{ height: `${100 / partners.length}%`, transform: `translateY(${active * 100}%)` }} />
            </span>
          </div>
        </div>
      </div>

      <a className="partners-link" href="#job-finder">
        <span className="partners-link-ring" aria-hidden="true"><ArrowLeft size={18} /></span>
        <span className="partners-link-line" aria-hidden="true" />
        Xem cơ hội dành cho bạn
      </a>
    </section>
  );
}
