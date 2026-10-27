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

  return (
    <div className="received-applications-page">
      {/* 1. Header Trang chuẩn Figma với nút Thoát và Đăng tin */}
      <div className="mb-4 pb-2 border-bottom">
        <div className="small text-muted mb-1.5 d-flex align-items-center gap-1.5" style={{ fontSize: '12px' }}>
          <span>Tuyển dụng</span>
          <span>›</span>
          <span className="text-dark fw-medium">Ứng viên</span>
          <span>›</span>
          <span className="text-primary fw-medium">Quản lý ứng viên</span>
        </div>
        <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
          <div>
            <h1 className="h4 fw-bold mb-1 text-dark">Quản lý ứng viên</h1>
            <p className="small text-muted mb-0">
              Theo dõi, đánh giá và phản hồi ứng viên ở một nơi.
            </p>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Link
              to="/employer/dashboard"
              className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1.5 px-3 py-1.5 fw-semibold"
              title="Thoát khỏi chế độ quản lý toàn màn hình và trở về trang tổng quan"
            >
              <FaArrowLeft size={11} /> Thoát ra
            </Link>
            <Link
              to="/employer/post-job"
              className="btn btn-sm btn-brand d-inline-flex align-items-center gap-1.5 px-3 py-1.5 fw-semibold"
            >
              <FaPlus size={11} /> Đăng tin mới
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Bốn thẻ tóm tắt số liệu chuẩn Figma */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="card p-3 bg-white border h-100">
            <span className="small text-muted fw-medium d-block mb-1">Tổng ứng viên</span>
            <div className="h3 fw-bold text-dark mb-0">{counts.ALL}</div>
            <span className="text-muted" style={{ fontSize: '11px' }}>Hồ sơ nộp vào hệ thống</span>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card p-3 bg-white border h-100">
            <span className="small text-muted fw-medium d-block mb-1">Chưa xem</span>
            <div className="h3 fw-bold text-warning-emphasis mb-0">{counts.PENDING}</div>
            <span className="text-warning-emphasis" style={{ fontSize: '11px' }}>Cần xem xét phản hồi</span>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card p-3 bg-white border h-100">
            <span className="small text-muted fw-medium d-block mb-1">Phù hợp</span>
            <div className="h3 fw-bold text-success mb-0">{counts.ACCEPTED}</div>
            <span className="text-success" style={{ fontSize: '11px' }}>Đã duyệt / Mời phỏng vấn</span>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card p-3 bg-white border h-100">
            <span className="small text-muted fw-medium d-block mb-1">Không phù hợp</span>
            <div className="h3 fw-bold text-secondary mb-0">{counts.REJECTED}</div>
            <span className="text-secondary" style={{ fontSize: '11px' }}>Chưa đạt tiêu chí JD</span>
          </div>
        </div>
      </div>

      {/* 3. Khung Form Quản lý Hồ sơ Master-Detail Chuẩn Figma */}
      <div className="applications-form-card mb-4">
        {/* Top bar: Dải Tab 3 dạng trạng thái + Ô tìm kiếm & lọc vị trí */}
        <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between p-3 gap-3 border-bottom bg-white">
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
                  aria-pressed={isActive}
                  className={`btn btn-sm border-0 d-inline-flex align-items-center gap-1.5 px-3 py-2 fw-semibold ${
                    isActive ? 'bg-dark text-white' : 'text-secondary hover-bg-light'
                  }`}
                  style={{ borderRadius: '2px', fontSize: '13px', whiteSpace: 'nowrap' }}
                  onClick={() => setFilterStatus(tab.key)}
                >
                  <span>{tab.label}</span>
                  <span
                    style={{
                      fontSize: '12px',
                      color: isActive ? 'rgba(255,255,255,0.75)' : '#94a3b8',
                      fontWeight: 'normal',
                    }}
                  >
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="d-flex align-items-center gap-2 flex-wrap flex-sm-nowrap">
            <div className="input-group" style={{ minWidth: '220px', maxWidth: '320px' }}>
              <span className="input-group-text bg-white border-end-0 text-muted py-1.5">
                <FaSearch size={12} />
              </span>
              <input
                type="text"
                className="form-control form-control-sm border-start-0 ps-0"
                placeholder="Tìm tên hoặc vị trí..."
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
              />
            </div>

            {uniqueJobs.length > 0 && (
              <select
                className="form-select form-select-sm"
                style={{ width: '220px' }}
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

        {/* Master - Detail Split Pane */}
        {loading ? (
          <div className="text-center py-5">
            <Spinner size="lg" className="my-4 text-warning" />
            <p className="text-muted">Đang tải danh sách hồ sơ...</p>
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
                  className="btn btn-sm btn-outline-secondary"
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
            {/* Cột trái: Danh sách ứng viên (Scrollable) */}
            <div className="col-12 col-lg-5 col-xl-4 border-end applicant-list-pane">
              <div className="p-2.5 px-3 bg-light border-bottom d-flex justify-content-between align-items-center">
                <span className="small text-muted fw-semibold">
                  {filtered.length} ứng viên
                </span>
                <span className="small text-muted" style={{ fontSize: '11.5px' }}>
                  Chọn để xem chi tiết
                </span>
              </div>

              <div>
                {filtered.map((app) => {
                  const candidate = app.candidate || {};
                  const isSelected = selectedApp && selectedApp.id === app.id;
                  const initial = (candidate.fullName || 'U').charAt(0).toUpperCase();

                  return (
                    <div
                      key={app.id}
                      className={`applicant-card-item ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => setSelectedApp(app)}
                    >
                      <div className="d-flex align-items-start gap-2.5">
                        <div
                          className="rounded-1 d-flex align-items-center justify-content-center flex-shrink-0 text-white fw-bold"
                          style={{
                            width: '38px',
                            height: '38px',
                            fontSize: '14px',
                            background: isSelected ? '#2563eb' : '#64748b',
                          }}
                        >
                          {initial}
                        </div>

                        <div className="min-w-0 flex-grow-1">
                          <div className="d-flex justify-content-between align-items-baseline gap-1 mb-0.5">
                            <span className="fw-bold text-dark text-truncate" style={{ fontSize: '13.5px' }}>
                              {candidate.fullName || 'Ứng viên'}
                            </span>
                            <span className="text-muted" style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
                              {app.appliedAt ? (app.appliedAt.includes('T') ? app.appliedAt.split('T')[0] : app.appliedAt) : '26/10/2026'}
                            </span>
                          </div>

                          <div className="text-truncate small text-secondary fw-medium mb-1" style={{ fontSize: '12.5px' }}>
                            {app.jobTitle}
                          </div>

                          <div className="d-flex justify-content-between align-items-center gap-2">
                            <span className="text-muted text-truncate" style={{ fontSize: '11.5px', maxWidth: '170px' }}>
                              {candidate.email || candidate.phone || 'Chưa có SĐT'}
                            </span>
                            <StatusBadge status={app.status || 'PENDING'} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cột phải: Form hiển thị chi tiết ứng viên */}
            <div className="col-12 col-lg-7 col-xl-8 applicant-detail-pane">
              {selectedApp ? (
                <div>
                  {/* Top Toolbar hành động */}
                  <div className="p-3 border-bottom bg-white d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <div className="d-flex align-items-center gap-1.5">
                      <span className="small text-muted me-1 fw-medium" style={{ fontSize: '12px' }}>
                        Trạng thái:
                      </span>
                      <div className="btn-group btn-group-sm" role="group">
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            selectedApp.status === 'PENDING' || selectedApp.status === 'VIEWED' || !selectedApp.status
                              ? 'btn-warning text-dark fw-bold'
                              : 'btn-outline-secondary'
                          }`}
                          style={{ fontSize: '11.5px', padding: '4px 9px' }}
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
                          style={{ fontSize: '11.5px', padding: '4px 9px' }}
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
                          style={{ fontSize: '11.5px', padding: '4px 9px' }}
                          onClick={() => handleUpdateStatus(selectedApp.id, 'REJECTED', 'Không phù hợp')}
                        >
                          Không phù hợp
                        </button>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-2">
                      <Link
                        to="/employer/dashboard"
                        className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1 px-2.5 py-1.5"
                        title="Thoát về trang tổng quan"
                      >
                        <FaTimes size={11} /> Thoát
                      </Link>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary text-white d-inline-flex align-items-center gap-1.5 px-3 py-1.5 fw-semibold"
                        onClick={() => handleOpenInterviewModal(selectedApp)}
                      >
                        <FaCheck size={11} /> Mời phỏng vấn
                      </button>
                    </div>
                  </div>

                  {/* Chi tiết nội dung hồ sơ */}
                  <div className="p-4">
                    {/* Header profile */}
                    <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-start gap-3 pb-3 mb-3 border-bottom">
                      <div className="d-flex align-items-center gap-3">
                        <div
                          className="rounded-2 d-flex align-items-center justify-content-center text-white fw-bold"
                          style={{ width: '54px', height: '54px', fontSize: '18px', background: '#2563eb' }}
                        >
                          {(selectedApp.candidate?.fullName || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                            <h2 className="h5 fw-bold mb-0 text-dark">
                              {selectedApp.candidate?.fullName || 'Ứng viên'}
                            </h2>
                            {selectedApp.aiScore && (
                              <span className="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-0.5" style={{ fontSize: '11.5px' }}>
                                {selectedApp.aiScore}% phù hợp
                              </span>
                            )}
                          </div>
                          <p className="small text-secondary mb-0 fw-medium">
                            {selectedApp.jobTitle} • Mã hồ sơ #{selectedApp.id}
                          </p>
                        </div>
                      </div>

                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenCv(selectedApp.candidate?.cvUrl || selectedApp.cvUrl, selectedApp.candidate?.fullName, selectedApp.jobTitle)}
                          className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1.5 px-3 py-1.5 fw-semibold"
                        >
                          <FaFilePdf className="text-danger" size={13} /> Xem CV
                        </button>
                      </div>
                    </div>

                    {/* Thông tin nhanh liên hệ */}
                    <div className="row g-2.5 mb-3">
                      <div className="col-12 col-sm-6">
                        <div className="p-2.5 px-3 bg-light rounded-1 border small">
                          <span className="text-muted d-block" style={{ fontSize: '11.5px' }}>Email liên hệ</span>
                          <span className="fw-semibold text-dark text-break d-flex align-items-center gap-1.5 mt-0.5">
                            <FaEnvelope size={11} className="text-secondary" />
                            {selectedApp.candidate?.email || 'Chưa cung cấp'}
                          </span>
                        </div>
                      </div>
                      <div className="col-12 col-sm-6">
                        <div className="p-2.5 px-3 bg-light rounded-1 border small">
                          <span className="text-muted d-block" style={{ fontSize: '11.5px' }}>Số điện thoại</span>
                          <span className="fw-semibold text-dark d-flex align-items-center gap-1.5 mt-0.5">
                            <FaPhone size={11} className="text-secondary" />
                            {selectedApp.candidate?.phone || 'Chưa cung cấp'}
                          </span>
                        </div>
                      </div>
                      <div className="col-12 col-sm-6">
                        <div className="p-2.5 px-3 bg-light rounded-1 border small">
                          <span className="text-muted d-block" style={{ fontSize: '11.5px' }}>Ngày nộp hồ sơ</span>
                          <span className="fw-semibold text-dark d-flex align-items-center gap-1.5 mt-0.5">
                            <FaCalendarAlt size={11} className="text-secondary" />
                            {selectedApp.appliedAt ? (selectedApp.appliedAt.includes('T') ? selectedApp.appliedAt.split('T')[0] : selectedApp.appliedAt) : '26/10/2026'}
                          </span>
                        </div>
                      </div>
                      <div className="col-12 col-sm-6">
                        <div className="p-2.5 px-3 bg-light rounded-1 border small">
                          <span className="text-muted d-block" style={{ fontSize: '11.5px' }}>Trạng thái hiện tại</span>
                          <div className="mt-0.5">
                            <StatusBadge status={selectedApp.status || 'PENDING'} />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Tóm tắt hồ sơ / Thư giới thiệu */}
                    {selectedApp.coverLetter && (
                      <div className="mb-3">
                        <h6 className="fw-bold text-dark small mb-1.5">
                          Tóm tắt hồ sơ / Thư giới thiệu
                        </h6>
                        <div className="p-3 bg-light rounded-1 border small text-secondary" style={{ lineHeight: '1.65', whiteSpace: 'pre-line' }}>
                          {selectedApp.coverLetter}
                        </div>
                      </div>
                    )}

                    {/* Đánh giá tiêu chí hồ sơ / AI Review */}
                    {selectedApp.aiReview ? (
                      <div className="p-3 rounded-1 border bg-light">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <h6 className="fw-bold small text-dark mb-0 d-flex align-items-center gap-1.5">
                            <FaCheckCircle className="text-success" size={13} /> Đánh giá tiêu chí hồ sơ
                          </h6>
                          <span className="badge bg-dark text-white fw-semibold">
                            {selectedApp.aiScore}/100 điểm
                          </span>
                        </div>
                        {selectedApp.aiReview.summary && (
                          <p className="small text-secondary mb-2" style={{ lineHeight: '1.6' }}>
                            {selectedApp.aiReview.summary}
                          </p>
                        )}
                        {selectedApp.aiReview.strengths?.length > 0 && (
                          <div className="small mb-2">
                            <strong className="text-success">Kỹ năng & Điểm mạnh nổi bật:</strong>
                            <ul className="mb-1 ps-3 text-secondary mt-1">
                              {selectedApp.aiReview.strengths.map((s, idx) => (
                                <li key={idx} className="mb-0.5">{s}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {selectedApp.aiReview.weaknesses?.length > 0 && (
                          <div className="small">
                            <strong className="text-warning-emphasis">Cần lưu ý:</strong>
                            <ul className="mb-0 ps-3 text-secondary mt-1">
                              {selectedApp.aiReview.weaknesses.map((w, idx) => (
                                <li key={idx} className="mb-0.5">{w}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-3 rounded-1 border bg-light d-flex justify-content-between align-items-center">
                        <span className="small text-muted">Chưa có kết quả phân tích AI cho ứng viên này.</span>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => handleAiReview(selectedApp.id)}
                          disabled={reviewingId === selectedApp.id}
                        >
                          {reviewingId === selectedApp.id ? <Spinner size="sm" /> : 'Chấm điểm AI'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="d-flex align-items-center justify-content-center h-100 p-5 text-muted small">
                  Chọn một ứng viên từ danh sách bên trái để xem toàn bộ thông tin chi tiết.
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
              className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1"
            >
              <FaExternalLinkAlt size={11} /> Mở tab mới
            </a>
            <a
              href={cvModal.url}
              download
              className="btn btn-sm btn-brand d-inline-flex align-items-center gap-1"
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
              className="btn btn-sm btn-light border"
              style={{ borderRadius: '6px' }}
              onClick={() => setInterviewModal({ ...interviewModal, show: false })}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="btn btn-sm btn-success text-white"
              style={{ borderRadius: '6px' }}
            >
              <FaCheck className="me-1" /> Xác nhận duyệt & Gửi thư mời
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