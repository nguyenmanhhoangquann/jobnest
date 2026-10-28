import React, { useState, useEffect } from 'react';
import { FaArrowUp } from 'react-icons/fa';
import '../../styles/back-to-top.css';

export default function BackToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          // Hiển thị khi người dùng cuộn xuống quá 260px
          if (window.scrollY > 260) {
            setVisible(true);
          } else {
            setVisible(false);
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    // Kiểm tra vị trí cuộn ban đầu
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  return (
    <button
      type="button"
      className={`jobnest-back-to-top ${visible ? 'is-visible' : ''}`}
      onClick={scrollToTop}
      aria-label="Quay lại về đầu trang"
      title="Quay lại về đầu trang"
    >
      <FaArrowUp className="jobnest-back-to-top-icon" size={13} />
      <span className="jobnest-back-to-top-tooltip">Lên đầu trang</span>
    </button>
  );
}
