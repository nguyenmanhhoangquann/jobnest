import React, { useEffect, useRef, useState } from 'react';
import { useScrollProgress } from '../../hooks/useScrollProgress.js';

const FRAMES = [
  '/media/frames/anh_01_0.0s.png',
  '/media/frames/anh_02_0.5s.png',
  '/media/frames/anh_03_1.0s.png',
  '/media/frames/anh_04_1.5s.png',
  '/media/frames/anh_05_2.0s.png',
  '/media/frames/anh_06_2.5s.png',
  '/media/frames/anh_07_3.0s.png',
  '/media/frames/anh_08_3.5s.png',
];

export default function HeroCinema() {
  const [frameIndex, setFrameIndex] = useState(0);
  const imagesRef = useRef([]);

  // Preload toàn bộ 8 frames vào memory để cuộn tức thì không lag
  useEffect(() => {
    imagesRef.current = FRAMES.map((src) => {
      const img = new Image();
      img.src = src;
      return img;
    });
  }, []);

  const ref = useScrollProgress((progress) => {
    // Map scroll progress (0.0 -> 1.0) trực tiếp tới 8 lát cắt ảnh
    const idx = Math.min(
      FRAMES.length - 1,
      Math.floor(progress * FRAMES.length)
    );
    setFrameIndex(idx);
  });

  return (
    <section className="cinema" ref={ref} aria-label="Giới thiệu JobNest">
      <div className="cinema-stage">
        {/* Render ảnh theo frame cuộn mượt mà */}
        <img
          className="cinema-frame-seq"
          src={FRAMES[frameIndex]}
          alt=""
          aria-hidden="true"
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
