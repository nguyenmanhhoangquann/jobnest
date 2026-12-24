import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Modal } from 'react-bootstrap';
import {
  LuSearch,
  LuFileText,
  LuExternalLink,
  LuTrash2,
  LuPencil,
  LuCalendar,
  LuBriefcase,
  LuUpload,
} from 'react-icons/lu';
import applicationApi from '../../api/applicationApi.js';
import { formatInterviewTime, formatDateTimeVN } from '../../utils/textUtils.js';
import { Spinner } from '../../components/common/Loading.jsx';
import { showToast } from '../../components/common/ToastHost.jsx';

const BACKEND_ORIGIN = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? 'https://jobnest-backend-8n3w.onrender.com/api'
    : 'http://localhost:8080/api')
).replace(/\/api\/?$/, '');

const STATIC_SAMPLE_CVS = new Set([
  '/files/cv_sample.pdf',
  '/files/cv_hung_nguyen.pdf',
  '/files/cv_bao_pham.pdf',
  '/files/cv_linh_do.pdf',
  '/files/cv_mai_tran.pdf',
  '/files/cv_tuan_le.pdf',
]);

function resolveCvUrl(url) {
  if (!url) return '/files/cv_sample.pdf';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) return url;
  const normalized = url.startsWith('/') ? url : `/${url}`;
  if (STATIC_SAMPLE_CVS.has(normalized)) return normalized;
  if (normalized.startsWith('/files/') || normalized.startsWith('/uploads/') || normalized.startsWith('/api/')) {
    return `${BACKEND_ORIGIN}${normalized}`;
  }
  return normalized;
}

// Khớp đúng trạng thái backend: PENDING, VIEWED, INTERVIEW, ACCEPTED, REJECTED
const APP_STATUS_META = {
  PENDING: { label: 'Chờ duyệt', dot: 'is-amber' },
  VIEWED: { label: 'NTD đã xem hồ sơ', dot: 'is-orange' },
  INTERVIEW: { label: 'Mời phỏng vấn', dot: 'is-green' },
  ACCEPTED: { label: 'Phù hợp / Trúng tuyển', dot: 'is-green' },
  REJECTED: { label: 'Chưa phù hợp', dot: 'is-red' },
};

