import React, { useEffect, useRef, useState } from 'react';
import { useScrollProgress } from '../../hooks/useScrollProgress.js';

const FRAMES_20 = [
  '/media/frames20/anh_01_0.00s.png',
  '/media/frames20/anh_02_0.21s.png',
  '/media/frames20/anh_03_0.42s.png',
  '/media/frames20/anh_04_0.62s.png',
  '/media/frames20/anh_05_0.83s.png',
  '/media/frames20/anh_06_1.04s.png',
  '/media/frames20/anh_07_1.25s.png',
  '/media/frames20/anh_08_1.46s.png',
  '/media/frames20/anh_09_1.67s.png',
  '/media/frames20/anh_10_1.88s.png',
  '/media/frames20/anh_11_2.04s.png',
  '/media/frames20/anh_12_2.25s.png',
  '/media/frames20/anh_13_2.46s.png',
  '/media/frames20/anh_14_2.67s.png',
  '/media/frames20/anh_15_2.88s.png',
  '/media/frames20/anh_16_3.08s.png',
  '/media/frames20/anh_17_3.29s.png',
  '/media/frames20/anh_18_3.50s.png',
  '/media/frames20/anh_19_3.71s.png',
  '/media/frames20/anh_20_3.92s.png',
];

export default function HeroCinema() {
  const [frameIndex, setFrameIndex] = useState(0);
  const [scrollStarted, setScrollStarted] = useState(false);
  const videoRef = useRef(null);
  const imagesRef = useRef([]);

  // Preload toàn bộ 20 frames vào memory
  useEffect(() => {
    imagesRef.current = FRAMES_20.map((src) => {
      const img = new Image();
      img.src = src;
      return img;
    });

    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
  }, []);

  const ref = useScrollProgress((progress) => {
    // Khi người dùng bắt đầu cuộn chuột xuống (> 2%): kích hoạt chuỗi 20 lát cắt ảnh
    if (progress > 0.02) {
      setScrollStarted(true);
      const normalized = Math.min(1, Math.max(0, (progress - 0.02) / 0.98));
      const idx = Math.min(
        FRAMES_20.length - 1,
        Math.floor(normalized * FRAMES_20.length)
      );
      setFrameIndex(idx);
    } else {
      setScrollStarted(false);
      setFrameIndex(0);
    }
  });

  return (
    <section className="cinema" ref={ref} aria-label="Giới thiệu JobNest">
      <div className="cinema-stage">
        {/* Lớp 1: Video intro nhân vật khi vừa vào web / chưa cuộn */}
        <video
          ref={videoRef}
          className="cinema-video"
          style={{
            opacity: scrollStarted ? 0 : 1,
            pointerEvents: 'none',
            transition: 'opacity 0.3s ease',
          }}
          autoPlay
          muted
          playsInline
          preload="auto"
          src="/media/video_nhan_vat_khong_logo.mp4"
          aria-hidden="true"
          tabIndex={-1}
        />

        {/* Lớp 2: 20 lát cắt ảnh cửa mượt mà khi cuộn chuột */}
        <img
          className="cinema-frame-seq"
          src={FRAMES_20[frameIndex]}
          alt=""
          aria-hidden="true"
          style={{
            opacity: scrollStarted ? 1 : 0,
            transition: 'opacity 0.25s ease',
          }}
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
