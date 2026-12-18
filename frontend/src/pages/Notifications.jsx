import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CalendarCheck2,
  Check,
  CheckCheck,
  Trash2,
  FileText,
  Sparkles,
  Inbox,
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
  Search,
  X,
  RefreshCw,
  ArrowUpRight,
  Briefcase,
} from 'lucide-react';
import notificationApi from '../api/notificationApi.js';
import { showToast } from '../components/common/ToastHost.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import {
  parseNotification,
  formatRelativeTime,
  formatFullDateTime,
  dayGroupLabel,
  getNotificationActionLink,
  emitNotificationsSync,
} from '../utils/notificationUtils.js';
import '../styles/notifications.css';

const KIND_META = {
  INTERVIEW: { icon: <CalendarCheck2 size={19} />, tone: 'interview', label: 'Phỏng vấn' },
  NEW_APPLICANT: { icon: <UserPlus size={19} />, tone: 'applicant', label: 'Ứng viên mới' },
  ACCEPTED: { icon: <CircleCheck size={19} />, tone: 'success', label: 'Trúng tuyển' },
  REJECTED: { icon: <CircleX size={19} />, tone: 'danger', label: 'Kết quả' },
  VIEWED: { icon: <Eye size={19} />, tone: 'info', label: 'Đã xem CV' },
  APPLIED: { icon: <FileText size={18} />, tone: 'info', label: 'Ứng tuyển' },
  JOB_APPROVED: { icon: <ShieldCheck size={19} />, tone: 'success', label: 'Tin đã duyệt' },
  JOB_REJECTED: { icon: <ShieldAlert size={19} />, tone: 'danger', label: 'Tin bị từ chối' },
  JOB_MODERATION: { icon: <Shield size={18} />, tone: 'neutral', label: 'Kiểm duyệt' },
  AI: { icon: <Sparkles size={19} />, tone: 'ai', label: 'Trợ lý AI' },
  SYSTEM: { icon: <Bell size={18} />, tone: 'neutral', label: 'Hệ thống' },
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

export default function Notifications() {
  const { user } = useAuth();
  const userRole = String(user?.role || 'CANDIDATE').toUpperCase();
  const isEmployer = userRole === 'EMPLOYER';
  const isAdmin = userRole === 'ADMIN';

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('ALL'); // ALL | UNREAD | INTERVIEW | APPLICATION | SYSTEM
  const [searchQuery, setSearchQuery] = useState('');
  const [expanded, setExpanded] = useState({});

  const loadNotifications = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await notificationApi.getNotifications();
      const list = Array.isArray(data) ? data : [];
      setNotifications(list);
      emitNotificationsSync(list);
    } catch {
      if (silent) showToast('error', 'Không thể làm mới thông báo.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications(false);
  }, [loadNotifications]);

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
  const systemCount = useMemo(
    () => parsedList.filter((n) => n.parsed.kind === 'SYSTEM' || n.parsed.kind === 'AI').length,
    [parsedList]
  );
  const todayCount = useMemo(
    () => parsedList.filter((n) => dayGroupLabel(n.createdAt) === 'Hôm nay').length,
    [parsedList]
  );

  const groupedList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = parsedList.filter((n) => {
      if (activeTab === 'UNREAD' && n.isRead) return false;
      if (activeTab === 'INTERVIEW' && n.parsed.kind !== 'INTERVIEW') return false;
      if (activeTab === 'APPLICATION' && !APPLICATION_KINDS.includes(n.parsed.kind)) return false;
      if (activeTab === 'SYSTEM' && n.parsed.kind !== 'SYSTEM' && n.parsed.kind !== 'AI') return false;
      if (q) {
        const hay = `${n.parsed.title} ${n.parsed.jobTitle} ${n.parsed.applicantName} ${n.content || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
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
  }, [parsedList, activeTab, searchQuery]);

  const totalFiltered = useMemo(
    () => groupedList.reduce((acc, g) => acc + g.items.length, 0),
    [groupedList]
  );

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    const updated = notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    setNotifications(updated);
    emitNotificationsSync(updated);
    try {
      await notificationApi.markAsRead(id);
    } catch {
      showToast('error', 'Không thể cập nhật trạng thái.');
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    const updated = notifications.map((n) => ({ ...n, isRead: true }));
    setNotifications(updated);
    emitNotificationsSync(updated);
    try {
      await notificationApi.markAllAsRead();
      showToast('success', 'Đã đánh dấu đã đọc tất cả thông báo!', 'HOÀN TẤT');
    } catch {
      showToast('error', 'Có lỗi xảy ra khi cập nhật.');
    }
  };

  const handleDelete = async (id, e) => {
    if (e) e.stopPropagation();
    const updated = notifications.filter((n) => n.id !== id);
    setNotifications(updated);
    emitNotificationsSync(updated);
    try {
      await notificationApi.deleteNotification(id);
      showToast('info', 'Đã xóa thông báo.', 'ĐÃ XÓA');
    } catch {
      showToast('error', 'Không thể xóa thông báo này.');
    }
  };

  const primaryQuickLink = isAdmin
    ? { to: '/admin/dashboard?tab=moderation', label: 'Trung tâm kiểm duyệt' }
    : isEmployer
    ? { to: '/employer/applications', label: 'Hồ sơ ứng tuyển' }
    : { to: '/candidate/applied-jobs', label: 'Hồ sơ đã nộp' };

  const subtitleText = isEmployer
    ? 'Theo dõi hồ sơ ứng viên mới nộp, trạng thái phê duyệt tin tuyển dụng và các cập nhật quan trọng từ hệ thống.'
    : isAdmin
    ? 'Cập nhật nhanh các hoạt động vận hành, hồ sơ và thông báo hệ thống trên toàn sàn JobNest.'
    : 'Theo dõi lời mời phỏng vấn, tiến độ xét duyệt hồ sơ ứng tuyển và các cập nhật mới nhất dành cho bạn.';

  const tabs = [
    { key: 'ALL', label: 'Tất cả', count: notifications.length },
    { key: 'UNREAD', label: 'Chưa đọc', count: unreadCount },
    { key: 'INTERVIEW', label: 'Phỏng vấn', count: interviewCount },
    { key: 'APPLICATION', label: isEmployer ? 'Hồ sơ & Tin' : 'Ứng tuyển', count: applicationCount },
    { key: 'SYSTEM', label: 'Hệ thống', count: systemCount },
  ];

  return (
    <div className="nc-page">
      <div className="nc-container">
        {/* 1. Editorial Header */}
        <header className="nc-hero">
          <div className="nc-hero-left">
            <div className="nc-eyebrow">
              <span className="nc-eyebrow-dot" />
              <span>Trung tâm thông báo</span>
            </div>
            <h1 className="nc-title">Thông báo của bạn</h1>
            <p className="nc-subtitle">{subtitleText}</p>
          </div>

          <div className="nc-hero-actions">
            <button
              type="button"
              className="nc-btn"
              onClick={() => loadNotifications(true)}
              disabled={refreshing}
              title="Tải lại danh sách thông báo mới nhất"
            >
              <RefreshCw size={14} className={refreshing ? 'nc-spin' : ''} />
              <span>Làm mới</span>
            </button>

            <Link to={primaryQuickLink.to} className="nc-btn nc-btn--ghost">
              <Briefcase size={14} />
              <span>{primaryQuickLink.label}</span>
            </Link>

            {unreadCount > 0 && (
              <button
                type="button"
                className="nc-btn nc-btn--primary"
                onClick={handleMarkAllAsRead}
              >
                <CheckCheck size={15} />
                <span>Đọc tất cả ({unreadCount})</span>
              </button>
            )}
          </div>
        </header>

        {/* 2. Interactive 3-Card Summary Row */}
        <section className="nc-stats" aria-label="Tổng quan thông báo">
          <button
            type="button"
            className={`nc-stat-card ${activeTab === 'UNREAD' ? 'is-selected' : ''}`}
            onClick={() => setActiveTab(activeTab === 'UNREAD' ? 'ALL' : 'UNREAD')}
          >
            <div className="nc-stat-icon nc-stat-icon--orange">
              <Bell size={20} />
            </div>
            <div className="nc-stat-body">
              <div className="nc-stat-value">{unreadCount}</div>
              <div className="nc-stat-label">Chưa đọc</div>
              <div className="nc-stat-sub">
                {unreadCount > 0 ? 'Nhấn để lọc tin chưa xem' : 'Bạn đã xem hết thông báo'}
              </div>
            </div>
          </button>

          <button
            type="button"
            className={`nc-stat-card ${
              activeTab === (isEmployer ? 'APPLICATION' : 'INTERVIEW') ? 'is-selected' : ''
            }`}
            onClick={() => {
              const target = isEmployer ? 'APPLICATION' : 'INTERVIEW';
              setActiveTab(activeTab === target ? 'ALL' : target);
            }}
          >
            <div className="nc-stat-icon nc-stat-icon--blue">
              {isEmployer ? <UserPlus size={20} /> : <CalendarCheck2 size={20} />}
            </div>
            <div className="nc-stat-body">
              <div className="nc-stat-value">{isEmployer ? applicationCount : interviewCount}</div>
              <div className="nc-stat-label">{isEmployer ? 'Hồ sơ & Tin đăng' : 'Lịch phỏng vấn'}</div>
              <div className="nc-stat-sub">
                {isEmployer
                  ? 'Ứng viên nộp CV & trạng thái tin'
                  : interviewCount > 0
                  ? 'Có kèm giờ & liên kết phòng họp'
                  : 'Chưa có lịch hẹn mới'}
              </div>
            </div>
          </button>

          <button
            type="button"
            className={`nc-stat-card ${activeTab === 'ALL' ? 'is-selected' : ''}`}
            onClick={() => {
              setActiveTab('ALL');
              setSearchQuery('');
            }}
          >
            <div className="nc-stat-icon nc-stat-icon--slate">
              <Inbox size={20} />
            </div>
            <div className="nc-stat-body">
              <div className="nc-stat-value">{notifications.length}</div>
              <div className="nc-stat-label">Tổng thông báo</div>
              <div className="nc-stat-sub">
                {todayCount > 0 ? `${todayCount} thông báo trong hôm nay` : 'Cập nhật theo thời gian thực'}
              </div>
            </div>
          </button>
        </section>

        {/* 3. Main Hub Panel */}
        <section className="nc-hub">
          {/* Toolbar: Segmented Filter Tabs + Instant Search */}
          <div className="nc-toolbar">
            <div className="nc-tabs" role="tablist" aria-label="Bộ lọc thông báo">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === t.key}
                  className={`nc-tab ${activeTab === t.key ? 'is-active' : ''}`}
                  onClick={() => setActiveTab(t.key)}
                >
                  <span>{t.label}</span>
                  <span className="nc-tab-badge">{t.count}</span>
                </button>
              ))}
            </div>

            <div className="nc-search">
              <Search size={14} className="nc-search-icon" />
              <input
                type="text"
                className="nc-search-input"
                placeholder="Tìm vị trí, lời nhắn..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Tìm kiếm thông báo"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="nc-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Xóa từ khóa"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          </div>

          {/* Content Area */}
          {loading ? (
            <div className="nc-loading" aria-busy="true">
              <div className="nc-skeleton-card" />
              <div className="nc-skeleton-card" />
              <div className="nc-skeleton-card" />
            </div>
          ) : totalFiltered === 0 ? (
            <div className="nc-empty">
              <div className="nc-empty-icon">
                {searchQuery ? <Search size={28} /> : activeTab === 'UNREAD' ? <CheckCheck size={28} /> : <Inbox size={28} />}
              </div>
              <h2 className="nc-empty-title">
                {searchQuery
                  ? `Không tìm thấy thông báo khớp "${searchQuery}"`
                  : activeTab === 'UNREAD'
                  ? 'Bạn đã đọc hết mọi thông báo'
                  : 'Chưa có thông báo nào trong mục này'}
              </h2>
              <p className="nc-empty-desc">
                {searchQuery
                  ? 'Hãy thử từ khóa ngắn gọn hơn hoặc xóa bộ lọc để xem toàn bộ danh sách thông báo.'
                  : 'Mọi cập nhật về lịch phỏng vấn, trạng thái xét duyệt hồ sơ và tin tuyển dụng sẽ hiển thị ngay tại đây.'}
              </p>
              {searchQuery || activeTab !== 'ALL' ? (
                <button
                  type="button"
                  className="nc-btn nc-btn--primary"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveTab('ALL');
                  }}
                >
                  Xem tất cả thông báo
                </button>
              ) : (
                <Link to="/jobs" className="nc-btn nc-btn--primary">
                  <span>Khám phá việc làm nổi bật</span>
                  <ArrowUpRight size={15} />
                </Link>
              )}
            </div>
          ) : (
            <div className="nc-feed">
              {groupedList.map((group) => (
                <div key={group.label} className="nc-group">
                  <div className="nc-group-header">
                    <span className="nc-group-label">{group.label}</span>
                    <span className="nc-group-line" />
                    <span className="nc-group-count">{group.items.length} mục</span>
                  </div>

                  {group.items.map((item) => {
                    const p = item.parsed;
                    const meta = KIND_META[p.kind] || KIND_META.SYSTEM;
                    const actionLink = getNotificationActionLink(p, userRole);
                    const isOpenMsg = !!expanded[item.id];

                    return (
                      <article
                        key={item.id}
                        className={`nc-card nc-tone-${meta.tone} ${!item.isRead ? 'is-unread' : ''}`}
                        onClick={() => !item.isRead && handleMarkAsRead(item.id)}
                      >
                        <div className="nc-avatar">{meta.icon}</div>

                        <div className="nc-content">
                          <div className="nc-card-top">
                            <span className="nc-card-title">{p.title}</span>
                            <span className="nc-badge">{meta.label}</span>
                            {!item.isRead && (
                              <span className="nc-unread-badge">
                                <span className="nc-unread-dot" />
                                Mới
                              </span>
                            )}
                          </div>

                          {p.applicantName && (
                            <div className="nc-applicant-pill">
                              <UserPlus size={13} />
                              <span>Ứng viên: {p.applicantName}</span>
                            </div>
                          )}

                          {p.kind === 'SYSTEM' || p.kind === 'AI' ? (
                            <p className="nc-text">{p.text}</p>
                          ) : p.jobTitle ? (
                            <p className="nc-job-title">{p.jobTitle}</p>
                          ) : (
                            <p className="nc-text">{p.text}</p>
                          )}

                          {p.interview && (
                            <div className="nc-interview-box">
                              <div className="nc-interview-info">
                                {(p.interview.time || p.interview.date) && (
                                  <span className="nc-chip">
                                    <Clock size={14} />
                                    <strong>{p.interview.time}</strong>
                                    {p.interview.date && <span>· {p.interview.date}</span>}
                                  </span>
                                )}
                                {p.interview.mode === 'OFFLINE' ? (
                                  <span className="nc-chip">
                                    <MapPin size={14} />
                                    <span>{p.interview.address || 'Trực tiếp tại văn phòng'}</span>
                                  </span>
                                ) : (
                                  <span className="nc-chip">
                                    <Video size={14} />
                                    <span>Phỏng vấn trực tuyến (Online)</span>
                                  </span>
                                )}
                              </div>

                              {p.interview.mode !== 'OFFLINE' && p.interview.link && (
                                <a
                                  href={p.interview.link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="nc-join-btn"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <Video size={13} />
                                  <span>Vào phòng họp</span>
                                  <ExternalLink size={11} />
                                </a>
                              )}
                            </div>
                          )}

                          {p.reason && (
                            <div className="nc-reason-box">
                              <strong>Lý do từ chối: </strong>
                              {p.reason}
                            </div>
                          )}

                          {p.message && (
                            <div className="nc-quote">
                              <p className={isOpenMsg ? '' : 'nc-clamp-2'}>“{p.message}”</p>
                              {p.message.length > 130 && (
                                <button
                                  type="button"
                                  className="nc-more-btn"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpanded((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                                  }}
                                >
                                  {isOpenMsg ? 'Thu gọn' : 'Xem toàn bộ lời nhắn'}
                                </button>
                              )}
                            </div>
                          )}

                          <div className="nc-card-footer">
                            <span className="nc-time" title={formatFullDateTime(item.createdAt)}>
                              <Clock size={12} />
                              <span>{formatRelativeTime(item.createdAt)}</span>
                              {formatFullDateTime(item.createdAt) && (
                                <span>· {formatFullDateTime(item.createdAt)}</span>
                              )}
                            </span>

                            {actionLink && (
                              <Link
                                to={actionLink.to}
                                className="nc-inline-link"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!item.isRead) handleMarkAsRead(item.id);
                                }}
                              >
                                <span>{actionLink.label}</span>
                                <ArrowUpRight size={13} />
                              </Link>
                            )}
                          </div>
                        </div>

                        <div className="nc-actions">
                          {!item.isRead && (
                            <button
                              type="button"
                              className="nc-icon-btn"
                              onClick={(e) => handleMarkAsRead(item.id, e)}
                              title="Đánh dấu đã đọc"
                            >
                              <Check size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            className="nc-icon-btn nc-icon-btn--del"
                            onClick={(e) => handleDelete(item.id, e)}
                            title="Xóa thông báo"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
