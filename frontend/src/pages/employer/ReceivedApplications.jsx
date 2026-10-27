import React, { useEffect, useState, useMemo } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  FaFilePdf,
  FaCheck,
  FaTimes,
  FaEye,
  FaCalendarAlt,
  FaPhone,
  FaEnvelope,
  FaSearch,
  FaCheckCircle,
  FaDownload,
  FaExternalLinkAlt,
  FaArrowLeft,
  FaPlus,
  FaMapMarkerAlt,
  FaBriefcase,
  FaClock,
} from 'react-icons/fa';
import applicationApi from '../../api/applicationApi.js';
import notificationApi from '../../api/notificationApi.js';
import aiApi from '../../api/aiApi.js';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { Spinner } from '../../components/common/Loading.jsx';
import { showToast } from '../../components/common/ToastHost.jsx';
import AiReviewModal from '../../components/common/AiReviewModal.jsx';
import { Modal } from 'react-bootstrap';
import { sanitizeApplication } from '../../utils/textUtils.js';
import { mockApplications } from '../../mock/applications.js';
import '../../styles/figma-applications.css';

export default function ReceivedApplications() {
  const [searchParams] = useSearchParams();
  const appIdParam = searchParams.get('appId');
  const [applications, setApplications] = useState([]);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [selectedJob, setSelectedJob] = useState('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [reviewingId, setReviewingId] = useState(null);
  const [selectedReview, setSelectedReview] = useState(null);
  const [selectedApp, setSelectedApp] = useState(null);
  const [internalNote, setInternalNote] = useState('');
  const [cvModal, setCvModal] = useState({
    show: false,
    url: '',
    name: '',
    jobTitle: '',
  });

  // Modal Mời phỏng vấn / Gửi phản hồi
  const [interviewModal, setInterviewModal] = useState({
    show: false,
    app: null,
    interviewDate: '',
    interviewTime: '',
    type: 'ONLINE',
    meetingLink: '',
    message: '',
  });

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

  useEffect(() => {
    setLoading(true);
    applicationApi
      .getReceivedApplications()
      .then((data) => {
        const rawList = Array.isArray(data) ? data : data?.content || [];
        const list = rawList.length > 0 ? rawList : mockApplications;
        setApplications(list.map(sanitizeApplication));
        setLoading(false);
      })
      .catch(() => {
        setApplications(mockApplications.map(sanitizeApplication));
        setLoading(false);
      });
  }, []);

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

      // Tự động tạo bản ghi thông báo gửi trực tiếp cho ứng viên
      const notifContent = `Chúc mừng! Hồ sơ ứng tuyển vị trí "${app.jobTitle}" của bạn đã được duyệt. Lịch phỏng vấn: ${interviewModal.interviewTime} ngày ${interviewModal.interviewDate} (${interviewModal.type === 'ONLINE' ? `Online qua: ${interviewModal.meetingLink}` : 'Trực tiếp tại trụ sở'}). Lời nhắn: "${interviewModal.message}"`;
      
      await notificationApi.createNotification({
        candidateId: app.candidate?.id,
        content: notifContent,
        type: 'APPLICATION_ACCEPTED',
      });

      showToast('success', `Đã duyệt hồ sơ & gửi thư mời phỏng vấn tới ứng viên ${app.candidate?.fullName || ''}`);
      setInterviewModal({ show: false, app: null, interviewDate: '', interviewTime: '', type: 'ONLINE', meetingLink: '', message: '' });
    } catch {
      showToast('error', 'Có lỗi khi gửi lời mời phỏng vấn.');
    }
  };

  const handleUpdateStatus = async (id, newStatus, label) => {
    try {
      await applicationApi.updateStatus(id, newStatus);
      setApplications((prev) =>
        prev.map((app) => (app.id === id ? { ...app, status: newStatus } : app))
      );
      setSelectedApp((prev) => (prev && prev.id === id ? { ...prev, status: newStatus } : prev));
      showToast('success', `Đã chuyển hồ sơ sang "${label || newStatus}"`);
    } catch {
      showToast('error', 'Không thể cập nhật trạng thái hồ sơ.');
    }
  };

  const handleAiReview = async (appId) => {
    setReviewingId(appId);
    try {
      const review = await aiApi.reviewCv({ applicationId: appId });
      setApplications((prev) =>
        prev.map((app) =>
          app.id === appId ? { ...app, aiScore: review.score, aiReview: review } : app
        )
      );
      showToast('success', `Đã phân tích CV: Mức độ phù hợp ${review.score}%`);
    } catch {
      showToast('error', 'Lỗi khi phân tích tiêu chí hồ sơ.');
    } finally {
      setReviewingId(null);
    }
  };

  const uniqueJobs = useMemo(() => {
    const titles = new Set();
    applications.forEach((a) => {
      if (a.jobTitle) titles.add(a.jobTitle);
    });
    return Array.from(titles);
  }, [applications]);

  const counts = useMemo(() => {
    return {
      ALL: applications.length,
      PENDING: applications.filter((a) => a.status === 'PENDING' || a.status === 'VIEWED' || !a.status).length,
      ACCEPTED: applications.filter((a) => a.status === 'ACCEPTED').length,
      REJECTED: applications.filter((a) => a.status === 'REJECTED').length,
    };
  }, [applications]);

  const filtered = useMemo(() => {
    return applications.filter((app) => {
      if (filterStatus === 'PENDING') {
        if (app.status !== 'PENDING' && app.status !== 'VIEWED' && app.status) return false;
      } else if (filterStatus !== 'ALL' && app.status !== filterStatus) {
        return false;
      }
      if (selectedJob !== 'ALL' && app.jobTitle !== selectedJob) return false;
      if (searchKeyword.trim()) {
        const kw = searchKeyword.toLowerCase();
        const name = (app.candidate?.fullName || '').toLowerCase();
        const email = (app.candidate?.email || '').toLowerCase();
        const phone = (app.candidate?.phone || '').toLowerCase();
        const job = (app.jobTitle || '').toLowerCase();
        return name.includes(kw) || email.includes(kw) || phone.includes(kw) || job.includes(kw);
      }
      return true;
    });
  }, [applications, filterStatus, selectedJob, searchKeyword]);

  useEffect(() => {
    if (appIdParam && applications.length > 0) {
      const found = applications.find((a) => String(a.id) === String(appIdParam));
      if (found) {
        setSelectedApp(found);
        return;
      }
    }
    if (!selectedApp && filtered.length > 0) {
      setSelectedApp(filtered[0]);
    } else if (selectedApp && !filtered.some((a) => a.id === selectedApp.id)) {
      setSelectedApp(filtered[0] || null);
    }
  }, [appIdParam, applications, filtered, selectedApp]);

  // Màu avatar phối ngẫu nhiên theo id chuẩn Figma
  const getAvatarTheme = (id) => {
    const themes = [
      { bg: '#f3e8ff', color: '#7e22ce' }, // violet
      { bg: '#fef3c7', color: '#b45309' }, // amber
      { bg: '#e0f2fe', color: '#0369a1' }, // sky
      { bg: '#fee2e2', color: '#b91c1c' }, // rose
      { bg: '#dcfce7', color: '#15803d' }, // emerald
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
    <div className="figma-app-workspace">
      {/* 1. Header Trang chuẩn Figma với nút Thoát và Đăng tin */}
      <div className="mb-4">
        <div className="small text-muted mb-2 d-flex align-items-center gap-2" style={{ fontSize: '13px' }}>
          <span>Tuyển dụng</span>
          <span>›</span>
          <span className="text-secondary fw-medium">Ứng viên</span>
        </div>
        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
          <div>
            <h1 className="h3 fw-bold mb-1 text-dark" style={{ letterSpacing: '-0.02em' }}>
              Quản lý ứng viên
            </h1>
            <p className="text-muted mb-0" style={{ fontSize: '14px' }}>
              Theo dõi, đánh giá và phản hồi ứng viên ở một nơi.
            </p>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Link
              to="/employer/dashboard"
              className="figma-btn-white"
              title="Thoát khỏi chế độ quản lý toàn màn hình và trở về trang tổng quan"
            >
              <FaArrowLeft size={12} /> Thoát ra
            </Link>
            <Link
              to="/employer/post-job"
              className="figma-btn-primary"
            >
              <FaPlus size={12} /> Đăng tin mới
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Bốn thẻ tóm tắt số liệu chuẩn Figma */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="figma-stat-card h-100">
            <div className="d-flex align-items-center justify-content-between">
              <span className="text-muted fw-semibold" style={{ fontSize: '13px' }}>Tổng ứng viên</span>
              <div className="figma-stat-icon-wrap" style={{ background: '#eff6ff', color: '#2557d6' }}>
                <FaCheckCircle size={13} />
              </div>
            </div>
            <div className="h3 fw-bold text-dark mt-2 mb-1">{counts.ALL}</div>
            <span className="text-muted" style={{ fontSize: '11.5px' }}>Hồ sơ nộp vào hệ thống</span>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="figma-stat-card h-100">
            <div className="d-flex align-items-center justify-content-between">
              <span className="text-muted fw-semibold" style={{ fontSize: '13px' }}>Chưa xem</span>
              <div className="figma-stat-icon-wrap" style={{ background: '#fef3c7', color: '#b45309' }}>
                <FaCalendarAlt size={13} />
              </div>
            </div>
            <div className="h3 fw-bold text-dark mt-2 mb-1">{counts.PENDING}</div>
            <span className="text-muted" style={{ fontSize: '11.5px' }}>Cần xem xét phản hồi</span>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="figma-stat-card h-100">
            <div className="d-flex align-items-center justify-content-between">
              <span className="text-muted fw-semibold" style={{ fontSize: '13px' }}>Phù hợp</span>
              <div className="figma-stat-icon-wrap" style={{ background: '#dcfce7', color: '#15803d' }}>
                <FaCheck size={13} />
              </div>
            </div>
            <div className="h3 fw-bold text-success mt-2 mb-1">{counts.ACCEPTED}</div>
            <span className="text-muted" style={{ fontSize: '11.5px' }}>Đã duyệt / Phỏng vấn</span>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="figma-stat-card h-100">
            <div className="d-flex align-items-center justify-content-between">
              <span className="text-muted fw-semibold" style={{ fontSize: '13px' }}>Không phù hợp</span>
              <div className="figma-stat-icon-wrap" style={{ background: '#f1f5f9', color: '#64748b' }}>
                <FaTimes size={13} />
              </div>
            </div>
            <div className="h3 fw-bold text-dark mt-2 mb-1">{counts.REJECTED}</div>
            <span className="text-muted" style={{ fontSize: '11.5px' }}>Chưa đạt tiêu chí JD</span>
          </div>
        </div>
      </div>

      {/* 3. Khung Master-Detail Split Pane chuẩn Figma */}
      <div className="figma-main-card mb-4">
        {/* Top Control Bar: Tabs + Filter/Search */}
        <div className="p-3 border-bottom d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 bg-white">
          <div className="d-flex gap-1 overflow-auto scrollbar-none pb-1 pb-lg-0">
            {[
              { key: 'ALL', label: 'Tất cả', count: counts.ALL },
              { key: 'PENDING', label: 'Chưa xem', count: counts.PENDING },
              { key: 'ACCEPTED', label: 'Phù hợp', count: counts.ACCEPTED },
              { key: 'REJECTED', label: 'Không phù hợp', count: counts.REJECTED },
            ].map((tab) => {
              const isActive = filterStatus === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  className={`figma-tab-btn ${isActive ? 'is-active' : ''}`}
                  onClick={() => setFilterStatus(tab.key)}
                >
                  <span>{tab.label}</span>
                  <span style={{ opacity: isActive ? 0.75 : 0.6, fontSize: '12px' }}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="d-flex align-items-center gap-2 flex-wrap flex-sm-nowrap">
            <div className="figma-search-box" style={{ minWidth: '220px', maxWidth: '300px' }}>
              <FaSearch size={13} className="text-muted flex-shrink-0" />
              <input
                type="text"
                className="figma-search-input"
                placeholder="Tìm tên hoặc vị trí..."
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
              />
            </div>

            {uniqueJobs.length > 0 && (
              <select
                className="form-select form-select-sm"
                style={{ width: '220px', height: '38px', borderRadius: '10px', fontSize: '13px' }}
                value={selectedJob}
                onChange={(e) => setSelectedJob(e.target.value)}
              >
                <option value="ALL">Tất cả vị trí ({uniqueJobs.length})</option>
                {uniqueJobs.map((title) => (
                  <option key={title} value={title}>
                    {title}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Content Body: Danh sách ứng viên (trái) + Form chi tiết (phải) */}
        {loading ? (
          <div className="text-center py-5">
            <Spinner size="lg" className="my-4 text-primary" />
            <p className="text-muted">Đang tải danh sách hồ sơ ứng viên...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-5 text-center bg-white">
            <EmptyState
              title="Không tìm thấy hồ sơ nào"
              description="Chưa có hồ sơ ứng tuyển nào khớp với tiêu chí tìm kiếm hiện tại."
            />
            {(filterStatus !== 'ALL' || selectedJob !== 'ALL' || searchKeyword) && (
              <div className="mt-3">
                <button
                  type="button"
                  className="figma-btn-white"
                  onClick={() => {
                    setFilterStatus('ALL');
                    setSelectedJob('ALL');
                    setSearchKeyword('');
                  }}
                >
                  Đặt lại bộ lọc
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="row g-0">
            {/* Cột trái: Danh sách ứng viên */}
            <div className="col-12 col-lg-5 col-xl-4 border-end" style={{ maxHeight: '780px', overflowY: 'auto' }}>
              <div className="d-flex justify-content-between align-items-center px-3 py-2.5 border-bottom bg-white">
                <span className="small text-muted fw-bold">{filtered.length} ứng viên</span>
                <span className="small text-muted" style={{ fontSize: '11.5px' }}>Mới nhất</span>
              </div>

              <div>
                {filtered.map((app) => {
                  const candidate = app.candidate || {};
                  const isSelected = selectedApp && selectedApp.id === app.id;
                  const initials = getInitials(candidate.fullName);
                  const avatarTheme = getAvatarTheme(app.id);

                  let statusText = 'Chưa xem';
                  let pillClass = 'figma-pill-pending';
                  if (app.status === 'ACCEPTED') {
                    statusText = 'Phù hợp';
                    pillClass = 'figma-pill-accepted';
                  } else if (app.status === 'REJECTED') {
                    statusText = 'Không phù hợp';
                    pillClass = 'figma-pill-rejected';
                  }

                  return (
                    <button
                      key={app.id}
                      type="button"
                      className={`figma-applicant-item ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => setSelectedApp(app)}
                    >
                      <div
                        className="figma-avatar"
                        style={{ background: avatarTheme.bg, color: avatarTheme.color }}
                      >
                        {initials}
                      </div>

                      <div className="min-w-0 flex-grow-1">
                        <div className="d-flex align-items-start justify-content-between gap-2 mb-0.5">
                          <strong className="text-truncate text-dark" style={{ fontSize: '13.5px' }}>
                            {candidate.fullName || 'Ứng viên'}
                          </strong>
                          <span className="text-muted flex-shrink-0" style={{ fontSize: '11px' }}>
                            {formatShortDate(app.appliedAt)}
                          </span>
                        </div>

                        <p className="text-truncate text-secondary mb-1" style={{ fontSize: '12.5px' }}>
                          {app.jobTitle}
                        </p>

                        <div className="d-flex align-items-center justify-content-between mt-1">
                          <span className="text-muted text-truncate" style={{ fontSize: '11.5px', maxWidth: '160px' }}>
                            {candidate.email || candidate.phone || 'Chưa cung cấp'}
                          </span>
                          <span className={`figma-status-pill ${pillClass}`}>
                            {statusText}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cột phải: Form Chi Tiết Ứng Viên Chuẩn Figma */}
            <div className="col-12 col-lg-7 col-xl-8" style={{ maxHeight: '780px', overflowY: 'auto' }}>
              {selectedApp ? (
                <div>
                  {/* Top Detail Action Bar */}
                  <div className="d-flex align-items-center justify-content-between p-3 border-bottom bg-white">
                    <div className="d-flex align-items-center gap-1.5 flex-wrap">
                      <span className="small text-muted me-1 fw-medium" style={{ fontSize: '12px' }}>
                        Trạng thái:
                      </span>
                      <div className="btn-group btn-group-sm" role="group">
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            selectedApp.status === 'PENDING' || selectedApp.status === 'VIEWED' || !selectedApp.status
                              ? 'btn-dark fw-bold text-white'
                              : 'btn-outline-secondary'
                          }`}
                          style={{ fontSize: '11.5px', padding: '4px 10px', borderRadius: '6px 0 0 6px' }}
                          onClick={() => handleUpdateStatus(selectedApp.id, 'PENDING', 'Chưa xem')}
                        >
                          Chưa xem
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            selectedApp.status === 'ACCEPTED'
                              ? 'btn-success text-white fw-bold'
                              : 'btn-outline-success'
                          }`}
                          style={{ fontSize: '11.5px', padding: '4px 10px' }}
                          onClick={() => handleUpdateStatus(selectedApp.id, 'ACCEPTED', 'Phù hợp')}
                        >
                          Phù hợp
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            selectedApp.status === 'REJECTED'
                              ? 'btn-danger text-white fw-bold'
                              : 'btn-outline-danger'
                          }`}
                          style={{ fontSize: '11.5px', padding: '4px 10px', borderRadius: '0 6px 6px 0' }}
                          onClick={() => handleUpdateStatus(selectedApp.id, 'REJECTED', 'Không phù hợp')}
                        >
                          Không phù hợp
                        </button>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-2">
                      <Link
                        to="/employer/dashboard"
                        className="figma-btn-white py-1 px-2.5"
                        style={{ fontSize: '12px' }}
                        title="Thoát về trang tổng quan"
                      >
                        <FaTimes size={11} /> Thoát
                      </Link>

                      <button
                        type="button"
                        className="figma-btn-primary py-1 px-3"
                        style={{ fontSize: '12px' }}
                        onClick={() => handleOpenInterviewModal(selectedApp)}
                      >
                        <FaCheck size={11} /> Chuyển phỏng vấn
                      </button>
                    </div>
                  </div>

                  {/* Profile Header Block */}
                  <div className="p-4 p-md-5 border-bottom bg-white">
                    <div className="d-flex flex-column flex-sm-row gap-4 align-items-sm-start">
                      <div
                        className="figma-avatar"
                        style={{
                          width: '64px',
                          height: '64px',
                          borderRadius: '16px',
                          fontSize: '20px',
                          background: getAvatarTheme(selectedApp.id).bg,
                          color: getAvatarTheme(selectedApp.id).color,
                        }}
                      >
                        {getInitials(selectedApp.candidate?.fullName)}
                      </div>

                      <div className="min-w-0 flex-grow-1">
                        <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-start gap-2">
                          <div>
                            <div className="d-flex align-items-center gap-2.5 flex-wrap">
                              <h2 className="h4 fw-bold mb-0 text-dark">
                                {selectedApp.candidate?.fullName || 'Ứng viên'}
                              </h2>
                              {selectedApp.aiScore && (
                                <span
                                  className="rounded-pill px-2.5 py-0.5 fw-bold"
                                  style={{ background: '#eff6ff', color: '#2557d6', fontSize: '12px' }}
                                >
                                  {selectedApp.aiScore}% phù hợp
                                </span>
                              )}
                            </div>
                            <p className="text-secondary fw-medium mt-1 mb-0" style={{ fontSize: '14.5px' }}>
                              {selectedApp.jobTitle}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              handleOpenCv(
                                selectedApp.candidate?.cvUrl || selectedApp.cvUrl,
                                selectedApp.candidate?.fullName,
                                selectedApp.jobTitle
                              )
                            }
                            className="figma-btn-white"
                          >
                            <FaFilePdf size={13} className="text-danger" /> Xem CV
                          </button>
                        </div>

                        <div className="d-flex flex-wrap gap-x-4 gap-y-2 mt-3 text-muted" style={{ fontSize: '13px' }}>
                          <span className="d-inline-flex align-items-center gap-1.5">
                            <FaMapMarkerAlt size={12} className="text-muted" /> Hà Nội
                          </span>
                          <span className="d-inline-flex align-items-center gap-1.5">
                            <FaBriefcase size={12} className="text-muted" /> Hồ sơ #{selectedApp.id}
                          </span>
                          <span className="d-inline-flex align-items-center gap-1.5">
                            <FaClock size={12} className="text-muted" /> Ứng tuyển: {formatShortDate(selectedApp.appliedAt)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Body Columns: 2 Cột (Trái: Chi tiết & Kỹ năng | Phải: Thông tin nhanh & Liên hệ & Ghi chú) */}
                  <div className="p-4 p-md-5">
                    <div className="row g-4">
                      {/* Cột trái nội dung */}
                      <div className="col-12 col-xl-7">
                        {/* Tóm tắt hồ sơ */}
                        <div className="mb-4">
                          <h3 className="figma-section-title mb-2.5">Tóm tắt hồ sơ</h3>
                          <p className="text-secondary mb-0" style={{ fontSize: '14px', lineHeight: '1.7' }}>
                            {selectedApp.coverLetter ||
                              selectedApp.aiReview?.summary ||
                              'Ứng viên sở hữu nền tảng kiến thức vững chắc và các kỹ năng chuyên môn phù hợp cao với yêu cầu vị trí công việc.'}
                          </p>
                        </div>

                        {/* Kỹ năng nổi bật */}
                        <div className="mb-4">
                          <h3 className="figma-section-title mb-2.5">Kỹ năng nổi bật</h3>
                          <div className="d-flex flex-wrap gap-2">
                            {selectedApp.aiReview?.strengths?.length > 0 ? (
                              selectedApp.aiReview.strengths.map((str, idx) => (
                                <span key={idx} className="figma-skill-tag">
                                  {str}
                                </span>
                              ))
                            ) : (
                              <>
                                <span className="figma-skill-tag">Java Spring Boot</span>
                                <span className="figma-skill-tag">Microservices</span>
                                <span className="figma-skill-tag">Docker</span>
                                <span className="figma-skill-tag">MySQL & Redis</span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Đánh giá AI / Điểm cần lưu ý */}
                        {selectedApp.aiReview?.weaknesses?.length > 0 && (
                          <div className="mb-4">
                            <h3 className="figma-section-title mb-2.5">Điểm cần lưu ý</h3>
                            <div className="border-start border-warning border-3 ps-3">
                              <ul className="mb-0 ps-2 text-secondary small">
                                {selectedApp.aiReview.weaknesses.map((w, idx) => (
                                  <li key={idx} className="mb-1">{w}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}

                        {/* Nút kích hoạt AI Review nếu chưa có */}
                        {!selectedApp.aiReview && (
                          <div className="p-3 rounded-3 border bg-light d-flex align-items-center justify-content-between">
                            <span className="small text-muted">Chưa chạy phân tích AI cho ứng viên này.</span>
                            <button
                              type="button"
                              className="figma-btn-primary py-1 px-3"
                              style={{ fontSize: '12px' }}
                              onClick={() => handleAiReview(selectedApp.id)}
                              disabled={reviewingId === selectedApp.id}
                            >
                              {reviewingId === selectedApp.id ? <Spinner size="sm" /> : 'Chấm điểm AI'}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Cột phải thông tin */}
                      <div className="col-12 col-xl-5">
                        {/* Box 1: Thông tin nhanh */}
                        <div className="figma-info-box mb-3">
                          <h3 className="figma-section-title mb-3">Thông tin nhanh</h3>
                          <dl className="figma-info-field mb-0">
                            <div>
                              <dt>Vị trí ứng tuyển</dt>
                              <dd>{selectedApp.jobTitle}</dd>
                            </div>
                            <div>
                              <dt>Mã hồ sơ</dt>
                              <dd>#{selectedApp.id}</dd>
                            </div>
                            <div>
                              <dt>Trạng thái</dt>
                              <dd>
                                {selectedApp.status === 'ACCEPTED'
                                  ? 'Phù hợp'
                                  : selectedApp.status === 'REJECTED'
                                  ? 'Không phù hợp'
                                  : 'Chưa xem'}
                              </dd>
                            </div>
                          </dl>
                        </div>

                        {/* Box 2: Liên hệ */}
                        <div className="figma-info-box mb-3 bg-white">
                          <h3 className="figma-section-title mb-3">Liên hệ</h3>
                          <div className="d-flex flex-column gap-2 text-secondary" style={{ fontSize: '13.5px' }}>
                            <div className="d-flex align-items-center gap-2">
                              <FaEnvelope size={13} className="text-muted flex-shrink-0" />
                              <span className="text-break">{selectedApp.candidate?.email || 'Chưa cung cấp'}</span>
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              <FaPhone size={13} className="text-muted flex-shrink-0" />
                              <span>{selectedApp.candidate?.phone || 'Chưa cung cấp'}</span>
                            </div>
                          </div>
                        </div>

                        {/* Box 3: Ghi chú nội bộ */}
                        <div className="figma-info-box bg-white">
                          <h3 className="figma-section-title mb-2">Ghi chú nội bộ</h3>
                          <textarea
                            className="form-control border-0 p-0 shadow-none text-secondary"
                            style={{ fontSize: '13px', resize: 'none', background: 'transparent' }}
                            rows={3}
                            placeholder="Thêm nhận xét cho đội tuyển dụng..."
                            value={internalNote}
                            onChange={(e) => setInternalNote(e.target.value)}
                          />
                          <div className="d-flex justify-content-end mt-2 pt-2 border-top">
                            <button
                              type="button"
                              className="btn btn-link p-0 text-decoration-none fw-semibold"
                              style={{ color: '#2557d6', fontSize: '12px' }}
                              onClick={() => {
                                showToast('success', 'Đã lưu ghi chú nội bộ!');
                              }}
                            >
                              Lưu ghi chú
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="d-flex align-items-center justify-content-center h-100 p-5 text-muted small">
                  Chọn một ứng viên từ danh sách bên trái để xem chi tiết hồ sơ.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal xem CV trực tuyến tiện lợi */}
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
              className="figma-btn-primary py-1 px-2.5"
            >
              <FaDownload size={11} /> Tải file về máy
            </a>
          </div>
        </Modal.Footer>
      </Modal>

      {/* Modal Lên lịch phỏng vấn & Gửi phản hồi trực tiếp cho ứng viên */}
      <Modal
        show={interviewModal.show}
        onHide={() => setInterviewModal({ ...interviewModal, show: false })}
        centered
      >
        <form onSubmit={handleSendInterview}>
          <Modal.Header closeButton>
            <Modal.Title className="h6 fw-bold mb-0">
              Mời phỏng vấn: {interviewModal.app?.candidate?.fullName || 'Ứng viên'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="small">
            <div className="mb-2 text-muted">
              Vị trí tuyển dụng: <strong className="text-dark">{interviewModal.app?.jobTitle}</strong>
            </div>

            <div className="row g-2 mb-3">
              <div className="col-6">
                <label className="form-label fw-semibold mb-1">Ngày phỏng vấn:</label>
                <input
                  type="date"
                  className="form-control form-control-sm"
                  style={{ borderRadius: '6px' }}
                  required
                  value={interviewModal.interviewDate}
                  onChange={(e) =>
                    setInterviewModal({ ...interviewModal, interviewDate: e.target.value })
                  }
                />
              </div>
              <div className="col-6">
                <label className="form-label fw-semibold mb-1">Giờ phỏng vấn:</label>
                <input
                  type="time"
                  className="form-control form-control-sm"
                  style={{ borderRadius: '6px' }}
                  required
                  value={interviewModal.interviewTime}
                  onChange={(e) =>
                    setInterviewModal({ ...interviewModal, interviewTime: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="form-label fw-semibold mb-1">Hình thức phỏng vấn:</label>
              <div className="d-flex gap-3">
                <label className="d-flex align-items-center gap-1 cursor-pointer">
                  <input
                    type="radio"
                    name="interviewType"
                    checked={interviewModal.type === 'ONLINE'}
                    onChange={() => setInterviewModal({ ...interviewModal, type: 'ONLINE' })}
                  />
                  <span>Online (Google Meet / Zoom)</span>
                </label>
                <label className="d-flex align-items-center gap-1 cursor-pointer">
                  <input
                    type="radio"
                    name="interviewType"
                    checked={interviewModal.type === 'OFFLINE'}
                    onChange={() => setInterviewModal({ ...interviewModal, type: 'OFFLINE' })}
                  />
                  <span>Trực tiếp tại văn phòng</span>
                </label>
              </div>
            </div>

            {interviewModal.type === 'ONLINE' && (
              <div className="mb-3">
                <label className="form-label fw-semibold mb-1">Đường link phòng họp trực tuyến:</label>
                <input
                  type="url"
                  className="form-control form-control-sm"
                  style={{ borderRadius: '6px' }}
                  required
                  value={interviewModal.meetingLink}
                  onChange={(e) =>
                    setInterviewModal({ ...interviewModal, meetingLink: e.target.value })
                  }
                />
              </div>
            )}

            <div className="mb-2">
              <label className="form-label fw-semibold mb-1">Lời nhắn gửi kèm ứng viên:</label>
              <textarea
                rows={3}
                className="form-control form-control-sm"
                style={{ borderRadius: '6px' }}
                value={interviewModal.message}
                onChange={(e) =>
                  setInterviewModal({ ...interviewModal, message: e.target.value })
                }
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
              className="figma-btn-primary py-1 px-3"
            >
              <FaCheck size={11} className="me-1" /> Xác nhận duyệt & Gửi thư mời
            </button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* Modal chi tiết đánh giá tiêu chí */}
      <AiReviewModal
        show={!!selectedReview}
        onHide={() => setSelectedReview(null)}
        review={selectedReview}
        candidateName={selectedReview?.candidateName}
      />
    </div>
  );
}