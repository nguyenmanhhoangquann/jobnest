import React from 'react';
import { useScrollProgress } from '../../hooks/useScrollProgress.js';

export default function HeroCinema() {
  const ref = useScrollProgress();

  return (
    <section className="cinema" ref={ref} aria-label="Giới thiệu JobNest">
      <div className="cinema-stage">
        <video
          className="cinema-video"
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          poster="/media/jobnest-pedestal.jpg"
          src="/media/jobnest-stage.mp4"
          aria-hidden="true"
          tabIndex={-1}
        />
        <img className="cinema-still" src="/media/jobnest-pedestal.jpg" alt="" aria-hidden="true" />
        <div className="cinema-vignette" aria-hidden="true" />

        <a className="switch-pill switch-pill-orange" href="#hai-phia">
          <span className="switch-orb" aria-hidden="true" />
          <span><small>Chuyển sang</small>Ứng viên</span>
        </a>
        <a className="switch-pill switch-pill-blue" href="#doi-tac">
          <span><small>Chuyển sang</small>Nhà tuyển dụng</span>
          <span className="switch-orb" aria-hidden="true" />
        </a>

        <div className="cinema-copy cinema-copy-one">
          <h1>Đi tìm công việc đúng gu và tìm thấy nó</h1>
          <p>
            Doanh nghiệp thành công khi tìm được những người cùng nhịp. JobNest đưa bạn đến vị trí hợp với tính cách,
            kỹ năng và mục tiêu của chính bạn.
          </p>
        </div>

        <div className="cinema-copy cinema-copy-two">
          <h2>Thành công đến từ sự đồng điệu</h2>
          <p>
            Không ai chỉ là một con số trong hồ sơ. Chúng tôi tìm hiểu kỹ điều bạn cần và điều doanh nghiệp tìm kiếm,
            để hai phía gặp nhau đúng lúc, đúng chỗ.
          </p>
        </div>

        <div className="cinema-scroll-cue" aria-hidden="true"><span /></div>
      </div>
    </section>
  );
}
