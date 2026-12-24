import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FaBell,
  FaCheckCircle,
  FaExclamationCircle,
  FaExclamationTriangle,
  FaTimes,
} from 'react-icons/fa';
import '../../styles/toast.css';

let toastSubscriber = null;

const VALID_TYPES = new Set(['success', 'error', 'warning', 'info']);

const normalizeType = (type) => {
  const key = String(type || 'info').toLowerCase();
  return VALID_TYPES.has(key) ? key : 'info';
};

const TYPE_META = {
  success: {
    defaultTitle: 'Thành công',
    icon: <FaCheckCircle size={17} />,
  },
  error: {
    defaultTitle: 'Cảnh báo',
    icon: <FaExclamationCircle size={17} />,
  },
  warning: {
    defaultTitle: 'Lưu ý',
    icon: <FaExclamationTriangle size={16} />,
  },
  info: {
    defaultTitle: 'Thông báo JobNest',
    icon: <FaBell size={15} />,
  },
};

/**
 * Hiển thị thông báo nổi nhỏ gọn theo tông màu chủ đạo JobNest.
 * @param {'success'|'error'|'warning'|'info'} type - Loại thông báo
 * @param {string} message - Nội dung thông báo
 * @param {string} [title] - Tiêu đề phụ (tùy chọn)
 * @param {number} [duration=4000] - Thời gian hiển thị (ms)
 * @param {{label: string, to?: string, onClick?: Function}} [action] - Nút thao tác nhanh (ví dụ: Mở Thùng rác)
 */
export const showToast = (type, message, title = '', duration = 4000, action = null) => {
  if (toastSubscriber) {
    toastSubscriber({
      id: Date.now() + Math.random().toString(36).substring(2, 6),
      type: normalizeType(type),
      message,
      title,
      duration,
      action,
      closing: false,
    });
  }
};

export default function ToastHost() {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    toastSubscriber = (toast) => {
      setToasts((prev) => {
        const duplicate = prev.some(
          (t) => !t.closing && t.type === toast.type && t.message === toast.message
        );
        if (duplicate) return prev;
        return [...prev.slice(-1), toast];
      });
    };
    return () => {
      toastSubscriber = null;
    };
  }, []);

  const handleClose = useCallback((id) => {
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, closing: true } : t))
    );
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 240);
  }, []);

  return (
    <div className="jn-toast-container" role="region" aria-label="Thông báo hệ thống">
      {toasts.map((item) => (
        <ToastItem
          key={item.id}
          item={item}
          onClose={handleClose}
        />
      ))}
    </div>
  );
}

function ToastItem({ item, onClose }) {
  const navigate = useNavigate();
  const duration = Math.max(Number(item.duration) || 4000, 1200);
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(duration);
  const startedAtRef = useRef(Date.now());
  const timerRef = useRef(null);

  const scheduleAutoClose = useCallback(
    (ms) => {
      clearTimeout(timerRef.current);
      startedAtRef.current = Date.now();
      timerRef.current = setTimeout(() => {
        onClose(item.id);
      }, Math.max(ms, 0));
    },
    [item.id, onClose]
  );

  useEffect(() => {
    scheduleAutoClose(remainingRef.current);
    return () => clearTimeout(timerRef.current);
  }, [scheduleAutoClose]);

  const handleMouseEnter = () => {
    if (paused) return;
    clearTimeout(timerRef.current);
    const elapsed = Date.now() - startedAtRef.current;
    remainingRef.current = Math.max(remainingRef.current - elapsed, 300);
    setPaused(true);
  };

  const handleMouseLeave = () => {
    if (!paused) return;
    setPaused(false);
    scheduleAutoClose(remainingRef.current);
  };

  const meta = TYPE_META[item.type] || TYPE_META.info;
  const titleText = String(item.title || meta.defaultTitle).replace(/^\[\s*|\s*\]$/g, '');

  return (
    <div
      className={`jn-toast-card jn-toast-card--${item.type} ${item.closing ? 'jn-toast-card--closing' : ''} ${paused ? 'jn-toast-card--paused' : ''}`}
      role="alert"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="jn-toast-accent" aria-hidden="true" />

      <div className={`jn-toast-icon jn-toast-icon--${item.type}`} aria-hidden="true">
        {meta.icon}
      </div>

      <div className="jn-toast-content">
        <div className="jn-toast-title-row">
          <span className={`jn-toast-dot jn-toast-dot--${item.type}`} aria-hidden="true" />
          <span className={`jn-toast-title jn-toast-title--${item.type}`}>{titleText}</span>
        </div>
        <div className="jn-toast-message">{item.message}</div>
        {item.action?.label && (
          <button
            type="button"
            className={`jn-toast-action-btn jn-toast-action-btn--${item.type}`}
            onClick={() => {
              if (typeof item.action.onClick === 'function') {
                item.action.onClick();
              } else if (item.action.to) {
                navigate(item.action.to);
              }
              onClose(item.id);
            }}
          >
            {item.action.label}
          </button>
        )}
      </div>

      <button
        type="button"
        className="jn-toast-close"
        onClick={() => onClose(item.id)}
        aria-label="Đóng thông báo"
      >
        <FaTimes size={11} />
      </button>

      <div
        className={`jn-toast-progress jn-toast-progress--${item.type}`}
        style={{ animationDuration: `${duration}ms` }}
      />
    </div>
  );
}
