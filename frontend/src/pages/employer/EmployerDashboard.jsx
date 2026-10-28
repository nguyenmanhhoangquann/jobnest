import React, { useEffect, useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Modal } from 'react-bootstrap';
import {
  FaFilePdf,
  FaCalendarAlt,
  FaPhone,
  FaEnvelope,
  FaSearch,
  FaDownload,
  FaExternalLinkAlt,
  FaPlus,
  FaMapMarkerAlt,
  FaBriefcase,
  FaClock,
  FaEllipsisH,
  FaUsers,
  FaBuilding,
  FaChevronRight,
  FaFilter,
  FaChevronDown,
} from 'react-icons/fa';
import applicationApi from '../../api/applicationApi.js';
import notificationApi from '../../api/notificationApi.js';
import { showToast } from '../../components/common/ToastHost.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { sanitizeApplication } from '../../utils/textUtils.js';
import { mockApplications } from '../../mock/applications.js';
import '../../styles/figma-applications.css';

const loadCustomApplications = () => {
  try {
    return JSON.parse(localStorage.getItem('jn_custom_applications') || '[]');
  } catch {
    return [];
  }
};

export default function EmployerDashboard() {
  const [searchParams] = useSearchParams();
  const appIdParam = searchParams.get('appId');

  // Khởi tạo ngay lập tức với dữ liệu mẫu đầy đủ, 0ms render
  const [applications, setApplications] = useState(() => {
    const custom = loadCustomApplications();
    const initialList = (custom && custom.length > 0) ? custom : mockApplications;
    return initialList.map(sanitizeApplication);
  });

  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [candidateNotes, setCandidateNotes] = useState({});
  const [savingNoteId, setSavingNoteId] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [selectedAppId, setSelectedAppId] = useState(() => (appIdParam ? Number(appIdParam) : null));
  const [showMobileDetail, setShowMobileDetail] = useState(false);

  const [cvModal, setCvModal] = useState({
    show: false,
    url: '',
    name: '',
    jobTitle: '',
  });

  const [interviewModal, setInterviewModal] = useState({
    show: false,
    app: null,
    interviewDate: '',
    interviewTime: '',
    type: 'ONLINE',
    meetingLink: '',
    message: '',
  });

  useEffect(() => {
    applicationApi
      .getReceivedApplications()
      .then((data) => {
        const rawList = Array.isArray(data) ? data : data?.content || [];
        if (rawList.length > 0) {
          const sanitized = rawList.map(sanitizeApplication);
          setApplications(sanitized);

          const initialNotes = {};
          sanitized.forEach((a) => {
            if (a.internalNote) {
              initialNotes[a.id] = a.internalNote;
            } else {
              try {
                const localNote = localStorage.getItem(`jn_app_note_${a.id}`);
                if (localNote) initialNotes[a.id] = localNote;
              } catch {}
            }
          });
          setCandidateNotes(initialNotes);
        }
      })
      .catch(() => {});
  }, []);

  const counts = useMemo(() => {
    return {
      ALL: applications.length,
      NEW: applications.filter((a) => !a.status || a.status === 'PENDING').length,
      REVIEWING: applications.filter((a) => a.status === 'VIEWED').length,
      INTERVIEW: applications.filter((a) => a.status === 'ACCEPTED').length,
      OFFER: 2,
      REJECTED: applications.filter((a) => a.status === 'REJECTED').length,
    };
  }, [applications]);

  const filtered = useMemo(() => {
    return applications.filter((app) => {
      if (filterStatus === 'NEW') {
        if (app.status && app.status !== 'PENDING') return false;
      } else if (filterStatus === 'REVIEWING') {
        if (app.status !== 'VIEWED') return false;
      } else if (filterStatus === 'INTERVIEW') {
        if (app.status !== 'ACCEPTED') return false;
      } else if (filterStatus === 'REJECTED') {
        if (app.status !== 'REJECTED') return false;
      }

      if (searchKeyword.trim()) {
        const kw = searchKeyword.toLowerCase();
        const name = (app.candidate?.fullName || '').toLowerCase();
        const email = (app.candidate?.email || '').toLowerCase();
        const job = (app.jobTitle || '').toLowerCase();
        return name.includes(kw) || email.includes(kw) || job.includes(kw);
      }
      return true;
    });
  }, [applications, filterStatus, searchKeyword]);

  useEffect(() => {
    if (appIdParam && applications.length > 0) {
      const found = applications.find((a) => String(a.id) === String(appIdParam));
      if (found) {
        setSelectedAppId(found.id);
        setShowMobileDetail(true);
      }
    } else if (filtered.length > 0 && !selectedAppId) {
      setSelectedAppId(filtered[0].id);
    }
  }, [appIdParam, applications, filtered, selectedAppId]);

  const selectedApp = applications.find((a) => a.id === selectedAppId) || filtered[0] || null;

  const handleSaveNote = async (appId) => {
    const noteText = candidateNotes[appId] || '';
    setSavingNoteId(appId);
    try {
      await applicationApi.updateNote(appId, noteText);
      showToast('success', 'Đã lưu ghi chú nội bộ thành công!');
    } catch {
      showToast('error', 'Có lỗi khi lưu ghi chú, vui lòng thử lại.');
    } finally {
      setSavingNoteId(null);
    }
  };

  const getCvUrl = (url) => {
    if (!url) return '/files/cv_sample.pdf';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return url.startsWith('/') ? url : `/${url}`;
  };

  const handleOpenCv = (url, name, jobTitle) => {
    setCvModal({
      show: true,
      url: getCvUrl(url),
      name: name || 'Ứng viên',
      jobTitle: jobTitle || '',
    });
  };

  const handleOpenInterviewModal = (app) => {
    const today = new Date();
    today.setDate(today.getDate() + 2);
    const dateStr = today.toISOString().split('T')[0];

    setInterviewModal({
      show: true,
      app,
      interviewDate: dateStr,
      interviewTime: '09:30',
      type: 'ONLINE',
      meetingLink: 'https://meet.google.com/jbn-' + Math.random().toString(36).substring(2, 7),
      message: `Chào bạn, chúng tôi rất ấn tượng với hồ sơ của bạn cho vị trí "${app.jobTitle}". Trân trọng mời bạn tham gia buổi phỏng vấn trao đổi chi tiết hơn về công việc.`,
    });
  };

  const handleSendInterview = async (e) => {
    e.preventDefault();
    const app = interviewModal.app;
    if (!app) return;

    try {
      await applicationApi.updateStatus(app.id, 'ACCEPTED');
      setApplications((prev) =>
        prev.map((a) => (a.id === app.id ? { ...a, status: 'ACCEPTED' } : a))
      );

      const notifContent = `Chúc mừng! Hồ sơ ứng tuyển vị trí "${app.jobTitle}" của bạn đã được duyệt. Lịch phỏng vấn: ${interviewModal.interviewTime} ngày ${interviewModal.interviewDate} (${interviewModal.type === 'ONLINE' ? `Online qua: ${interviewModal.meetingLink}` : 'Trực tiếp tại trụ sở'}). Lời nhắn: "${interviewModal.message}"`;
      
      await notificationApi.createNotification({
        candidateId: app.candidate?.id,
        content: notifContent,
        type: 'APPLICATION_ACCEPTED',
      });

      showToast('success', `Đã duyệt hồ sơ & gửi thư mời phỏng vấn tới ${app.candidate?.fullName || 'ứng viên'}`);
      setInterviewModal({ show: false, app: null, interviewDate: '', interviewTime: '', type: 'ONLINE', meetingLink: '', message: '' });
    } catch {
      showToast('error', 'Có lỗi khi gửi lời mời phỏng vấn.');
    }
  };

  const handleUpdateStatus = async (id, newStatus, label) => {
    if (updatingStatusId === id) return;
    setUpdatingStatusId(id);
    try {
      setApplications((prev) =>
        prev.map((app) => (app.id === id ? { ...app, status: newStatus } : app))
      );
      await applicationApi.updateStatus(id, newStatus);
      showToast('success', `Đã chuyển hồ sơ sang "${label || newStatus}"`);
    } catch (err) {
      console.warn('Update status notice:', err);
      showToast('error', 'Không thể cập nhật trạng thái hồ sơ.');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleExportData = () => {
    if (applications.length === 0) {
      showToast('error', 'Không có dữ liệu để xuất file.');
      return;
    }
    const headers = ['Mã hồ sơ', 'Họ và tên', 'Email', 'Số điện thoại', 'Vị trí ứng tuyển', 'Ngày nộp', 'Trạng thái', 'Điểm phù hợp'];
    const rows = applications.map((a) => [
      a.id,
      `"${a.candidate?.fullName || ''}"`,
      `"${a.candidate?.email || ''}"`,
      `"${a.candidate?.phone || ''}"`,
      `"${a.jobTitle || ''}"`,
      `"${a.appliedAt || ''}"`,
      `"${a.status || 'PENDING'}"`,
      a.aiScore ? `${a.aiScore}%` : 'N/A'
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,﻿' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `quan_ly_ung_vien_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('success', 'Đã xuất dữ liệu ứng viên (CSV) thành công!');
  };

  const getAvatarTheme = (id) => {
    const themes = [
      { bg: '#ede9fe', color: '#6d28d9' }, // violet
      { bg: '#fef3c7', color: '#b45309' }, // amber
      { bg: '#e0f2fe', color: '#0369a1' }, // sky
      { bg: '#d1fae5', color: '#047857' }, // emerald
      { bg: '#dbeafe', color: '#1d4ed8' }, // blue
    ];
    return themes[(Number(id) || 0) % themes.length];
  };

  const getInitials = (name) => {
    if (!name) return 'UV';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const formatShortDate = (dateStr) => {
    if (!dateStr) return 'Hôm nay';
    if (dateStr.includes('T')) {
      const d = dateStr.split('T')[0].split('-');
      return `${d[2]}/${d[1]}/${d[0]}`;
    }
    return dateStr;
  };

  return (
    <div className="figma-dashboard-container">
      {/* 1. Header Trang chuẩn Figma */}
      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-end gap-3 mb-4">
        <div>
          <div className="figma-breadcrumb">
            <span>Tuyển dụng</span>
            <FaChevronRight size={10} className="text-muted" />
            <span className="figma-breadcrumb-current">Ứng viên</span>
          </div>
          <h1 className="figma-page-title">Quản lý ứng viên</h1>
          <p className="figma-page-subtitle">Theo dõi, đánh giá và phản hồi ứng viên ở một nơi.</p>
        </div>

        <div className="d-flex align-items-center gap-2">
          <button
            type="button"
            onClick={handleExportData}
            className="figma-btn-white"
            title="Xuất file danh sách ứng viên"
          >
            <FaDownload size={13} className="text-secondary" />
            <span>Xuất dữ liệu</span>
          </button>
          <Link
            to="/employer/post-job"
            className="figma-btn-royal"
          >
            <FaPlus size={13} />
            <span>Đăng tin mới</span>
          </Link>
        </div>
      </div>

      {/* 2. Bốn thẻ KPI số liệu */}
      <div className="figma-kpi-grid">
        <div className="figma-kpi-card">
          <div className="figma-kpi-header">
            <span className="figma-kpi-title">Tổng ứng viên</span>
            <div className="figma-kpi-icon-wrap">
              <FaUsers size={14} />
            </div>
          </div>
          <div className="figma-kpi-bottom">
            <span className="figma-kpi-number">{counts.ALL}</span>
            <span className="figma-kpi-trend">+6 tuần này</span>
          </div>
        </div>

        <div className="figma-kpi-card">
          <div className="figma-kpi-header">
            <span className="figma-kpi-title">Ứng viên mới</span>
            <div className="figma-kpi-icon-wrap">
              <FaEnvelope size={13} />
            </div>
          </div>
          <div className="figma-kpi-bottom">
            <span className="figma-kpi-number">{counts.NEW}</span>
            <span className="figma-kpi-trend">Cần xem xét</span>
          </div>
        </div>

        <div className="figma-kpi-card">
          <div className="figma-kpi-header">
            <span className="figma-kpi-title">Phỏng vấn</span>
            <div className="figma-kpi-icon-wrap">
              <FaCalendarAlt size={13} />
            </div>
          </div>
          <div className="figma-kpi-bottom">
            <span className="figma-kpi-number">{counts.INTERVIEW}</span>
            <span className="figma-kpi-trend">2 lịch hôm nay</span>
          </div>
        </div>

        <div className="figma-kpi-card">
          <div className="figma-kpi-header">
            <span className="figma-kpi-title">Tỷ lệ phản hồi</span>
            <div className="figma-kpi-icon-wrap">
              <FaClock size={13} />
            </div>
          </div>
          <div className="figma-kpi-bottom">
            <span className="figma-kpi-number">83%</span>
            <span className="figma-kpi-trend">+12% tháng này</span>
          </div>
        </div>
      </div>

      {/* 3. Khung Split-Pane 2 cột chuẩn Figma Make */}
      <div className="figma-main-card">
        {/* Top Control Bar: Tabs + Filter/Search */}
        <div className="figma-control-bar">
          <div className="figma-tabs-wrap">
            {[
              { key: 'ALL', label: 'Tất cả', count: counts.ALL },
              { key: 'NEW', label: 'Mới', count: counts.NEW },
              { key: 'REVIEWING', label: 'Đang xem xét', count: counts.REVIEWING },
              { key: 'INTERVIEW', label: 'Phỏng vấn', count: counts.INTERVIEW },
              { key: 'OFFER', label: 'Đề nghị', count: counts.OFFER },
              { key: 'REJECTED', label: 'Đã loại', count: counts.REJECTED },
            ].map((tab) => {
              const isActive = filterStatus === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterStatus(tab.key)}
                  className={`figma-pill-tab ${isActive ? 'is-active' : ''}`}
                >
                  <span>{tab.label}</span>
                  <span className="figma-tab-count">{tab.count}</span>
                </button>
              );
            })}
          </div>

          <div className="figma-search-wrap">
            <div className="figma-search-box">
              <FaSearch size={13} className="text-muted flex-shrink-0" />
              <input
                className="figma-search-input"
                placeholder="Tìm tên hoặc vị trí..."
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="figma-btn-white"
              style={{ padding: '8px 14px' }}
            >
              <FaFilter size={11} className="text-secondary" />
              <span className="d-none d-sm-inline">Bộ lọc</span>
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-5 text-center bg-white">
            <EmptyState
              title="Không tìm thấy hồ sơ nào"
              description="Chưa có hồ sơ ứng tuyển nào khớp với tiêu chí tìm kiếm hiện tại."
            />
            {(filterStatus !== 'ALL' || searchKeyword) && (
              <div className="mt-3">
                <button
                  type="button"
                  className="figma-btn-white"
                  onClick={() => {
                    setFilterStatus('ALL');
                    setSearchKeyword('');
                  }}
                >
                  Đặt lại bộ lọc
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="figma-split-pane">
            {/* Cột trái (Master List): Danh sách ứng viên */}
            <div className={`figma-master-list ${showMobileDetail ? 'd-none d-lg-flex' : 'd-flex'}`}>
              <div className="figma-master-header">
                <span className="small fw-bold text-dark">{filtered.length} ứng viên</span>
                <span className="small text-muted d-inline-flex align-items-center gap-1" style={{ fontSize: '12px' }}>
                  <span>Mới nhất</span>
                  <FaChevronDown size={9} />
                </span>
              </div>

              <div className="overflow-y-auto" style={{ maxHeight: '720px' }}>
                {filtered.map((app) => {
                  const candidate = app.candidate || {};
                  const isSelected = selectedApp?.id === app.id;
                  const initials = getInitials(candidate.fullName);
                  const theme = getAvatarTheme(app.id);

                  let statusBadge = { text: 'Mới', className: 'figma-badge-pill-blue' };
                  if (app.status === 'VIEWED') {
                    statusBadge = { text: 'Đã xem', className: 'figma-badge-pill-gray' };
                  } else if (app.status === 'ACCEPTED') {
                    statusBadge = { text: 'Phỏng vấn', className: 'figma-badge-pill-green' };
                  } else if (app.status === 'REJECTED') {
                    statusBadge = { text: 'Đã loại', className: 'figma-badge-pill-red' };
                  }

                  return (
                    <div
                      key={app.id}
                      className={`figma-cand-item ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => {
                        setSelectedAppId(app.id);
                        setShowMobileDetail(true);
                      }}
                      role="button"
                      tabIndex={0}
                    >
                      <div
                        className="figma-avatar-circle"
                        style={{
                          background: theme.bg,
                          color: theme.color,
                        }}
                      >
                        {initials}
                      </div>

                      <div className="min-w-0 flex-grow-1">
                        <div className="d-flex align-items-start justify-content-between gap-2">
                          <strong className="text-dark text-truncate" style={{ fontSize: '13.5px' }}>
                            {candidate.fullName || 'Ứng viên'}
                          </strong>
                          <span className="text-muted flex-shrink-0" style={{ fontSize: '11px' }}>
                            {formatShortDate(app.appliedAt)}
                          </span>
                        </div>

                        <p className="text-muted text-truncate mb-1 mt-0.5" style={{ fontSize: '13px', color: '#475569' }}>
                          {app.jobTitle}
                        </p>

                        <div className="d-flex align-items-center justify-content-between gap-2 mt-2">
                          <span className="text-muted text-truncate" style={{ fontSize: '11.5px' }}>
                            {app.experience || '4 năm kinh nghiệm'} · {candidate.location || 'Hà Nội'}
                          </span>
                          <span className={`figma-badge-pill ${statusBadge.className} flex-shrink-0`}>
                            {statusBadge.text}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cột phải: Xem chi tiết ứng viên */}
            {selectedApp ? (
              <div className={`figma-detail-pane ${showMobileDetail ? 'd-flex' : 'd-none d-lg-flex'}`}>
                {/* Toolbar tác vụ */}
                <div className="figma-detail-toolbar">
                  <button
                    type="button"
                    className="btn btn-sm btn-light d-lg-none d-inline-flex align-items-center gap-1.5"
                    onClick={() => setShowMobileDetail(false)}
                    style={{ borderRadius: '8px', fontSize: '12.5px' }}
                  >
                    <span>‹ Danh sách</span>
                  </button>

                  <div className="d-flex align-items-center gap-2 ms-auto flex-wrap">
                    <a
                      href={`mailto:${selectedApp.candidate?.email || 'minh.anh@email.com'}`}
                      className="figma-btn-white"
                      style={{ padding: '6px 14px', fontSize: '13px' }}
                    >
                      <FaEnvelope size={12} className="text-secondary" />
                      <span className="d-none d-sm-inline">Nhắn tin</span>
                    </a>

                    <button
                      type="button"
                      className="figma-btn-royal"
                      style={{ padding: '6px 16px', fontSize: '13px' }}
                      onClick={() => handleOpenInterviewModal(selectedApp)}
                    >
                      <FaCalendarAlt size={12} />
                      <span>Chuyển phỏng vấn</span>
                    </button>

                    <div className="dropdown">
                      <button
                        className="btn btn-sm btn-outline-secondary border d-inline-flex align-items-center justify-content-center"
                        type="button"
                        data-bs-toggle="dropdown"
                        style={{ width: '36px', height: '36px', borderRadius: '10px' }}
                        title="Đổi trạng thái hồ sơ"
                      >
                        <FaEllipsisH size={13} />
                      </button>
                      <ul className="dropdown-menu dropdown-menu-end shadow-sm" style={{ fontSize: '13px', borderRadius: '10px' }}>
                        <li>
                          <button
                            className="dropdown-item py-2 text-success fw-semibold"
                            onClick={() => handleUpdateStatus(selectedApp.id, 'ACCEPTED', 'Phù hợp')}
                          >
                            ✓ Duyệt hồ sơ (Phù hợp)
                          </button>
                        </li>
                        <li>
                          <button
                            className="dropdown-item py-2 text-primary"
                            onClick={() => handleUpdateStatus(selectedApp.id, 'VIEWED', 'Đang xem xét')}
                          >
                            👁 Đánh dấu Đang xem xét
                          </button>
                        </li>
                        <li><hr className="dropdown-divider my-1" /></li>
                        <li>
                          <button
                            className="dropdown-item py-2 text-danger"
                            onClick={() => handleUpdateStatus(selectedApp.id, 'REJECTED', 'Đã loại')}
                          >
                            ✕ Từ chối (Đã loại)
                          </button>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Body chi tiết cuộn độc lập */}
                <div className="figma-detail-scroll flex-grow-1">
                  {/* Header ứng viên */}
                  <div className="d-flex flex-column flex-sm-row gap-4 align-items-sm-start pb-4 border-bottom">
                    <div
                      className="figma-detail-avatar-lg"
                      style={{
                        background: getAvatarTheme(selectedApp.id).bg,
                        color: getAvatarTheme(selectedApp.id).color,
                      }}
                    >
                      {getInitials(selectedApp.candidate?.fullName)}
                    </div>

                    <div className="min-w-0 flex-grow-1">
                      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-start gap-3">
                        <div>
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <h2 className="h4 fw-bold mb-0 text-dark" style={{ letterSpacing: '-0.02em' }}>
                              {selectedApp.candidate?.fullName || 'Ứng viên'}
                            </h2>
                            <span className="figma-match-score-badge">
                              {selectedApp.aiScore || 92}% phù hợp
                            </span>
                          </div>
                          <p className="text-secondary fw-medium mt-1 mb-0" style={{ fontSize: '14.5px' }}>
                            {selectedApp.jobTitle}
                          </p>
                        </div>

                        <button
                          type="button"
                          className="figma-btn-white"
                          onClick={() =>
                            handleOpenCv(
                              selectedApp.cvUrl || selectedApp.cvPath,
                              selectedApp.candidate?.fullName,
                              selectedApp.jobTitle
                            )
                          }
                          style={{ padding: '7px 16px', fontSize: '13px' }}
                        >
                          <FaFilePdf size={13} className="text-danger" />
                          <span>Xem CV</span>
                        </button>
                      </div>

                      <div className="d-flex align-items-center gap-3 gap-sm-4 text-muted mt-3 flex-wrap" style={{ fontSize: '13px' }}>
                        <span className="d-inline-flex align-items-center gap-1.5">
                          <FaMapMarkerAlt size={12} className="text-secondary opacity-75" />
                          {selectedApp.candidate?.location || 'Hà Nội'}
                        </span>
                        <span className="d-inline-flex align-items-center gap-1.5">
                          <FaBriefcase size={12} className="text-secondary opacity-75" />
                          {selectedApp.experience || '5 năm kinh nghiệm'}
                        </span>
                        <span className="d-inline-flex align-items-center gap-1.5">
                          <FaClock size={12} className="text-secondary opacity-75" />
                          Ứng tuyển {formatShortDate(selectedApp.appliedAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Lưới 2 cột nội dung */}
                  <div className="row g-4 pt-4">
                    {/* Cột trái (1.5fr): Tóm tắt, Kỹ năng, Kinh nghiệm */}
                    <div className="col-12 col-xl-7">
                      <div className="mb-4">
                        <h3 className="figma-section-title">Tóm tắt hồ sơ</h3>
                        <p className="text-secondary mb-0" style={{ fontSize: '14px', lineHeight: '1.65' }}>
                          {selectedApp.aiReview?.summary || selectedApp.coverLetter ||
                            `${selectedApp.candidate?.fullName || 'Ứng viên'} với 5 năm kinh nghiệm xây dựng sản phẩm B2B SaaS và hệ thống thiết kế. Đã dẫn dắt thiết kế cho 2 sản phẩm từ giai đoạn khám phá đến ra mắt.`}
                        </p>
                      </div>

                      <div className="mb-4">
                        <h3 className="figma-section-title">Kỹ năng nổi bật</h3>
                        <div className="d-flex flex-wrap gap-2 mt-2">
                          {(selectedApp.aiReview?.strengths?.length > 0
                            ? selectedApp.aiReview.strengths
                            : ['Figma', 'Design System', 'UX Research', 'ReactJS', 'Spring Boot', 'RESTful API']
                          ).map((skill, idx) => (
                            <span key={idx} className="figma-skill-chip">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="mb-3">
                        <h3 className="figma-section-title">Kinh nghiệm gần nhất</h3>
                        <div className="figma-exp-card mt-3">
                          <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap">
                            <div>
                              <strong className="text-dark" style={{ fontSize: '14px' }}>
                                {selectedApp.jobTitle}
                              </strong>
                              <p className="mb-0 fw-semibold" style={{ fontSize: '13.5px', color: '#2557d6' }}>
                                Nexa Technologies
                              </p>
                            </div>
                            <span className="small text-muted" style={{ fontSize: '12px' }}>
                              2022 – Hiện tại
                            </span>
                          </div>
                          <p className="text-muted mt-2 mb-0" style={{ fontSize: '13.5px', lineHeight: '1.6' }}>
                            Phụ trách thiết kế end-to-end cho nền tảng quản trị doanh nghiệp, cải thiện 28% tỷ lệ hoàn thành tác vụ chính.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Cột phải (1fr): Thông tin nhanh, Liên hệ, Ghi chú nội bộ */}
                    <div className="col-12 col-xl-5">
                      {/* Box 1: Thông tin nhanh */}
                      <div className="figma-side-box figma-side-box-gray mb-3">
                        <h3 className="figma-section-title mb-3">Thông tin nhanh</h3>
                        <div className="d-flex flex-column gap-3 text-secondary" style={{ fontSize: '13.5px' }}>
                          <div>
                            <span className="text-muted small d-block" style={{ fontSize: '12px' }}>Mức lương mong muốn</span>
                            <strong className="text-dark" style={{ fontSize: '14px' }}>25–30 triệu</strong>
                          </div>
                          <div>
                            <span className="text-muted small d-block" style={{ fontSize: '12px' }}>Học vấn</span>
                            <strong className="text-dark" style={{ fontSize: '14px' }}>ĐH FPT · Thiết kế đồ họa</strong>
                          </div>
                          <div>
                            <span className="text-muted small d-block" style={{ fontSize: '12px' }}>Có thể bắt đầu</span>
                            <strong className="text-dark" style={{ fontSize: '14px' }}>Sau 30 ngày</strong>
                          </div>
                        </div>
                      </div>

                      {/* Box 2: Liên hệ */}
                      <div className="figma-side-box mb-3">
                        <h3 className="figma-section-title mb-3">Liên hệ</h3>
                        <div className="d-flex flex-column gap-3" style={{ fontSize: '13.5px' }}>
                          <div className="d-flex align-items-center gap-2.5">
                            <FaEnvelope className="text-secondary opacity-75 flex-shrink-0" size={14} />
                            <a
                              href={`mailto:${selectedApp.candidate?.email || 'minh.anh@email.com'}`}
                              className="text-dark fw-bold text-decoration-none text-truncate"
                            >
                              {selectedApp.candidate?.email || 'minh.anh@email.com'}
                            </a>
                          </div>
                          <div className="d-flex align-items-center gap-2.5">
                            <FaPhone className="text-secondary opacity-75 flex-shrink-0" size={14} />
                            <a
                              href={`tel:${selectedApp.candidate?.phone || '090 123 4567'}`}
                              className="text-dark fw-bold text-decoration-none"
                            >
                              {selectedApp.candidate?.phone || '090 123 4567'}
                            </a>
                          </div>
                        </div>
                      </div>

                      {/* Box 3: Ghi chú nội bộ */}
                      <div className="figma-side-box">
                        <h3 className="figma-section-title mb-2">Ghi chú nội bộ</h3>
                        <textarea
                          className="form-control border p-2.5 text-dark"
                          style={{ fontSize: '13px', resize: 'none', borderRadius: '10px', minHeight: '80px' }}
                          rows={3}
                          placeholder="Thêm nhận xét cho đội tuyển dụng..."
                          value={candidateNotes[selectedApp.id] || ''}
                          onChange={(e) =>
                            setCandidateNotes({
                              ...candidateNotes,
                              [selectedApp.id]: e.target.value,
                            })
                          }
                        />
                        <div className="d-flex justify-content-end mt-2">
                          <button
                            type="button"
                            className="btn btn-link p-0 text-decoration-none fw-bold"
                            style={{ color: '#2557d6', fontSize: '12.5px' }}
                            onClick={() => handleSaveNote(selectedApp.id)}
                            disabled={savingNoteId === selectedApp.id}
                          >
                            {savingNoteId === selectedApp.id ? 'Đang lưu...' : 'Lưu ghi chú'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Modal xem CV trực tuyến */}
      <Modal
        show={cvModal.show}
        onHide={() => setCvModal({ ...cvModal, show: false })}
        size="lg"
        centered
      >
        <Modal.Header closeButton className="pb-2">
          <div>
            <Modal.Title className="h6 fw-bold mb-0 text-dark">Hồ sơ ứng viên: {cvModal.name}</Modal.Title>
            <small className="text-muted">{cvModal.jobTitle}</small>
          </div>
        </Modal.Header>
        <Modal.Body className="p-0 bg-light" style={{ height: '600px' }}>
          {cvModal.url ? (
            <iframe
              src={cvModal.url}
              title={`CV-${cvModal.name}`}
              width="100%"
              height="100%"
              style={{ border: 'none' }}
            />
          ) : (
            <div className="d-flex align-items-center justify-content-center h-100 text-muted">
              Không tìm thấy file CV đính kèm
            </div>
          )}
        </Modal.Body>
        <Modal.Footer className="py-2 d-flex justify-content-between">
          <span className="small text-muted">Tự động xem trước định dạng PDF / DOC</span>
          <div className="d-flex gap-2">
            <a
              href={cvModal.url}
              target="_blank"
              rel="noreferrer"
              className="figma-btn-white py-1 px-2.5"
            >
              <FaExternalLinkAlt size={11} /> Mở tab mới
            </a>
            <a
              href={cvModal.url}
              download
              className="figma-btn-royal py-1 px-2.5"
            >
              <FaDownload size={11} /> Tải file về máy
            </a>
          </div>
        </Modal.Footer>
      </Modal>

      {/* Modal Lên lịch phỏng vấn */}
      <Modal
        show={interviewModal.show}
        onHide={() => setInterviewModal({ ...interviewModal, show: false })}
        centered
      >
        <form onSubmit={handleSendInterview}>
          <Modal.Header closeButton>
            <Modal.Title className="h6 fw-bold mb-0 text-dark">
              Lên lịch phỏng vấn: {interviewModal.app?.candidate?.fullName}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <div className="mb-3">
              <label className="form-label small fw-semibold text-muted">Hình thức phỏng vấn</label>
              <div className="d-flex gap-3">
                <label className="d-flex align-items-center gap-1.5 small cursor-pointer">
                  <input
                    type="radio"
                    name="type"
                    value="ONLINE"
                    checked={interviewModal.type === 'ONLINE'}
                    onChange={(e) => setInterviewModal({ ...interviewModal, type: e.target.value })}
                  />
                  <span>Trực tuyến (Google Meet / Zoom)</span>
                </label>
                <label className="d-flex align-items-center gap-1.5 small cursor-pointer">
                  <input
                    type="radio"
                    name="type"
                    value="OFFLINE"
                    checked={interviewModal.type === 'OFFLINE'}
                    onChange={(e) => setInterviewModal({ ...interviewModal, type: e.target.value })}
                  />
                  <span>Tại văn phòng</span>
                </label>
              </div>
            </div>

            <div className="row g-2 mb-3">
              <div className="col-6">
                <label className="form-label small fw-semibold text-muted">Ngày phỏng vấn</label>
                <input
                  type="date"
                  className="form-control form-control-sm"
                  required
                  value={interviewModal.interviewDate}
                  onChange={(e) => setInterviewModal({ ...interviewModal, interviewDate: e.target.value })}
                />
              </div>
              <div className="col-6">
                <label className="form-label small fw-semibold text-muted">Giờ phỏng vấn</label>
                <input
                  type="time"
                  className="form-control form-control-sm"
                  required
                  value={interviewModal.interviewTime}
                  onChange={(e) => setInterviewModal({ ...interviewModal, interviewTime: e.target.value })}
                />
              </div>
            </div>

            {interviewModal.type === 'ONLINE' && (
              <div className="mb-3">
                <label className="form-label small fw-semibold text-muted">Link phòng họp</label>
                <input
                  type="url"
                  className="form-control form-control-sm"
                  placeholder="https://meet.google.com/..."
                  value={interviewModal.meetingLink}
                  onChange={(e) => setInterviewModal({ ...interviewModal, meetingLink: e.target.value })}
                />
              </div>
            )}

            <div className="mb-2">
              <label className="form-label small fw-semibold text-muted">Tin nhắn gửi ứng viên</label>
              <textarea
                className="form-control form-control-sm"
                rows={3}
                value={interviewModal.message}
                onChange={(e) => setInterviewModal({ ...interviewModal, message: e.target.value })}
              />
            </div>
          </Modal.Body>
          <Modal.Footer className="py-2">
            <button
              type="button"
              className="figma-btn-white py-1 px-3"
              onClick={() => setInterviewModal({ ...interviewModal, show: false })}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="figma-btn-royal py-1 px-3"
            >
              Gửi lời mời & Phê duyệt
            </button>
          </Modal.Footer>
        </form>
      </Modal>
    </div>
  );
}
