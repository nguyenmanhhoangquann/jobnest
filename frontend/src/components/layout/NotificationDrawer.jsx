import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  X,
  Check,
  CheckCheck,
  Trash2,
  FileText,
  Sparkles,
  Inbox,
  CalendarCheck2,
  Clock,
  Video,
  MapPin,
  CircleCheck,
  CircleX,
  Eye,
  ExternalLink,
  UserPlus,
  ShieldCheck,
  ShieldAlert,
  Shield,
  ArrowUpRight,
} from 'lucide-react';
import notificationApi from '../../api/notificationApi.js';
import { showToast } from '../common/ToastHost.jsx';
import {
  parseNotification,
  formatRelativeTime,
  formatFullDateTime,
  dayGroupLabel,
  getNotificationActionLink,
  emitNotificationsSync,
} from '../../utils/notificationUtils.js';
import '../../styles/notification-drawer.css';

const KIND_META = {
  INTERVIEW: { icon: <CalendarCheck2 size={17} />, tone: 'interview', label: 'Phỏng vấn' },
  NEW_APPLICANT: { icon: <UserPlus size={17} />, tone: 'applicant', label: 'Ứng viên mới' },
  ACCEPTED: { icon: <CircleCheck size={17} />, tone: 'success', label: 'Kết quả' },
  REJECTED: { icon: <CircleX size={17} />, tone: 'danger', label: 'Kết quả' },
  VIEWED: { icon: <Eye size={17} />, tone: 'info', label: 'Hồ sơ' },
  APPLIED: { icon: <FileText size={16} />, tone: 'info', label: 'Ứng tuyển' },
  JOB_APPROVED: { icon: <ShieldCheck size={17} />, tone: 'success', label: 'Tin đã duyệt' },
  JOB_REJECTED: { icon: <ShieldAlert size={17} />, tone: 'danger', label: 'Tin bị từ chối' },
  JOB_MODERATION: { icon: <Shield size={16} />, tone: 'neutral', label: 'Kiểm duyệt' },
  AI: { icon: <Sparkles size={17} />, tone: 'ai', label: 'Trợ lý AI' },
  SYSTEM: { icon: <Bell size={16} />, tone: 'neutral', label: 'Hệ thống' },
};

const APPLICATION_KINDS = [
  'APPLIED',
  'VIEWED',
  'ACCEPTED',
  'REJECTED',
  'NEW_APPLICANT',
  'JOB_APPROVED',
  'JOB_REJECTED',
  'JOB_MODERATION',
];