export default function AppliedJobs() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const [editModal, setEditModal] = useState({
    show: false,
    app: null,
    fullName: '',
    email: '',
    phone: '',
    coverLetter: '',
    cvFile: null,
    saving: false,
    error: '',
  });

  const handleOpenCv = async (rawUrl) => {
    const resolved = resolveCvUrl(rawUrl);
    if (!resolved.startsWith(BACKEND_ORIGIN)) {
      window.open(resolved, '_blank', 'noopener,noreferrer');
      return;
    }
    try {
      const token = localStorage.getItem('jn_token');
      const resp = await fetch(resolved, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) {
        showToast('error', 'Không thể mở file CV từ máy chủ (có thể phiên đăng nhập đã hết hạn hoặc file không tồn tại).');
        return;
      }
      const blob = await resp.blob();
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch {
      showToast('error', 'Lỗi kết nối khi tải file CV. Vui lòng thử lại.');
    }
  };

  const fetchMyApplications = () => {
    setLoading(true);
    setLoadError('');
    applicationApi
      .getMyApplications({ size: 100 })
      .then((data) => {
        const list = Array.isArray(data) ? data : data?.content || [];
        setApplications(list);
        setLoading(false);
      })
      .catch((err) => {
        setApplications([]);
        setLoadError(
          err?.response?.data?.message ||
            'Không thể tải danh sách hồ sơ đã nộp lúc này. Vui lòng thử lại.'
        );
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchMyApplications();
  }, []);

  const canCandidateRemove = (app) => {
    const st = String(app?.status || 'PENDING').toUpperCase();
    return st === 'PENDING' || st === 'ACCEPTED' || st === 'REJECTED';
  };

  const handleWithdraw = async (app) => {
    const st = String(app.status || 'PENDING').toUpperCase();
    const isPending = st === 'PENDING';
    const promptMsg = isPending
      ? `Chuyển đơn ứng tuyển vị trí "${app.jobTitle}" vào Thùng rác?\n• Nơi lưu: Tài khoản ứng viên → Thùng rác (lưu 30 ngày).\n• Bạn có thể khôi phục hoặc nộp lại sau.`
      : `Chuyển hồ sơ "${app.jobTitle}" vào Thùng rác của bạn?\n• Nơi lưu: Tài khoản ứng viên → Thùng rác (lưu 30 ngày).\n• Kết quả lịch sử phía Nhà tuyển dụng vẫn được giữ nguyên.`;
    if (!window.confirm(promptMsg)) return;
    try {
      await applicationApi.deleteApplication(app.id);
      setApplications((prev) => prev.filter((a) => a.id !== app.id));
      setSelectedIds((prev) => prev.filter((id) => id !== app.id));
      showToast(
        'success',
        isPending
          ? 'Đã chuyển đơn ứng tuyển vào Thùng rác (lưu 30 ngày, có thể khôi phục).'
          : 'Đã chuyển hồ sơ vào Thùng rác của bạn (lưu 30 ngày, có thể khôi phục).',
        'Đã chuyển vào Thùng rác',
        6000,
        { label: 'Mở Thùng rác →', to: '/candidate/trash' }
      );
    } catch (err) {
      showToast('error', err?.response?.data?.message || err?.message || 'Không thể xóa hồ sơ lúc này.');
    }
  };

  const handleToggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const confirmed = window.confirm(
      `Chuyển ${selectedIds.length} hồ sơ đã chọn vào Thùng rác?\n• Nơi lưu: Tài khoản ứng viên → Thùng rác (lưu 30 ngày).\n• Bạn có thể khôi phục lại nếu thao tác nhầm.`
    );
    if (!confirmed) return;
    setBulkDeleting(true);
    try {
      const res = await applicationApi.bulkDeleteApplications(selectedIds);
      const skipped = new Set((res?.skippedIds || []).map(String));
      setApplications((prev) => prev.filter((a) => !selectedIds.includes(a.id) || skipped.has(String(a.id))));
      setSelectedIds([]);
      const totalRemoved = (res?.deletedCount || 0) + (res?.hiddenCount || 0);
      showToast(
        'success',
        `Đã chuyển ${totalRemoved} hồ sơ vào Thùng rác (lưu 30 ngày)` +
          (res?.skippedCount ? ` · Bỏ qua ${res.skippedCount} hồ sơ đang xét duyệt.` : '.'),
        'Đã chuyển vào Thùng rác',
        6000,
        { label: 'Mở Thùng rác →', to: '/candidate/trash' }
      );
    } catch (err) {
      showToast('error', err?.response?.data?.message || err?.message || 'Không thể xóa hàng loạt lúc này.');
    } finally {
      setBulkDeleting(false);
    }
  };

  const openEditModal = (app) => {
    const c = app.candidate || {};
    setEditModal({
      show: true,
      app,
      fullName: c.fullName || '',
      email: c.email || '',
      phone: c.phone || '',
      coverLetter: app.coverLetter || '',
      cvFile: null,
      saving: false,
      error: '',
    });
  };

  const closeEditModal = () => {
    setEditModal((prev) => ({ ...prev, show: false, app: null, cvFile: null, saving: false, error: '' }));
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    const { app, fullName, email, phone, coverLetter, cvFile } = editModal;
    if (!app) return;
    if (!fullName.trim()) {
      setEditModal((p) => ({ ...p, error: 'Họ và tên không được để trống.' }));
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEditModal((p) => ({ ...p, error: 'Email liên hệ không hợp lệ.' }));
      return;
    }
    const cleanPhone = String(phone || '').replace(/[\s.-]+/g, '').trim();
    if (!/^0[0-9]{9}$/.test(cleanPhone)) {
      setEditModal((p) => ({
        ...p,
        error: 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0 (VD: 0978399177).',
      }));
      return;
    }
    setEditModal((p) => ({ ...p, saving: true, error: '' }));
    try {
      const fd = new FormData();
      fd.append('fullName', fullName.trim());
      fd.append('email', email.trim());
      fd.append('phone', cleanPhone);
      fd.append('coverLetter', coverLetter || '');
      if (cvFile) fd.append('cvFile', cvFile);

      const res = await applicationApi.updateMyApplication(app.id, fd);
      if (res?.application) {
        setApplications((prev) => prev.map((a) => (a.id === app.id ? res.application : a)));
      } else {
        fetchMyApplications();
      }
      showToast('success', 'Đã cập nhật thông tin đơn ứng tuyển thành công!');
      closeEditModal();
    } catch (err) {
      setEditModal((p) => ({
        ...p,
        saving: false,
        error: err?.response?.data?.message || err?.message || 'Không thể cập nhật đơn ứng tuyển.',
      }));
    }
  };

  const statusCounts = useMemo(() => {
    const upper = (a) => String(a.status || 'PENDING').toUpperCase();
    return {
      ALL: applications.length,
      PENDING: applications.filter((a) => upper(a) === 'PENDING').length,
      VIEWED: applications.filter((a) => upper(a) === 'VIEWED').length,
      INTERVIEW: applications.filter((a) => upper(a) === 'INTERVIEW').length,
      ACCEPTED: applications.filter((a) => upper(a) === 'ACCEPTED').length,
      REJECTED: applications.filter((a) => upper(a) === 'REJECTED').length,
    };
  }, [applications]);

  const filteredApps = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    return applications.filter((app) => {
      const st = String(app.status || 'PENDING').toUpperCase();
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (!kw) return true;
      return (
        (app.jobTitle || '').toLowerCase().includes(kw) ||
        (app.companyName || '').toLowerCase().includes(kw)
      );
    });
  }, [applications, statusFilter, searchKeyword]);

  const removableFilteredIds = useMemo(
    () => filteredApps.filter(canCandidateRemove).map((a) => a.id),
    [filteredApps]
  );
  const allRemovableSelected =
    removableFilteredIds.length > 0 && removableFilteredIds.every((id) => selectedIds.includes(id));

  const handleToggleSelectAll = () => {
    if (allRemovableSelected) {
      setSelectedIds((prev) => prev.filter((id) => !removableFilteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...removableFilteredIds])));
    }
  };

  return (
    <div>
      {/* 1. Indeed-style Page Head */}
      <div className="ind-page-head">
        <div>
          <h1 className="ind-page-title">Việc làm đã ứng tuyển</h1>
          <p className="ind-panel-sub">
            Theo dõi tiến độ xét duyệt hồ sơ của bạn từ các nhà tuyển dụng
          </p>
        </div>
        <Link to="/jobs" className="ind-btn ind-btn-primary">
          <LuSearch size={14} />
          <span>Tìm việc làm mới</span>
        </Link>
      </div>

      {/* 2. Pipeline Status Tabs with Inline Counts */}
      <div className="ind-status-tabs">
        {[
          { key: 'ALL', label: 'Tất cả hồ sơ', count: statusCounts.ALL },
          { key: 'PENDING', label: 'Chờ duyệt', count: statusCounts.PENDING },
          { key: 'VIEWED', label: 'Đã xem', count: statusCounts.VIEWED },
          { key: 'INTERVIEW', label: 'Phỏng vấn', count: statusCounts.INTERVIEW },
          { key: 'ACCEPTED', label: 'Phù hợp', count: statusCounts.ACCEPTED },
          { key: 'REJECTED', label: 'Chưa phù hợp', count: statusCounts.REJECTED },
        ].map((tab, idx) => (
          <React.Fragment key={tab.key}>
            {idx === 1 && <span className="ind-status-sep" aria-hidden="true" />}
            <button
              type="button"
              className={`ind-status-tab ${statusFilter === tab.key ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.key)}
            >
              <span>{tab.label}</span>
              <span>· {tab.count}</span>
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* 3. Filter Pill Bar */}
      <div className="ind-filter-bar">
        <div className="ind-filter-group">
          <div className="ind-search-pill">
            <LuSearch size={14} style={{ color: '#767676', flexShrink: 0 }} />
            <input
              type="text"
              placeholder="Tìm theo vị trí hoặc tên công ty..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
            />
          </div>
          {selectedIds.length > 0 && (
            <div className="d-inline-flex align-items-center gap-2 px-3 py-1.5 rounded border" style={{ background: '#FFF7ED', borderColor: '#FDBA74' }}>
              <span className="small fw-semibold" style={{ color: '#9A3412' }}>
                Đã chọn {selectedIds.length} hồ sơ
              </span>
              <button
                type="button"
                className="ind-btn ind-btn-danger-outline ind-btn-sm"
                onClick={handleBulkDelete}
                disabled={bulkDeleting}
              >
                <LuTrash2 size={12} />
                <span>{bulkDeleting ? 'Đang xóa...' : `Xóa đã chọn (${selectedIds.length})`}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm btn-link text-secondary p-0 text-decoration-none"
                style={{ fontSize: '12px' }}
                onClick={() => setSelectedIds([])}
              >
                Bỏ chọn
              </button>
            </div>
          )}
        </div>
        <span style={{ fontSize: '12.5px', color: '#767676' }}>
          Hiển thị {filteredApps.length} / {applications.length} hồ sơ
        </span>
      </div>

      {/* 4. Flat Full-Bleed Table / Empty State */}
      {loading ? (
        <div className="ind-empty-state">
          <Spinner size="lg" />
          <p className="ind-empty-desc mt-3 mb-0">Đang tải danh sách hồ sơ đã ứng tuyển...</p>
        </div>
      ) : loadError ? (
        <div className="ind-row-warning-strip">
          <span>{loadError}</span>
          <button
            type="button"
            className="ind-btn ind-btn-outline ind-btn-sm"
            onClick={fetchMyApplications}
          >
            Thử lại
          </button>
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="ind-empty-state">
          <LuBriefcase size={34} style={{ color: '#a8a29e' }} />
          <h3 className="ind-empty-title">
            {applications.length === 0
              ? 'Bạn chưa ứng tuyển công việc nào'
              : 'Không có hồ sơ nào khớp bộ lọc'}
          </h3>
          <p className="ind-empty-desc">
            {applications.length === 0
              ? 'Hãy khám phá hàng ngàn cơ hội việc làm phù hợp và nộp hồ sơ ngay hôm nay.'
              : 'Thử thay đổi trạng thái hoặc từ khóa tìm kiếm để xem các hồ sơ khác.'}
          </p>
          {applications.length === 0 && (
            <Link to="/jobs" className="ind-btn ind-btn-primary">
              Khám phá việc làm ngay
            </Link>
          )}
        </div>
      ) : (
        <div className="ind-fullbleed-table-wrap">
          <table className="ind-table">
            <thead>
              <tr>
                <th scope="col" style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={allRemovableSelected}
                    disabled={removableFilteredIds.length === 0}
                    onChange={handleToggleSelectAll}
                    title="Chọn tất cả hồ sơ có thể hủy / xóa"
                    aria-label="Chọn tất cả hồ sơ có thể hủy hoặc xóa"
                  />
                </th>
                <th scope="col">Vị trí công việc</th>
                <th scope="col">Công ty</th>
                <th scope="col">Thời gian nộp</th>
                <th scope="col">Hồ sơ đính kèm</th>
                <th scope="col">Trạng thái</th>
                <th scope="col" className="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredApps.map((app) => {
                const st = String(app.status || 'PENDING').toUpperCase();
                const meta = APP_STATUS_META[st] || APP_STATUS_META.PENDING;
                const showInterview = st === 'INTERVIEW' && app.interviewAt;
                const removable = canCandidateRemove(app);
                const isSelected = selectedIds.includes(app.id);
                return (
                  <React.Fragment key={app.id}>
                  <tr style={isSelected ? { background: '#FFF7ED' } : undefined}>
                    <td>
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={isSelected}
                        disabled={!removable}
                        onChange={() => handleToggleSelect(app.id)}
                        title={
                          removable
                            ? st === 'PENDING'
                              ? 'Chọn để hủy đơn ứng tuyển'
                              : 'Chọn để xóa khỏi lịch sử của bạn'
                            : 'Hồ sơ đang được NTD xử lý/phỏng vấn, không thể tự xóa'
                        }
                        aria-label={`Chọn hồ sơ ${app.jobTitle}`}
                      />
                    </td>
                    <td>
                      <Link to={`/jobs/${app.jobId}`} className="ind-table-link">
                        {app.jobTitle}
                      </Link>
                    </td>
                    <td style={{ color: '#595959' }}>
                      {app.companyName || 'Doanh nghiệp đối tác JobNest'}
                    </td>
                    <td style={{ color: '#595959', fontSize: '13px', whiteSpace: 'nowrap' }}>
                      <span className="d-inline-flex align-items-center gap-1">
                        <LuCalendar size={13} />
                        {app.appliedAt ? formatDateTimeVN(app.appliedAt, 'Gần đây') : 'Gần đây'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleOpenCv(app.cvUrl)}
                        className="ind-cand-pill"
                        style={{ cursor: 'pointer' }}
                      >
                        <LuFileText size={13} style={{ color: '#ea580c' }} />
                        <span>Xem CV</span>
                      </button>
                    </td>
                    <td>
                      <span className="ind-status-pill">
                        <span className={`ind-dot ${meta.dot}`} />
                        <span>{meta.label}</span>
                      </span>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex align-items-center gap-2">
                        <Link
                          to={`/jobs/${app.jobId}`}
                          className="ind-btn ind-btn-outline ind-btn-sm"
                        >
                          <span>Xem JD</span>
                          <LuExternalLink size={12} />
                        </Link>
                        {(!app.status || st === 'PENDING') && (
                          <button
                            type="button"
                            onClick={() => openEditModal(app)}
                            className="ind-btn ind-btn-outline ind-btn-sm"
                            title="Chỉnh sửa thông tin liên hệ, lời nhắn hoặc thay CV mới"
                          >
                            <LuPencil size={12} />
                            <span>Sửa đơn</span>
                          </button>
                        )}
                        {removable && (
                          <button
                            type="button"
                            onClick={() => handleWithdraw(app)}
                            className="ind-btn ind-btn-danger-outline ind-btn-sm"
                            title={
                              st === 'PENDING'
                                ? 'Hủy đơn ứng tuyển đang chờ duyệt'
                                : 'Ẩn hồ sơ đã có kết quả khỏi danh sách của bạn'
                            }
                          >
                            <LuTrash2 size={12} />
                            <span>{st === 'PENDING' ? 'Hủy đơn' : 'Xóa'}</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {showInterview && (
                    <tr>
                      <td colSpan={7} style={{ background: '#fff7ed', borderTop: 'none' }}>
                        <div className="d-flex flex-wrap align-items-center gap-3" style={{ fontSize: '13px' }}>
                          <strong style={{ color: '#c2410c' }}>Lịch phỏng vấn:</strong>
                          <span className="d-inline-flex align-items-center gap-1">
                            <LuCalendar size={13} />
                            <strong>{formatInterviewTime(app.interviewAt)}</strong>
                          </span>
                          {app.interviewType === 'OFFLINE' ? (
                            <span>Trực tiếp tại: <strong>{app.interviewLocation}</strong></span>
                          ) : (
                            <a
                              href={app.interviewLocation}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ind-btn ind-btn-primary ind-btn-sm"
                            >
                              <span>Vào phòng họp online</span>
                              <LuExternalLink size={12} />
                            </a>
                          )}
                        </div>
                        {app.interviewMessage && (
                          <div className="mt-1" style={{ fontSize: '12.5px', color: '#595959', fontStyle: 'italic' }}>
                            “{app.interviewMessage}”
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Chỉnh sửa đơn ứng tuyển (chỉ áp dụng khi trạng thái PENDING) */}
      <Modal show={editModal.show} onHide={closeEditModal} centered backdrop="static">
        <Modal.Header closeButton>
          <div>
            <Modal.Title className="fs-6 fw-bold mb-0">Chỉnh sửa đơn ứng tuyển</Modal.Title>
            <small className="text-muted">{editModal.app?.jobTitle} · Chỉ áp dụng khi hồ sơ đang Chờ duyệt</small>
          </div>
        </Modal.Header>
        <Modal.Body>
          <form onSubmit={handleSaveEdit}>
            {editModal.error && (
              <div className="alert alert-danger py-2 px-3 small mb-3">{editModal.error}</div>
            )}
            <div className="row g-3 mb-3">
              <div className="col-12 col-sm-6">
                <label className="form-label small fw-semibold">Họ và tên *</label>
                <input
                  type="text"
                  className="form-control"
                  value={editModal.fullName}
                  onChange={(e) => setEditModal((p) => ({ ...p, fullName: e.target.value }))}
                  required
                />
              </div>
              <div className="col-12 col-sm-6">
                <label className="form-label small fw-semibold">Số điện thoại (10 số) *</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  className="form-control"
                  placeholder="0978399177"
                  value={editModal.phone}
                  onChange={(e) => setEditModal((p) => ({ ...p, phone: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Email liên hệ *</label>
              <input
                type="email"
                className="form-control"
                value={editModal.email}
                onChange={(e) => setEditModal((p) => ({ ...p, email: e.target.value }))}
                required
              />
            </div>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Thay file CV mới (Tùy chọn, PDF/DOC/DOCX)</label>
              <div className="d-flex align-items-center gap-2">
                <label className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1 mb-0">
                  <LuUpload size={13} />
                  <span>{editModal.cvFile ? 'Chọn file khác' : 'Tải lên CV mới'}</span>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    className="d-none"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      if (f && f.size > 5 * 1024 * 1024) {
                        setEditModal((p) => ({ ...p, error: 'File CV không được vượt quá 5MB.' }));
                        return;
                      }
                      setEditModal((p) => ({ ...p, cvFile: f, error: '' }));
                    }}
                  />
                </label>
                <span className="small text-muted text-truncate">
                  {editModal.cvFile ? editModal.cvFile.name : 'Giữ nguyên CV hiện tại'}
                </span>
              </div>
            </div>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Thư giới thiệu / Lời nhắn</label>
              <textarea
                className="form-control"
                rows={3}
                value={editModal.coverLetter}
                onChange={(e) => setEditModal((p) => ({ ...p, coverLetter: e.target.value }))}
              />
            </div>
            <div className="d-flex justify-content-end gap-2 pt-2 border-top">
              <button type="button" className="btn btn-outline-secondary" onClick={closeEditModal} disabled={editModal.saving}>
                Hủy
              </button>
              <button type="submit" className="btn btn-brand px-4" disabled={editModal.saving}>
                {editModal.saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </Modal.Body>
      </Modal>
    </div>
  );
}
