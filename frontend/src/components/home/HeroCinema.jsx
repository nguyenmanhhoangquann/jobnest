import React, { useState } from 'react';
import { useScrollProgress } from '../../hooks/useScrollProgress.js';

export default function HeroCinema() {
  const videoRef = React.useRef(null);
  const ref = useScrollProgress();

  React.useEffect(() => {
    // Luôn đảm bảo video bắt đầu phát từ giây 0 mỗi khi F5
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
  }, []);

  return (
    <section className="cinema" ref={ref} aria-label="Giới thiệu JobNest">
      <div className="cinema-stage">
        {/* Video nhân vật sạch: phát 1 lần rồi tự dừng ở khung hình cuối */}
        <video
          ref={videoRef}
          className="cinema-video"
          autoPlay
          muted
          playsInline
          preload="auto"
          src="/media/video_nhan_vat_khong_logo.mp4"
          aria-hidden="true"
          tabIndex={-1}
        />

        <div className="cinema-vignette" aria-hidden="true" />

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
