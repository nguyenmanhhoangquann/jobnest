import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  FaTimes,
  FaCheck,
  FaCheckDouble,
  FaTrashAlt,
  FaFileAlt,
  FaBell,
  FaRobot,
  FaInbox,
  FaCalendarCheck,
  FaClock,
  FaVideo,
  FaMapMarkerAlt,
  FaCheckCircle,
  FaTimesCircle,
  FaEye,
  FaExternalLinkAlt,
} from 'react-icons/fa';
import notificationApi from '../../api/notificationApi.js';
import { showToast } from '../common/ToastHost.jsx';
import {
  parseNotification,
  formatRelativeTime,
  dayGroupLabel,
} from '../../utils/notificationUtils.js';
import '../../styles/notification-drawer.css';

const KIND_META = {
  INTERVIEW: { icon: <FaCalendarCheck size={15} />, tone: 'interview', label: 'Phỏng vấn' },
  ACCEPTED: { icon: <FaCheckCircle size={15} />, tone: 'success', label: 'Kết quả' },
  REJECTED: { icon: <FaTimesCircle size={15} />, tone: 'danger', label: 'Kết quả' },
  VIEWED: { icon: <FaEye size={15} />, tone: 'info', label: 'Hồ sơ' },
  APPLIED: { icon: <FaFileAlt size={14} />, tone: 'info', label: 'Ứng tuyển' },
  AI: { icon: <FaRobot size={15} />, tone: 'ai', label: 'Trợ lý AI' },
  SYSTEM: { icon: <FaBell size={14} />, tone: 'neutral', label: 'Hệ thống' },
};

const APPLICATION_KINDS = ['APPLIED', 'VIEWED', 'ACCEPTED', 'REJECTED'];

