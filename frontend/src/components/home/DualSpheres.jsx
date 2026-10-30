import React from 'react';
import { useScrollProgress } from '../../hooks/useScrollProgress.js';

export default function DualSpheres() {
  const ref = useScrollProgress();

  return (
    <section className="spheres" id="hai-phia" ref={ref} aria-labelledby="spheres-title">
      <div className="spheres-stage">
        <div className="spheres-curtains" aria-hidden="true" />
        <header className="section-head spheres-head">
          <span className="section-index">01</span>
          <span className="section-stem" aria-hidden="true" />
          <h2 id="spheres-title">Hai phía, một điểm hẹn</h2>
          <p>Người tìm việc và nhà tuyển dụng bắt đầu từ hai thế giới khác nhau. JobNest là nơi hai quỹ đạo ấy gặp nhau.</p>
        </header>

        <div className="sphere-wrap sphere-wrap-left" aria-hidden="true">
          <div className="sphere-orbit sphere-orbit-a" />
          <div className="sphere-orbit sphere-orbit-b"><i /></div>
          <div className="sphere sphere-orange" />
          <div className="sphere-moon sphere-moon-orange" />
          <div className="sphere-pedestal" />
        </div>

        <div className="spheres-core" aria-hidden="true">
          <span className="spheres-core-ring" />
          <span className="cine-brand-mark cine-brand-mark-large"><i /><i /><i /></span>
        </div>

        <div className="sphere-wrap sphere-wrap-right" aria-hidden="true">
          <div className="sphere-hex" />
          <div className="sphere sphere-blue" />
          <div className="sphere-moon sphere-moon-blue" />
          <div className="sphere-beam" />
          <div className="sphere-pedestal" />
        </div>

        <a className="sphere-label sphere-label-left" href="#job-finder">Ứng viên</a>
        <a className="sphere-label sphere-label-right" href="#doi-tac">Nhà tuyển dụng</a>
      </div>
    </section>
  );
}
