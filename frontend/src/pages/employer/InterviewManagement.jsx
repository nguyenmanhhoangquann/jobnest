import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  LuPlus,
  LuCalendar,
  LuList,
  LuSearch,
  LuMapPin,
  LuVideo,
  LuClock,
  LuEye,
  LuPencil,
  LuCircleX,
  LuCircleCheck,
  LuTriangleAlert,
  LuExternalLink,
  LuFileText,
  LuBellRing,
  LuChevronLeft,
  LuChevronRight,
  LuUserCheck,
  LuHistory,
  LuAward,
} from 'react-icons/lu';
import interviewApi from '../../api/interviewApi.js';
import { showToast } from '../../components/common/ToastHost.jsx';
import { Spinner } from '../../components/common/Loading.jsx';
import { formatDateTimeVN } from '../../utils/textUtils.js';

const STATUS_META = {
  PENDING: { label: 'Chờ xác nhận', dot: 'is-amber', bg: '#eff6ff', color: '#1d4ed8' },
  CONFIRMED: { label: 'Đã xác nhận', dot: 'is-green', bg: '#ecfdf5', color: '#047857' },
  DECLINED: { label: 'Từ chối', dot: 'is-red', bg: '#fef2f2', color: '#b91c1c' },
  IN_PROGRESS: { label: 'Đang diễn ra', dot: 'is-orange', bg: '#fff7ed', color: '#c2410c' },
  COMPLETED: { label: 'Hoàn thành', dot: 'is-green', bg: '#f0fdf4', color: '#15803d' },
  CANCELLED: { label: 'Đã hủy', dot: 'is-gray', bg: '#f1f5f9', color: '#475569' },
  RESCHEDULED: { label: 'Đã đổi lịch', dot: 'is-amber', bg: '#fefce8', color: '#a16207' },
  NO_SHOW: { label: 'Vắng mặt', dot: 'is-gray', bg: '#faf5ff', color: '#7e22ce' },
};

const REC_META = {
  PASS: { label: 'PASS', bg: '#ecfdf5', color: '#047857' },
  FAIL: { label: 'FAIL', bg: '#fef2f2', color: '#b91c1c' },
  CONSIDER: { label: 'CONSIDER', bg: '#fffbeb', color: '#b45309' },
};

const DECISION_LABELS = {
  ACCEPTED: 'Chấp nhận ứng viên (Trúng tuyển)',
  REJECTED: 'Từ chối ứng viên',
  NEXT_ROUND: 'Mời phỏng vấn vòng tiếp theo',
  REQUEST_MORE_FEEDBACK: 'Yêu cầu thêm đánh giá',
  CONSIDER: 'Đưa vào diện cân nhắc',
};

function StatusDotPill({ status }) {
  const m = STATUS_META[status] || { label: status, dot: 'is-gray' };
  return (
    <span className="ind-status-pill">
      <span className={`ind-dot ${m.dot}`} />
      <span>{m.label}</span>
    </span>
  );
}

const EMPTY_FORM = {
  applicationId: '',
  roundNumber: 1,
  interviewDate: '',
  startTime: '09:00',
  endTime: '10:00',
  interviewType: 'ONSITE',
  interviewerIds: [],
  address: '',
  branch: '',
  floor: '',
  room: '',
  contactPerson: '',
  contactPhone: '',
  googleMapsUrl: '',
  meetingPlatform: 'GOOGLE_MEET',
  meetingLink: '',
  notes: '',
  allowConflictOverride: false,
};

