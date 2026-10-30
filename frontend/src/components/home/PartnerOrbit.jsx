import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useScrollProgress } from '../../hooks/useScrollProgress.js';

const partners = [
  { name: 'MISA', industry: 'Phần mềm & công nghệ', x: 26, y: 20, size: 70, style: 'wm-bold' },
  { name: 'HSC', industry: 'Bán lẻ thông minh', x: 50, y: 15, size: 62, style: 'wm-serif' },
  { name: 'MAC', industry: 'Marketing', x: 72, y: 26, size: 80, style: 'wm-wide' },
  { name: 'Intron', industry: 'Khoa học đời sống', x: 28, y: 43, size: 88, style: 'wm-light' },
  { name: 'Motif', industry: 'Vật liệu nội thất', x: 50, y: 37, size: 86, style: 'wm-italic' },
  { name: 'BIA Tech', industry: 'Tự động hóa', x: 59, y: 58, size: 62, style: 'wm-mono' },
  { name: 'NestPay', industry: 'Ngân hàng số', x: 81, y: 52, size: 120, style: 'wm-bold' },
  { name: 'Lumen', industry: 'Thương mại điện tử', x: 42, y: 66, size: 94, style: 'wm-ring' },
  { name: 'Orbit', industry: 'Logistics', x: 17, y: 69, size: 98, style: 'wm-wide' },
  { name: 'Vina AI', industry: 'Trí tuệ nhân tạo', x: 48, y: 85, size: 86, style: 'wm-mono' },
  { name: 'Halo', industry: 'Truyền thông', x: 70, y: 80, size: 98, style: 'wm-light' },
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
                      <span>{partner.industry}</span>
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