export default function NotificationDrawer({ isOpen, onClose, notifications = [], onUpdateList }) {
  const [filter, setFilter] = useState('ALL'); // ALL | UNREAD | INTERVIEW | APPLICATION
  const [expanded, setExpanded] = useState({});
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(false);
  const [closing, setClosing] = useState(false);

  // Smooth GPU enter & exit transitions
  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      setClosing(false);
      const rAF = requestAnimationFrame(() => setActive(true));
      document.body.style.overflow = 'hidden';
      return () => cancelAnimationFrame(rAF);
    } else if (mounted) {
      setActive(false);
      setClosing(true);
      const timer = setTimeout(() => {
        setMounted(false);
        setClosing(false);
        document.body.style.overflow = '';
      }, 220);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleClose = useCallback(() => {
    setActive(false);
    setClosing(true);
    setTimeout(() => {
      setMounted(false);
      setClosing(false);
      document.body.style.overflow = '';
      onClose();
    }, 220);
  }, [onClose]);

  useEffect(() => {
    if (!mounted) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mounted, handleClose]);

  const parsedList = useMemo(
    () => notifications.map((n) => ({ ...n, parsed: parseNotification(n.content) })),
    [notifications]
  );

  const unreadCount = useMemo(() => notifications.filter((n) => !n.isRead).length, [notifications]);
  const interviewCount = useMemo(
    () => parsedList.filter((n) => n.parsed.kind === 'INTERVIEW').length,
    [parsedList]
  );
  const applicationCount = useMemo(
    () => parsedList.filter((n) => APPLICATION_KINDS.includes(n.parsed.kind)).length,
    [parsedList]
  );

  const groupedList = useMemo(() => {
    const list = parsedList.filter((n) => {
      if (filter === 'UNREAD') return !n.isRead;
      if (filter === 'INTERVIEW') return n.parsed.kind === 'INTERVIEW';
      if (filter === 'APPLICATION') return APPLICATION_KINDS.includes(n.parsed.kind);
      return true;
    });
    const groups = [];
    list.forEach((n) => {
      const label = dayGroupLabel(n.createdAt);
      let g = groups.find((x) => x.label === label);
      if (!g) {
        g = { label, items: [] };
        groups.push(g);
      }
      g.items.push(n);
    });
    return groups;
  }, [parsedList, filter]);

  if (!mounted) return null;

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    if (onUpdateList) {
      onUpdateList(notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    }
    try {
      await notificationApi.markAsRead(id);
    } catch {
      showToast('error', 'Không thể cập nhật trạng thái.');
    }
  };

  const handleMarkAll = async () => {
    if (unreadCount === 0) return;
    if (onUpdateList) {
      onUpdateList(notifications.map((n) => ({ ...n, isRead: true })));
    }
    showToast('success', 'Đã đánh dấu đã đọc tất cả thông báo.', 'HOÀN TẤT');
    try {
      await notificationApi.markAllAsRead();
    } catch {
      showToast('error', 'Có lỗi khi cập nhật.');
    }
  };

  const handleDelete = async (id, e) => {
    if (e) e.stopPropagation();
    if (onUpdateList) {
      onUpdateList(notifications.filter((n) => n.id !== id));
    }
    try {
      await notificationApi.deleteNotification(id);
      showToast('info', 'Đã xóa thông báo.', 'XÓA BỎ');
    } catch {
      showToast('error', 'Không thể xóa thông báo.');
    }
  };

  const tabs = [
    { key: 'ALL', label: 'Tất cả', count: notifications.length },
    { key: 'UNREAD', label: 'Chưa đọc', count: unreadCount },
    { key: 'INTERVIEW', label: 'Phỏng vấn', count: interviewCount },
    { key: 'APPLICATION', label: 'Ứng tuyển', count: applicationCount },
  ];

  const renderBody = (item) => {
    const p = item.parsed;
    const isOpenMsg = !!expanded[item.id];

    // Thông báo không nhận diện được -> hiển thị nguyên văn, gọn 3 dòng
    if (p.kind === 'SYSTEM' || p.kind === 'AI') {
      return <p className="nd-text nd-clamp-3">{p.text}</p>;
    }

    return (
      <>
        {p.jobTitle && (
          <p className="nd-job nd-clamp-2" title={p.jobTitle}>
            {p.jobTitle}
          </p>
        )}

        {p.interview && (
          <div className="nd-interview">
            {(p.interview.time || p.interview.date) && (
              <span className="nd-chip">
                <FaClock size={11} />
                <strong>{p.interview.time}</strong>
                {p.interview.date && <span>· {p.interview.date}</span>}
              </span>
            )}
            {p.interview.mode === 'OFFLINE' ? (
              <span className="nd-chip nd-chip--wrap">
                <FaMapMarkerAlt size={11} />
                <span>{p.interview.address || 'Trực tiếp tại văn phòng'}</span>
              </span>
            ) : (
              p.interview.link && (
                <a
                  href={p.interview.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nd-join-btn"
                  onClick={(e) => e.stopPropagation()}
                >
                  <FaVideo size={11} />
                  <span>Vào phòng họp</span>
                  <FaExternalLinkAlt size={9} />
                </a>
              )
            )}
          </div>
        )}

        {p.message && (
          <div className="nd-message">
            <p className={isOpenMsg ? '' : 'nd-clamp-2'}>“{p.message}”</p>
            {p.message.length > 90 && (
              <button
                type="button"
                className="nd-more"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpanded((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                }}
              >
                {isOpenMsg ? 'Thu gọn' : 'Xem thêm'}
              </button>
            )}
          </div>
        )}
      </>
    );
  };

  return createPortal(
    <>
      <div
        className={`notif-drawer-backdrop ${active ? 'notif-drawer-backdrop--active' : ''} ${closing ? 'notif-drawer-backdrop--closing' : ''}`}
        onClick={handleClose}
        aria-hidden="true"
      />

      <aside
        className={`notif-drawer-panel ${active ? 'notif-drawer-panel--active' : ''} ${closing ? 'notif-drawer-panel--closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Thông báo"
      >
        {/* Header */}
        <div className="nd-header">
          <div className="nd-header-left">
            <span className="nd-header-icon">
              <FaBell size={15} />
            </span>
            <div>
              <h2 className="nd-title">Thông báo</h2>
              <p className="nd-subtitle">
                {unreadCount > 0 ? (
                  <>
                    Bạn có <strong>{unreadCount}</strong> thông báo chưa đọc
                  </>
                ) : (
                  'Bạn đã xem hết thông báo'
                )}
              </p>
            </div>
          </div>
          <div className="nd-header-actions">
            {unreadCount > 0 && (
              <button type="button" className="nd-read-all" onClick={handleMarkAll} title="Đánh dấu đã đọc tất cả">
                <FaCheckDouble size={11} />
                <span>Đọc hết</span>
              </button>
            )}
            <button type="button" className="nd-close" onClick={handleClose} aria-label="Đóng">
              <FaTimes size={13} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="nd-toolbar">
          <div className="nd-tabs" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={filter === t.key}
                className={`nd-tab ${filter === t.key ? 'is-active' : ''}`}
                onClick={() => setFilter(t.key)}
              >
                {t.label}
                <span className="nd-tab-count">{t.count}</span>
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="notif-drawer-body nd-body">
          {groupedList.length === 0 ? (
            <div className="nd-empty">
              <div className="nd-empty-icon">
                <FaInbox size={22} />
              </div>
              <p className="nd-empty-title">Không có thông báo nào</p>
              <p className="nd-empty-desc">Lời mời phỏng vấn và cập nhật hồ sơ sẽ xuất hiện tại đây.</p>
            </div>
          ) : (
            groupedList.map((group) => (
              <section key={group.label} className="nd-group">
                <div className="nd-group-label">{group.label}</div>
                {group.items.map((item) => {
                  const meta = KIND_META[item.parsed.kind] || KIND_META.SYSTEM;
                  return (
                    <article
                      key={item.id}
                      className={`nd-card nd-tone-${meta.tone} ${!item.isRead ? 'is-unread' : ''}`}
                      onClick={() => !item.isRead && handleMarkAsRead(item.id)}
                    >
                      <div className="nd-avatar">{meta.icon}</div>

                      <div className="nd-content">
                        <div className="nd-card-head">
                          <span className="nd-card-title">{item.parsed.title}</span>
                          {!item.isRead && <span className="nd-unread-dot" aria-label="Chưa đọc" />}
                        </div>
                        {renderBody(item)}
                        <div className="nd-meta">
                          <span className="nd-badge">{meta.label}</span>
                          <span>{formatRelativeTime(item.createdAt)}</span>
                        </div>
                      </div>

                      <div className="nd-actions">
                        {!item.isRead && (
                          <button
                            type="button"
                            className="nd-action"
                            onClick={(e) => handleMarkAsRead(item.id, e)}
                            title="Đánh dấu đã đọc"
                          >
                            <FaCheck size={10} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="nd-action nd-action--del"
                          onClick={(e) => handleDelete(item.id, e)}
                          title="Xóa thông báo"
                        >
                          <FaTrashAlt size={10} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </section>
            ))
          )}
        </div>
      </aside>
    </>,
    document.body
  );
}
