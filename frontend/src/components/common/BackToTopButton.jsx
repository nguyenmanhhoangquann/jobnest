import React, { useState, useEffect } from 'react';
import { FaArrowUp } from 'react-icons/fa';
import '../../styles/back-to-top.css';

export default function BackToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY || document.documentElement.scrollTop || 0;
      setVisible(currentScrollY > 200);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    // Kiểm tra ngay khi mount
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