export default function InterviewManagement() {
  const [data, setData] = useState(null);
  const [formOptions, setFormOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('TABLE'); // TABLE | CALENDAR

  const [filters, setFilters] = useState({
    keyword: '',
    status: 'ALL',
    jobId: '',
    interviewerId: '',
    fromDate: '',
    toDate: '',
    page: 0,
    size: 10,
  });

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingInterviewId, setEditingInterviewId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [conflictWarnings, setConflictWarnings] = useState([]);
  const [savingForm, setSavingForm] = useState(false);

  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [decisionForm, setDecisionForm] = useState({ decision: 'ACCEPTED', reason: '' });
  const [savingDecision, setSavingDecision] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page: filters.page, size: filters.size };
      if (filters.keyword.trim()) params.keyword = filters.keyword.trim();
      if (filters.status && filters.status !== 'ALL') params.status = filters.status;
      if (filters.jobId) params.jobId = filters.jobId;
      if (filters.interviewerId) params.interviewerId = filters.interviewerId;
      if (filters.fromDate) params.fromDate = filters.fromDate;
      if (filters.toDate) params.toDate = filters.toDate;

      const [listRes, optRes] = await Promise.all([
        interviewApi.getEmployerInterviews(params),
        interviewApi.getFormOptions(),
      ]);
      setData(listRes);
      setFormOptions(optRes);
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể tải danh sách phỏng vấn.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (!showFormModal) return;
    if (!form.interviewDate || !form.startTime || !form.endTime || form.endTime <= form.startTime) {
      setConflictWarnings([]);
      return;
    }
    if (!form.applicationId && form.interviewerIds.length === 0) {
      setConflictWarnings([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await interviewApi.checkConflicts({
          applicationId: form.applicationId ? Number(form.applicationId) : null,
          interviewDate: form.interviewDate,
          startTime: form.startTime,
          endTime: form.endTime,
          interviewerIds: form.interviewerIds.map(Number),
          excludeInterviewId: editingInterviewId || null,
        });
        setConflictWarnings(res?.warnings || []);
      } catch {
        // Ignore transient validation errors while editing
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [
    showFormModal,
    form.applicationId,
    form.interviewDate,
    form.startTime,
    form.endTime,
    form.interviewerIds,
    editingInterviewId,
  ]);

  const openCreateModal = () => {
    setEditingInterviewId(null);
    const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
    setForm({
      ...EMPTY_FORM,
      interviewDate: todayStr,
      address: formOptions?.companyLocation || '',
    });
    setConflictWarnings([]);
    setShowFormModal(true);
  };

  const openEditModal = (iv) => {
    setEditingInterviewId(iv.id);
    setForm({
      applicationId: String(iv.applicationId || ''),
      roundNumber: iv.roundNumber || 1,
      interviewDate: iv.interviewDate || '',
      startTime: String(iv.startTime || '09:00').slice(0, 5),
      endTime: String(iv.endTime || '10:00').slice(0, 5),
      interviewType: iv.interviewType || 'ONSITE',
      interviewerIds: (iv.assignments || []).map((a) => Number(a.interviewerId)),
      address: iv.address || '',
      branch: iv.branch || '',
      floor: iv.floor || '',
      room: iv.room || '',
      contactPerson: iv.contactPerson || '',
      contactPhone: iv.contactPhone || '',
      googleMapsUrl: iv.googleMapsUrl || '',
      meetingPlatform: iv.meetingPlatform || 'GOOGLE_MEET',
      meetingLink: iv.meetingLink || '',
      notes: iv.notes || '',
      allowConflictOverride: false,
    });
    setConflictWarnings([]);
    setShowFormModal(true);
  };

  const openDetailModal = async (interviewId) => {
    setDetailLoading(true);
    setSelectedDetail({ id: interviewId });
    setDecisionForm({ decision: 'ACCEPTED', reason: '' });
    setStatusNote('');
    try {
      const detail = await interviewApi.getEmployerInterviewDetail(interviewId);
      setSelectedDetail(detail);
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể tải chi tiết lịch phỏng vấn.');
      setSelectedDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const toggleInterviewer = (uid) => {
    const id = Number(uid);
    setForm((prev) => ({
      ...prev,
      interviewerIds: prev.interviewerIds.includes(id)
        ? prev.interviewerIds.filter((x) => x !== id)
        : [...prev.interviewerIds, id],
    }));
  };

  const handleSaveInterview = async (e) => {
    e.preventDefault();
    if (!editingInterviewId && !form.applicationId) {
      showToast('error', 'Vui lòng chọn ứng viên.');
      return;
    }
    if (!form.interviewDate || !form.startTime || !form.endTime) {
      showToast('error', 'Vui lòng nhập đầy đủ ngày, giờ bắt đầu và giờ kết thúc.');
      return;
    }
    if (form.endTime <= form.startTime) {
      showToast('error', 'Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    if (form.interviewerIds.length === 0) {
      showToast('error', 'Vui lòng chọn ít nhất 1 Người phỏng vấn.');
      return;
    }
    if (form.interviewType === 'ONSITE' && !form.address.trim()) {
      showToast('error', 'Phỏng vấn trực tiếp bắt buộc phải nhập địa chỉ.');
      return;
    }
    if (form.interviewType === 'ONLINE' && !form.meetingLink.trim()) {
      showToast('error', 'Phỏng vấn trực tuyến bắt buộc phải nhập link Google Meet / Zoom.');
      return;
    }
    if (form.contactPhone.trim() && !/^0[0-9]{9}$/.test(form.contactPhone.replace(/[\s.-]+/g, ''))) {
      showToast('error', 'SĐT người liên hệ phải gồm đúng 10 chữ số bắt đầu bằng số 0.');
      return;
    }

    setSavingForm(true);
    try {
      const payload = {
        ...form,
        applicationId: form.applicationId ? Number(form.applicationId) : undefined,
        interviewerIds: form.interviewerIds.map(Number),
      };
      if (editingInterviewId) {
        const res = await interviewApi.updateInterview(editingInterviewId, payload);
        showToast('success', res?.message || 'Đã cập nhật lịch phỏng vấn!');
        if (selectedDetail?.id === editingInterviewId && res?.interview) {
          setSelectedDetail(res.interview);
        }
      } else {
        const res = await interviewApi.createInterview(payload);
        showToast('success', res?.message || 'Đã tạo lịch phỏng vấn thành công!');
      }
      setShowFormModal(false);
      fetchAll();
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Lưu lịch phỏng vấn thất bại.');
    } finally {
      setSavingForm(false);
    }
  };

  const handleChangeStatus = async (interviewId, nextStatus) => {
    const labelMap = {
      COMPLETED: 'Đã hoàn thành',
      CANCELLED: 'Hủy lịch phỏng vấn',
      NO_SHOW: 'Không tham gia (NO_SHOW)',
    };
    if (!window.confirm(`Xác nhận chuyển trạng thái sang "${labelMap[nextStatus] || nextStatus}"?`)) return;
    try {
      const res = await interviewApi.updateInterviewStatus(interviewId, nextStatus, statusNote.trim());
      showToast('success', res?.message || 'Đã cập nhật trạng thái.');
      if (res?.interview) setSelectedDetail(res.interview);
      setStatusNote('');
      fetchAll();
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể cập nhật trạng thái.');
    }
  };

  const handleRequestFeedback = async (interviewId) => {
    try {
      const res = await interviewApi.requestMoreFeedback(interviewId, statusNote.trim());
      showToast('success', res?.message || 'Đã gửi nhắc nhở đánh giá.');
      setStatusNote('');
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể gửi nhắc nhở.');
    }
  };

  const handleSubmitDecision = async (e) => {
    e.preventDefault();
    if (!decisionForm.reason.trim()) {
      showToast('error', 'Vui lòng nhập lý do cho quyết định tuyển dụng.');
      return;
    }
    setSavingDecision(true);
    try {
      const res = await interviewApi.makeHiringDecision(
        selectedDetail.id,
        decisionForm.decision,
        decisionForm.reason.trim()
      );
      showToast('success', res?.message || 'Đã lưu quyết định tuyển dụng!');
      if (res?.interview) setSelectedDetail(res.interview);
      setDecisionForm({ decision: 'ACCEPTED', reason: '' });
      fetchAll();
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể lưu quyết định.');
    } finally {
      setSavingDecision(false);
    }
  };

  const handleOpenCv = async (applicationId) => {
    try {
      const blobUrl = await interviewApi.fetchCandidateCvBlob(applicationId);
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast('error', err?.message || 'Không thể mở tệp CV.');
    }
  };

  const calendarDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < startWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr });
    }
    return cells;
  }, [calendarMonth]);

  const calendarMap = useMemo(() => {
    const map = {};
    (data?.calendarItems || []).forEach((item) => {
      const key = item.interviewDate;
      if (!map[key]) map[key] = [];
      map[key].push(item);
    });
    return map;
  }, [data]);

  const overview = data?.overview || {};
  const items = data?.items || [];
  const totalPages = data?.totalPages || 0;

  return (
    <div className="employer-interviews-page">
      {/* 1. Clean Indeed-style Page Head (No bulky square KPI cards) */}
      <div className="ind-page-head">
        <div>
          <h1 className="ind-page-title">Quản lý lịch phỏng vấn</h1>
          {(overview.totalSubmittedFeedbacks ?? 0) > 0 && (
            <div className="small text-muted mt-1">
              Đề xuất từ {overview.totalSubmittedFeedbacks} đánh giá chính thức:{' '}
              <strong className="text-success">PASS {overview.passRate}%</strong> ·{' '}
              <strong className="text-warning">CONSIDER {overview.considerRate}%</strong> ·{' '}
              <strong className="text-danger">FAIL {overview.failRate}%</strong>
            </div>
          )}
        </div>
        <div className="d-flex align-items-center gap-2">
          <Link to="/employer/employees" className="ind-btn ind-btn-outline">
            <LuUserCheck size={14} />
            <span>Nhân viên phỏng vấn</span>
          </Link>
          <button
            type="button"
            className="ind-btn ind-btn-primary"
            onClick={openCreateModal}
          >
            <LuPlus size={14} />
            <span>Tạo lịch phỏng vấn</span>
          </button>
        </div>
      </div>

      {/* 2. Underline Status Tabs with Inline Counts (Replaces Top Square Boxes) */}
      <div className="ind-status-tabs">
        {[
          { key: 'ALL', label: 'Tất cả lịch', count: overview.total ?? 0 },
          { key: 'PENDING', label: 'Chờ xác nhận' },
          { key: 'CONFIRMED', label: 'Đã xác nhận' },
          { key: 'COMPLETED', label: 'Hoàn thành', count: overview.completed ?? 0 },
          { key: 'DECLINED', label: 'Từ chối', count: overview.declined ?? 0 },
          { key: 'CANCELLED', label: 'Đã hủy', count: overview.cancelled ?? 0 },
        ].map((tab, idx) => (
          <React.Fragment key={tab.key}>
            {idx === 1 && <span className="ind-status-sep" aria-hidden="true" />}
            <button
              type="button"
              className={`ind-status-tab ${filters.status === tab.key ? 'active' : ''}`}
              onClick={() => setFilters((f) => ({ ...f, status: tab.key, page: 0 }))}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && <span>· {tab.count}</span>}
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* 3. Borderless Pill Filter Bar */}
      <div className="ind-filter-bar">
        <div className="ind-filter-group">
          <div className="ind-search-pill" style={{ minWidth: 250 }}>
            <LuSearch size={14} className="text-muted flex-shrink-0" />
            <input
              type="text"
              placeholder="Tìm ứng viên, email, vị trí..."
              value={filters.keyword}
              onChange={(e) => setFilters((f) => ({ ...f, keyword: e.target.value, page: 0 }))}
            />
          </div>

          <select
            className="ind-pill-select"
            value={filters.interviewerId}
            onChange={(e) => setFilters((f) => ({ ...f, interviewerId: e.target.value, page: 0 }))}
          >
            <option value="">Tất cả người phỏng vấn</option>
            {(data?.interviewerOptions || []).map((iv) => (
              <option key={iv.userId} value={iv.userId}>
                {iv.fullName}
              </option>
            ))}
          </select>

          <select
            className="ind-pill-select"
            value={filters.jobId}
            onChange={(e) => setFilters((f) => ({ ...f, jobId: e.target.value, page: 0 }))}
          >
            <option value="">Tất cả vị trí</option>
            {(data?.jobOptions || []).map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>

          <input
            type="date"
            className="ind-pill-select"
            style={{ paddingRight: 10 }}
            title="Từ ngày"
            value={filters.fromDate}
            onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value, page: 0 }))}
          />
          <input
            type="date"
            className="ind-pill-select"
            style={{ paddingRight: 10 }}
            title="Đến ngày"
            value={filters.toDate}
            onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value, page: 0 }))}
          />

          {(filters.keyword || filters.status !== 'ALL' || filters.jobId || filters.interviewerId || filters.fromDate || filters.toDate) && (
            <button
              type="button"
              className="ind-action-link"
              style={{ fontSize: 13 }}
              onClick={() =>
                setFilters({ keyword: '', status: 'ALL', jobId: '', interviewerId: '', fromDate: '', toDate: '', page: 0, size: 10 })
              }
            >
              Xóa lọc
            </button>
          )}
        </div>

        <div className="d-flex align-items-center gap-1">
          <button
            type="button"
            className={`ind-btn ${viewMode === 'TABLE' ? 'ind-btn-dark' : 'ind-btn-outline'}`}
            style={{ height: 34, padding: '0 12px' }}
            onClick={() => setViewMode('TABLE')}
          >
            <LuList size={14} /> Bảng
          </button>
          <button
            type="button"
            className={`ind-btn ${viewMode === 'CALENDAR' ? 'ind-btn-dark' : 'ind-btn-outline'}`}
            style={{ height: 34, padding: '0 12px' }}
            onClick={() => setViewMode('CALENDAR')}
          >
            <LuCalendar size={14} /> Lịch
          </button>
        </div>
      </div>

      {/* 4. Table OR Calendar View */}
      {loading ? (
        <div className="ind-empty-state">
          <Spinner size="lg" className="mb-3" />
          <p className="ind-empty-desc mb-0">Đang tải danh sách lịch phỏng vấn...</p>
        </div>
      ) : viewMode === 'TABLE' ? (
        items.length === 0 ? (
          <div className="ind-empty-state">
            <LuCalendar size={38} className="text-muted opacity-50 mb-2" />
            <div className="ind-empty-title">Chưa có lịch phỏng vấn nào</div>
            <p className="ind-empty-desc">
              Tạo lịch phỏng vấn mới để chọn ứng viên, hình thức trực tiếp/trực tuyến và phân công Người phỏng vấn.
            </p>
            <button type="button" className="ind-btn ind-btn-primary" onClick={openCreateModal}>
              <LuPlus size={14} /> Tạo lịch phỏng vấn
            </button>
          </div>
        ) : (
          <div className="ind-fullbleed-table-wrap">
            <table className="ind-table">
              <thead>
                <tr>
                  <th>Ứng viên &amp; Vị trí</th>
                  <th>Thời gian</th>
                  <th>Hình thức &amp; Địa điểm</th>
                  <th>Người phỏng vấn</th>
                  <th>Trạng thái</th>
                  <th>Đánh giá / Kết quả</th>
                  <th className="text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {items.map((iv) => (
                  <tr key={iv.id}>
                    <td>
                      <button
                        type="button"
                        className="ind-table-link border-0 bg-transparent p-0 text-start"
                        onClick={() => openDetailModal(iv.id)}
                      >
                        {iv.candidateName}
                      </button>
                      <div className="text-muted mt-1" style={{ fontSize: 12.5 }}>
                        #{iv.id} · {iv.jobTitle} · Vòng {iv.roundNumber || 1}
                      </div>
                    </td>
                    <td className="small text-nowrap">
                      <div className="fw-semibold text-dark">{iv.interviewDate}</div>
                      <div className="text-muted">
                        {String(iv.startTime || '').slice(0, 5)} – {String(iv.endTime || '').slice(0, 5)}
                      </div>
                    </td>
                    <td className="small" style={{ maxWidth: 240 }}>
                      {iv.interviewType === 'ONLINE' ? (
                        <div>
                          <LuVideo size={13} className="me-1 text-primary" />
                          <strong>Online</strong> · {iv.meetingPlatform || 'Link họp'}
                        </div>
                      ) : (
                        <div>
                          <LuMapPin size={13} className="me-1 text-muted" />
                          <strong>Onsite</strong>
                          <div className="text-muted text-truncate" title={iv.address}>
                            {iv.address}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="small">
                      {(iv.assignments || []).map((a) => (
                        <div key={a.id} className="mb-1">
                          <span className="fw-medium text-dark">{a.interviewerName}</span>{' '}
                          <span className="text-muted">({a.assignmentStatus})</span>
                        </div>
                      ))}
                    </td>
                    <td className="text-nowrap">
                      <StatusDotPill status={iv.status} />
                    </td>
                    <td className="small text-nowrap">
                      <div>
                        <strong className="text-dark">{iv.submittedFeedbackCount || 0}</strong> /{' '}
                        {(iv.assignments || []).length} phiếu gửi
                      </div>
                      {iv.latestDecision && (
                        <div className="text-muted" style={{ fontSize: 11.5 }}>
                          Chốt: <strong className="text-dark">{iv.latestDecision.decision}</strong>
                        </div>
                      )}
                    </td>
                    <td className="text-end text-nowrap">
                      <div className="d-inline-flex gap-1">
                        <button
                          type="button"
                          className="ind-btn ind-btn-outline"
                          style={{ height: 32, padding: '0 10px', fontSize: 12.5 }}
                          onClick={() => openDetailModal(iv.id)}
                        >
                          <LuEye size={13} /> Chi tiết
                        </button>
                        {iv.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            className="ind-btn ind-btn-outline"
                            style={{ height: 32, padding: '0 10px', fontSize: 12.5 }}
                            title="Sửa / Đổi lịch"
                            onClick={() => openEditModal(iv)}
                          >
                            <LuPencil size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {totalPages > 1 && (
              <div className="d-flex justify-content-between align-items-center py-2 px-3 border-top">
                <span className="small text-muted">
                  Trang {filters.page + 1} / {totalPages} (Tổng {data?.totalElements || 0} lịch)
                </span>
                <div className="d-flex gap-1">
                  <button
                    type="button"
                    className="ind-btn ind-btn-outline"
                    style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                    disabled={filters.page <= 0}
                    onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                  >
                    Trước
                  </button>
                  <button
                    type="button"
                    className="ind-btn ind-btn-outline"
                    style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                    disabled={filters.page >= totalPages - 1}
                    onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                  >
                    Sau
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      ) : (
        <div className="ind-panel">
          <div className="ind-panel-head">
            <h2 className="ind-panel-title">
              Tháng {calendarMonth.getMonth() + 1} / {calendarMonth.getFullYear()}
            </h2>
            <div className="d-flex gap-1">
              <button
                type="button"
                className="ind-btn ind-btn-outline"
                style={{ height: 32, padding: '0 10px' }}
                onClick={() =>
                  setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))
                }
              >
                <LuChevronLeft size={14} />
              </button>
              <button
                type="button"
                className="ind-btn ind-btn-outline"
                style={{ height: 32, padding: '0 12px' }}
                onClick={() => {
                  const n = new Date();
                  setCalendarMonth(new Date(n.getFullYear(), n.getMonth(), 1));
                }}
              >
                Hôm nay
              </button>
              <button
                type="button"
                className="ind-btn ind-btn-outline"
                style={{ height: 32, padding: '0 10px' }}
                onClick={() =>
                  setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))
                }
              >
                <LuChevronRight size={14} />
              </button>
            </div>
          </div>
          <div className="p-3">
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                gap: 6,
              }}
            >
              {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((dow) => (
                <div key={dow} className="text-center small fw-semibold text-muted py-1">
                  {dow}
                </div>
              ))}
              {calendarDays.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} style={{ minHeight: 92, background: '#faf9f8', borderRadius: 6 }} />;
                }
                const events = calendarMap[cell.dateStr] || [];
                const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
                const isToday = cell.dateStr === todayStr;
                return (
                  <div
                    key={cell.dateStr}
                    className="p-2"
                    style={{
                      minHeight: 96,
                      borderRadius: 6,
                      border: isToday ? '1px solid #ea580c' : '1px solid #e4e2e0',
                      background: isToday ? '#fff7ed' : '#ffffff',
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <span className="small fw-bold" style={{ color: isToday ? '#ea580c' : '#2d2d2d' }}>
                        {cell.day}
                      </span>
                      {events.length > 0 && (
                        <span className="small text-muted" style={{ fontSize: 10.5 }}>
                          {events.length} lịch
                        </span>
                      )}
                    </div>
                    <div className="d-flex flex-column gap-1">
                      {events.slice(0, 3).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => openDetailModal(ev.id)}
                          className="btn btn-sm text-start p-1 px-2 border-0 text-truncate"
                          style={{
                            fontSize: 11,
                            background: STATUS_META[ev.status]?.bg || '#f3f2f1',
                            color: STATUS_META[ev.status]?.color || '#2d2d2d',
                            borderRadius: 4,
                          }}
                          title={`${String(ev.startTime || '').slice(0, 5)} ${ev.candidateName}`}
                        >
                          <strong>{String(ev.startTime || '').slice(0, 5)}</strong> {ev.candidateName}
                        </button>
                      ))}
                      {events.length > 3 && (
                        <span className="small text-muted text-center" style={{ fontSize: 10.5 }}>
                          +{events.length - 3} lịch khác
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MODAL TẠO / SỬA LỊCH PHỎNG VẤN */}
      {showFormModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => !savingForm && setShowFormModal(false)}
        >
          <div
            className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content border-0 shadow" style={{ borderRadius: 10 }}>
              <div className="modal-header border-bottom py-3">
                <h5 className="modal-title fw-bold mb-0" style={{ fontSize: 17 }}>
                  {editingInterviewId ? 'Chỉnh sửa / Dời lịch phỏng vấn' : 'Tạo lịch phỏng vấn mới'}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => !savingForm && setShowFormModal(false)}
                />
              </div>

              <form onSubmit={handleSaveInterview}>
                <div className="modal-body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
                  {!editingInterviewId && (
                    <div className="mb-3">
                      <label className="form-label fw-semibold small">Chọn Ứng viên &amp; Vị trí ứng tuyển *</label>
                      <select
                        className="form-select form-select-sm"
                        value={form.applicationId}
                        onChange={(e) => setForm({ ...form, applicationId: e.target.value })}
                        required
                      >
                        <option value="">-- Chọn hồ sơ ứng viên --</option>
                        {(formOptions?.applications || []).map((app) => (
                          <option key={app.applicationId} value={app.applicationId}>
                            {app.candidateName} — {app.jobTitle} ({app.applicationStatus})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="row g-3 mb-3">
                    <div className="col-md-4">
                      <label className="form-label fw-semibold small">Ngày phỏng vấn *</label>
                      <input
                        type="date"
                        className="form-control form-control-sm"
                        value={form.interviewDate}
                        onChange={(e) => setForm({ ...form, interviewDate: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-6 col-md-3">
                      <label className="form-label fw-semibold small">Giờ bắt đầu *</label>
                      <input
                        type="time"
                        className="form-control form-control-sm"
                        value={form.startTime}
                        onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-6 col-md-3">
                      <label className="form-label fw-semibold small">Giờ kết thúc *</label>
                      <input
                        type="time"
                        className="form-control form-control-sm"
                        value={form.endTime}
                        onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-md-2">
                      <label className="form-label fw-semibold small">Vòng</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        className="form-control form-control-sm"
                        value={form.roundNumber}
                        onChange={(e) => setForm({ ...form, roundNumber: Number(e.target.value) || 1 })}
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label className="form-label fw-semibold small mb-0">
                        Phân công Người phỏng vấn (Chọn từ nhân viên ACTIVE) *
                      </label>
                      <Link to="/employer/employees" className="small text-decoration-none fw-semibold" style={{ color: '#ea580c' }}>
                        + Mời thêm Interviewer
                      </Link>
                    </div>
                    {(formOptions?.interviewers || []).length === 0 ? (
                      <div className="alert alert-warning py-2 px-3 small mb-0">
                        Chưa có nhân viên Interviewer nào đang hoạt động. Vào mục{' '}
                        <Link to="/employer/employees" className="fw-bold">
                          Quản lý nhân viên
                        </Link>{' '}
                        để mời nhân viên trước.
                      </div>
                    ) : (
                      <div className="d-flex flex-wrap gap-2 p-2 border rounded-2 bg-light">
                        {(formOptions?.interviewers || []).map((iv) => {
                          const checked = form.interviewerIds.includes(Number(iv.userId));
                          return (
                            <label
                              key={iv.userId}
                              className="d-inline-flex align-items-center gap-2 px-3 py-1 bg-white"
                              style={{
                                cursor: 'pointer',
                                borderRadius: 6,
                                border: checked ? '1px solid #ea580c' : '1px solid #d4d2d0',
                                background: checked ? '#fff7ed' : '#ffffff',
                              }}
                            >
                              <input
                                type="checkbox"
                                className="form-check-input m-0"
                                checked={checked}
                                onChange={() => toggleInterviewer(iv.userId)}
                              />
                              <span className="small">
                                <strong>{iv.fullName}</strong>{' '}
                                <span className="text-muted">({iv.email})</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {conflictWarnings.length > 0 && (
                    <div className="alert alert-warning py-2 px-3 small mb-3">
                      <div className="fw-bold d-flex align-items-center gap-1 mb-1">
                        <LuTriangleAlert size={15} /> Phát hiện trùng lịch phỏng vấn:
                      </div>
                      <ul className="mb-2 ps-3">
                        {conflictWarnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                      <label className="form-check-label d-flex align-items-center gap-2 fw-semibold">
                        <input
                          type="checkbox"
                          className="form-check-input m-0"
                          checked={form.allowConflictOverride}
                          onChange={(e) => setForm({ ...form, allowConflictOverride: e.target.checked })}
                        />
                        Vẫn tiếp tục lưu lịch trùng khung giờ này
                      </label>
                    </div>
                  )}

                  <div className="mb-3">
                    <label className="form-label fw-semibold small">Hình thức phỏng vấn *</label>
                    <div className="d-flex gap-3">
                      <label className="form-check">
                        <input
                          type="radio"
                          className="form-check-input"
                          name="interviewType"
                          checked={form.interviewType === 'ONSITE'}
                          onChange={() => setForm({ ...form, interviewType: 'ONSITE' })}
                        />
                        <span className="form-check-label small fw-semibold">Trực tiếp (ONSITE)</span>
                      </label>
                      <label className="form-check">
                        <input
                          type="radio"
                          className="form-check-input"
                          name="interviewType"
                          checked={form.interviewType === 'ONLINE'}
                          onChange={() => setForm({ ...form, interviewType: 'ONLINE' })}
                        />
                        <span className="form-check-label small fw-semibold">Trực tuyến (ONLINE)</span>
                      </label>
                    </div>
                  </div>

                  {form.interviewType === 'ONSITE' ? (
                    <div className="p-3 rounded-2 border bg-light mb-3">
                      <div className="row g-2">
                        <div className="col-12">
                          <label className="form-label small mb-1">Địa chỉ phỏng vấn *</label>
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            placeholder="VD: Tòa nhà FPT, 10 Phạm Văn Bạch, Cầu Giấy, Hà Nội"
                            value={form.address}
                            onChange={(e) => setForm({ ...form, address: e.target.value })}
                            required
                          />
                        </div>
                        <div className="col-md-4">
                          <label className="form-label small mb-1">Chi nhánh</label>
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            value={form.branch}
                            onChange={(e) => setForm({ ...form, branch: e.target.value })}
                          />
                        </div>
                        <div className="col-6 col-md-4">
                          <label className="form-label small mb-1">Tầng</label>
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            value={form.floor}
                            onChange={(e) => setForm({ ...form, floor: e.target.value })}
                          />
                        </div>
                        <div className="col-6 col-md-4">
                          <label className="form-label small mb-1">Phòng</label>
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            value={form.room}
                            onChange={(e) => setForm({ ...form, room: e.target.value })}
                          />
                        </div>
                        <div className="col-md-6">
                          <label className="form-label small mb-1">Người liên hệ</label>
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            value={form.contactPerson}
                            onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                          />
                        </div>
                        <div className="col-md-6">
                          <label className="form-label small mb-1">SĐT liên hệ (10 số, bắt đầu 0)</label>
                          <input
                            type="tel"
                            className="form-control form-control-sm"
                            maxLength={10}
                            value={form.contactPhone}
                            onChange={(e) =>
                              setForm({ ...form, contactPhone: e.target.value.replace(/[^0-9]/g, '').slice(0, 10) })
                            }
                          />
                        </div>
                        <div className="col-12">
                          <label className="form-label small mb-1">Link Google Maps</label>
                          <input
                            type="url"
                            className="form-control form-control-sm"
                            placeholder="https://maps.google.com/?q=..."
                            value={form.googleMapsUrl}
                            onChange={(e) => setForm({ ...form, googleMapsUrl: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-2 border bg-light mb-3">
                      <div className="row g-2">
                        <div className="col-md-4">
                          <label className="form-label small mb-1">Nền tảng họp</label>
                          <select
                            className="form-select form-select-sm"
                            value={form.meetingPlatform}
                            onChange={(e) => setForm({ ...form, meetingPlatform: e.target.value })}
                          >
                            <option value="GOOGLE_MEET">Google Meet</option>
                            <option value="ZOOM">Zoom</option>
                            <option value="TEAMS">Microsoft Teams</option>
                            <option value="OTHER">Khác</option>
                          </select>
                        </div>
                        <div className="col-md-8">
                          <label className="form-label small mb-1">Link tham gia *</label>
                          <input
                            type="url"
                            className="form-control form-control-sm"
                            placeholder="https://meet.google.com/abc-defg-hij"
                            value={form.meetingLink}
                            onChange={(e) => setForm({ ...form, meetingLink: e.target.value })}
                            required
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="mb-1">
                    <label className="form-label fw-semibold small">Ghi chú &amp; Yêu cầu chuẩn bị</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows={2}
                      value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    />
                  </div>
                </div>

                <div className="modal-footer border-top py-2">
                  <button
                    type="button"
                    className="ind-btn ind-btn-outline"
                    onClick={() => setShowFormModal(false)}
                    disabled={savingForm}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="ind-btn ind-btn-primary" disabled={savingForm}>
                    {savingForm ? 'Đang lưu...' : editingInterviewId ? 'Lưu thay đổi' : 'Tạo lịch phỏng vấn'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CHI TIẾT, SO SÁNH ĐÁNH GIÁ & QUYẾT ĐỊNH */}
      {selectedDetail && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => setSelectedDetail(null)}
        >
          <div
            className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content border-0 shadow" style={{ borderRadius: 10 }}>
              <div className="modal-header border-bottom py-3">
                <div>
                  <h5 className="modal-title fw-bold mb-0" style={{ fontSize: 17 }}>
                    Chi tiết phỏng vấn #{selectedDetail.id} — {selectedDetail.candidateName || 'Đang tải...'}
                  </h5>
                  {selectedDetail.jobTitle && (
                    <div className="small text-muted">
                      {selectedDetail.jobTitle} · Vòng {selectedDetail.roundNumber || 1} · Hồ sơ:{' '}
                      <strong className="text-dark">{selectedDetail.applicationStatus}</strong>
                    </div>
                  )}
                </div>
                <button type="button" className="btn-close" onClick={() => setSelectedDetail(null)} />
              </div>

              <div className="modal-body" style={{ maxHeight: '78vh', overflowY: 'auto' }}>
                {detailLoading ? (
                  <div className="text-center py-5">
                    <Spinner />
                  </div>
                ) : (
                  <div className="row g-4">
                    <div className="col-lg-5">
                      <div className="p-3 border rounded-2 bg-light mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <span className="fw-bold small">Thông tin lịch</span>
                          <StatusDotPill status={selectedDetail.status} />
                        </div>
                        <div className="small mb-1">
                          <LuClock size={13} className="me-1 text-muted" />
                          <strong>{selectedDetail.interviewDate}</strong> |{' '}
                          {String(selectedDetail.startTime || '').slice(0, 5)} –{' '}
                          {String(selectedDetail.endTime || '').slice(0, 5)}
                        </div>
                        <div className="small mb-2">
                          {selectedDetail.interviewType === 'ONLINE' ? (
                            <>
                              <LuVideo size={13} className="me-1 text-primary" />
                              <strong>Trực tuyến ({selectedDetail.meetingPlatform})</strong>
                              <div className="mt-1">
                                <a
                                  href={selectedDetail.meetingLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ind-btn ind-btn-outline"
                                  style={{ height: 30, fontSize: 12 }}
                                >
                                  Mở link họp <LuExternalLink size={12} />
                                </a>
                              </div>
                            </>
                          ) : (
                            <>
                              <LuMapPin size={13} className="me-1 text-muted" />
                              <strong>Trực tiếp:</strong> {selectedDetail.address}
                              <div className="text-muted mt-1">
                                {[selectedDetail.branch, selectedDetail.floor, selectedDetail.room]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                              {(selectedDetail.contactPerson || selectedDetail.contactPhone) && (
                                <div className="text-muted">
                                  Liên hệ: {selectedDetail.contactPerson} {selectedDetail.contactPhone}
                                </div>
                              )}
                              {selectedDetail.googleMapsUrl && (
                                <a
                                  href={selectedDetail.googleMapsUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ind-btn ind-btn-outline mt-1"
                                  style={{ height: 30, fontSize: 12 }}
                                >
                                  Mở Google Maps <LuExternalLink size={12} />
                                </a>
                              )}
                            </>
                          )}
                        </div>
                        {selectedDetail.notes && (
                          <div className="small text-muted border-top pt-2">
                            <strong>Ghi chú:</strong> {selectedDetail.notes}
                          </div>
                        )}
                        {selectedDetail.hasCv && (
                          <div className="mt-2 pt-2 border-top">
                            <button
                              type="button"
                              className="ind-btn ind-btn-outline"
                              style={{ height: 30, fontSize: 12 }}
                              onClick={() => handleOpenCv(selectedDetail.applicationId)}
                            >
                              <LuFileText size={13} /> Xem CV ({selectedDetail.cvFileName || 'CV'})
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="p-3 border rounded-2 mb-3">
                        <div className="fw-bold small mb-2">Điều phối lịch</div>
                        <input
                          type="text"
                          className="form-control form-control-sm mb-2"
                          placeholder="Ghi chú lý do hủy / nhắc đánh giá..."
                          value={statusNote}
                          onChange={(e) => setStatusNote(e.target.value)}
                        />
                        <div className="d-flex flex-wrap gap-1">
                          {selectedDetail.status !== 'CANCELLED' && (
                            <button
                              type="button"
                              className="ind-btn ind-btn-outline"
                              style={{ height: 30, fontSize: 12 }}
                              onClick={() => openEditModal(selectedDetail)}
                            >
                              <LuPencil size={12} /> Sửa / Đổi lịch
                            </button>
                          )}
                          <button
                            type="button"
                            className="ind-btn ind-btn-outline"
                            style={{ height: 30, fontSize: 12 }}
                            onClick={() => handleChangeStatus(selectedDetail.id, 'COMPLETED')}
                          >
                            <LuCircleCheck size={12} /> Hoàn thành
                          </button>
                          <button
                            type="button"
                            className="ind-btn ind-btn-outline"
                            style={{ height: 30, fontSize: 12 }}
                            onClick={() => handleRequestFeedback(selectedDetail.id)}
                          >
                            <LuBellRing size={12} /> Nhắc đánh giá
                          </button>
                          {selectedDetail.status !== 'CANCELLED' && (
                            <button
                              type="button"
                              className="ind-btn ind-btn-outline text-danger"
                              style={{ height: 30, fontSize: 12 }}
                              onClick={() => handleChangeStatus(selectedDetail.id, 'CANCELLED')}
                            >
                              <LuCircleX size={12} /> Hủy lịch
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="p-3 border rounded-2 mb-3">
                        <div className="fw-bold small mb-2">Người phỏng vấn được phân công</div>
                        {(selectedDetail.assignments || []).map((a) => (
                          <div key={a.id} className="d-flex justify-content-between align-items-start py-2 border-bottom">
                            <div className="small">
                              <div className="fw-semibold">{a.interviewerName}</div>
                              <div className="text-muted">{a.interviewerEmail}</div>
                              {a.declineReason && <div className="text-danger mt-1">Từ chối: {a.declineReason}</div>}
                            </div>
                            <span className="small fw-semibold text-muted">{a.assignmentStatus}</span>
                          </div>
                        ))}
                      </div>

                      <div className="p-3 border rounded-2">
                        <div className="fw-bold small mb-2 d-flex align-items-center gap-1">
                          <LuHistory size={14} /> Lịch sử thay đổi
                        </div>
                        {(selectedDetail.auditLogs || []).length === 0 ? (
                          <div className="small text-muted">Chưa có ghi nhận lịch sử.</div>
                        ) : (
                          <div className="d-flex flex-column gap-2" style={{ maxHeight: 190, overflowY: 'auto' }}>
                            {(selectedDetail.auditLogs || []).map((log) => (
                              <div key={log.id} className="small border-start border-2 ps-2">
                                <div className="fw-semibold text-dark">
                                  {log.action} · <span className="text-muted fw-normal">{log.actorName}</span>
                                </div>
                                {log.newValue && <div className="text-muted">{log.newValue}</div>}
                                <div className="text-muted" style={{ fontSize: 11 }}>
                                  {formatDateTimeVN(log.createdAt)}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="col-lg-7">
                      <div className="p-3 border rounded-2 mb-3">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <h6 className="fw-bold mb-0 small d-flex align-items-center gap-2">
                            <LuAward size={15} style={{ color: '#ea580c' }} />
                            Đánh giá chính thức ({(selectedDetail.submittedFeedbacks || []).length})
                          </h6>
                          <span className="small text-muted">Không hiển thị ghi chú nháp riêng tư</span>
                        </div>

                        {(selectedDetail.submittedFeedbacks || []).length === 0 ? (
                          <div className="text-center py-4 text-muted small">
                            Chưa có đánh giá chính thức nào được gửi.
                          </div>
                        ) : (
                          <div className="d-flex flex-column gap-3">
                            {(selectedDetail.submittedFeedbacks || []).map((fb) => {
                              const recMeta = REC_META[fb.recommendation] || { label: fb.recommendation, bg: '#f1f5f9', color: '#334155' };
                              return (
                                <div key={fb.id} className="p-3 rounded-2 bg-light border">
                                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                                    <div>
                                      <strong className="small">{fb.interviewerName}</strong>{' '}
                                      <span className="small text-muted">· {formatDateTimeVN(fb.submittedAt)}</span>
                                    </div>
                                    <span
                                      className="badge rounded-pill px-2 py-1 fw-bold"
                                      style={{ background: recMeta.bg, color: recMeta.color }}
                                    >
                                      {recMeta.label} · {fb.overallScore}/5
                                    </span>
                                  </div>
                                  <div className="row g-2 text-center small mb-2">
                                    {[
                                      { k: 'Chuyên môn', v: fb.technicalScore },
                                      { k: 'Giao tiếp', v: fb.communicationScore },
                                      { k: 'Kinh nghiệm', v: fb.experienceScore },
                                      { k: 'Phù hợp', v: fb.fitScore },
                                      { k: 'Tổng thể', v: fb.overallScore },
                                    ].map((sc) => (
                                      <div key={sc.k} className="col">
                                        <div className="bg-white border rounded-2 py-1">
                                          <div className="text-muted" style={{ fontSize: 10.5 }}>{sc.k}</div>
                                          <div className="fw-bold">{sc.v ?? '-'}/5</div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                  {fb.strengths && <div className="small mb-1"><strong>Điểm mạnh:</strong> {fb.strengths}</div>}
                                  {fb.weaknesses && <div className="small mb-1"><strong>Điểm yếu:</strong> {fb.weaknesses}</div>}
                                  <div className="small"><strong>Nhận xét:</strong> {fb.comments}</div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="p-3 border rounded-2" style={{ background: '#fff7ed', borderColor: '#fdba74' }}>
                        <h6 className="fw-bold small mb-2" style={{ color: '#9a3412' }}>
                          Quyết định tuyển dụng chính thức
                        </h6>
                        <form onSubmit={handleSubmitDecision}>
                          <div className="mb-2">
                            <select
                              className="form-select form-select-sm"
                              value={decisionForm.decision}
                              onChange={(e) => setDecisionForm({ ...decisionForm, decision: e.target.value })}
                            >
                              {Object.entries(DECISION_LABELS).map(([k, lbl]) => (
                                <option key={k} value={k}>
                                  {lbl}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="mb-2">
                            <textarea
                              className="form-control form-control-sm"
                              rows={2}
                              placeholder="Nhập lý do / phản hồi quyết định *"
                              value={decisionForm.reason}
                              onChange={(e) => setDecisionForm({ ...decisionForm, reason: e.target.value })}
                              required
                            />
                          </div>
                          <button type="submit" className="ind-btn ind-btn-primary" disabled={savingDecision}>
                            {savingDecision ? 'Đang lưu...' : 'Xác nhận quyết định'}
                          </button>
                        </form>

                        {(selectedDetail.decisions || []).length > 0 && (
                          <div className="mt-3 pt-2 border-top">
                            <div className="small fw-bold mb-2">Lịch sử quyết định:</div>
                            {(selectedDetail.decisions || []).map((d) => (
                              <div key={d.id} className="small bg-white border rounded-2 p-2 mb-2">
                                <div className="d-flex justify-content-between">
                                  <strong>{DECISION_LABELS[d.decision] || d.decision}</strong>
                                  <span className="text-muted">{formatDateTimeVN(d.decidedAt)}</span>
                                </div>
                                <div className="text-muted">{d.decidedByName}</div>
                                <div>{d.reason}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