export default function NotificationDrawer({
  isOpen,
  onClose,
  notifications = [],
  onUpdateList,
  userRole = 'CANDIDATE',
}) {
  const navigate = useNavigate();
  const [filter, setFilter] = useState('ALL'); // ALL | UNREAD | INTERVIEW | APPLICATION
  const [expanded, setExpanded] = useState({});
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(false);
  const [closing, setClosing] = useState(false);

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
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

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

  const syncList = (updated) => {
    if (onUpdateList) onUpdateList(updated);
    emitNotificationsSync(updated);
  };

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    const updated = notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    syncList(updated);
    try {
      await notificationApi.markAsRead(id);
    } catch {
      showToast('error', 'Không thể cập nhật trạng thái.');
    }
  };

  const handleMarkAll = async () => {
    if (unreadCount === 0) return;
    const updated = notifications.map((n) => ({ ...n, isRead: true }));
    syncList(updated);
    showToast('success', 'Đã đánh dấu đã đọc tất cả thông báo.', 'HOÀN TẤT');
    try {
      await notificationApi.markAllAsRead();
    } catch {
      showToast('error', 'Có lỗi khi cập nhật.');
    }
  };

  const handleDelete = async (id, e) => {
    if (e) e.stopPropagation();
    const updated = notifications.filter((n) => n.id !== id);
    syncList(updated);
    try {
      await notificationApi.deleteNotification(id);
      showToast('info', 'Đã xóa thông báo.', 'ĐÃ XÓA');
    } catch {
      showToast('error', 'Không thể xóa thông báo.');
    }
  };

  const handleNavigateTo = (to, item, e) => {
    if (e) e.stopPropagation();
    if (item && !item.isRead) {
      handleMarkAsRead(item.id);
    }
    document.body.style.overflow = '';
    handleClose();
    navigate(to);
  };

  const tabs = [
    { key: 'ALL', label: 'Tất cả', count: notifications.length },
    { key: 'UNREAD', label: 'Chưa đọc', count: unreadCount },
    { key: 'INTERVIEW', label: 'Phỏng vấn', count: interviewCount },
    { key: 'APPLICATION', label: 'Hồ sơ', count: applicationCount },
  ];

  const renderBody = (item) => {
    const p = item.parsed;
    const isOpenMsg = !!expanded[item.id];

    if (p.kind === 'SYSTEM' || p.kind === 'AI') {
      return <p className="nd-text nd-clamp-3">{p.text}</p>;
    }

    return (
      <>
        {p.applicantName && (
          <div className="nd-applicant-pill">
            <UserPlus size={12} />
            <span>{p.applicantName}</span>
          </div>
        )}

        {p.jobTitle ? (
          <p className="nd-job nd-clamp-2" title={p.jobTitle}>
            {p.jobTitle}
          </p>
        ) : (
          <p className="nd-text nd-clamp-3">{p.text}</p>
        )}

        {p.interview && (
          <div className="nd-interview">
            {(p.interview.time || p.interview.date) && (
              <span className="nd-chip">
                <Clock size={12} />
                <strong>{p.interview.time}</strong>
                {p.interview.date && <span>· {p.interview.date}</span>}
              </span>
            )}
            {p.interview.mode === 'OFFLINE' ? (
              <span className="nd-chip nd-chip--wrap">
                <MapPin size={12} />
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
                  <Video size={12} />
                  <span>Vào phòng họp</span>
                  <ExternalLink size={10} />
                </a>
              )
            )}
          </div>
        )}

        {p.reason && (
          <div className="nd-reason">
            <strong>Lý do: </strong>
            {p.reason}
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
        aria-label="Trung tâm thông báo"
      >
        <div className="nd-top-accent" aria-hidden="true" />

        {/* Header */}
        <div className="nd-header">
          <div className="nd-header-left">
            <span className="nd-header-icon">
              <Bell size={18} />
            </span>
            <div>
              <div className="nd-eyebrow">
                <span className="nd-eyebrow-dot" />
                <span>Trung tâm thông báo</span>
              </div>
              <div className="nd-title-row">
                <h2 className="nd-title">Thông báo của bạn</h2>
                {unreadCount > 0 && <span className="nd-unread-pill">{unreadCount} mới</span>}
              </div>
            </div>
          </div>

          <div className="nd-header-actions">
            {unreadCount > 0 && (
              <button
                type="button"
                className="nd-read-all"
                onClick={handleMarkAll}
                title="Đánh dấu đã đọc tất cả"
              >
                <CheckCheck size={13} />
                <span>Đọc hết</span>
              </button>
            )}
            <button type="button" className="nd-close" onClick={handleClose} aria-label="Đóng">
              <X size={15} />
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
                <span>{t.label}</span>
                <span className="nd-tab-count">{t.count}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Feed */}
        <div className="nd-body">
          {groupedList.length === 0 ? (
            <div className="nd-empty">
              <div className="nd-empty-icon">
                <Inbox size={24} />
              </div>
              <p className="nd-empty-title">
                {filter === 'UNREAD' ? 'Bạn đã đọc hết thông báo' : 'Không có thông báo nào'}
              </p>
              <p className="nd-empty-desc">
                Lời mời phỏng vấn, kết quả xét duyệt CV và cập nhật mới nhất sẽ xuất hiện tại đây.
              </p>
            </div>
          ) : (
            groupedList.map((group) => (
              <section key={group.label} className="nd-group">
                <div className="nd-group-label">{group.label}</div>
                {group.items.map((item) => {
                  const meta = KIND_META[item.parsed.kind] || KIND_META.SYSTEM;
                  const actionLink = getNotificationActionLink(item.parsed, userRole);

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
                          <div className="nd-meta-left">
                            <span className="nd-badge">{meta.label}</span>
                            <span title={formatFullDateTime(item.createdAt)}>
                              {formatRelativeTime(item.createdAt)}
                            </span>
                          </div>
                          {actionLink && (
                            <button
                              type="button"
                              className="nd-link-inline"
                              onClick={(e) => handleNavigateTo(actionLink.to, item, e)}
                            >
                              <span>{actionLink.label}</span>
                              <ArrowUpRight size={12} />
                            </button>
                          )}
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
                            <Check size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="nd-action nd-action--del"
                          onClick={(e) => handleDelete(item.id, e)}
                          title="Xóa thông báo"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </section>
            ))
          )}
        </div>

        {/* Sticky Footer */}
        <div className="nd-footer">
          <button
            type="button"
            className="nd-footer-btn"
            onClick={(e) => handleNavigateTo('/notifications', null, e)}
          >
            <span>Mở toàn trang Trung tâm thông báo</span>
            <ArrowUpRight size={15} />
          </button>
        </div>
      </aside>
    </>,
    document.body
  );
}
