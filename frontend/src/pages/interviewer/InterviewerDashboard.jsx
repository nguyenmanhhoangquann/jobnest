import React, { useEffect, useState, useCallback } from 'react';
import {
  LuCalendarClock,
  LuMapPin,
  LuVideo,
  LuCircleCheck,
  LuCircleX,
  LuFileText,
  LuExternalLink,
  LuSearch,
  LuBuilding2,
  LuPhone,
  LuUser,
  LuStar,
  LuSave,
  LuSend,
  LuLock,
} from 'react-icons/lu';
import interviewApi from '../../api/interviewApi.js';
import { showToast } from '../../components/common/ToastHost.jsx';
import { Spinner } from '../../components/common/Loading.jsx';
import { formatDateTimeVN } from '../../utils/textUtils.js';

const STATUS_META = {
  PENDING: { label: 'Chờ xác nhận', dot: 'is-amber' },
  CONFIRMED: { label: 'Đã xác nhận', dot: 'is-green' },
  DECLINED: { label: 'Đã từ chối', dot: 'is-red' },
  IN_PROGRESS: { label: 'Đang diễn ra', dot: 'is-orange' },
  COMPLETED: { label: 'Đã hoàn thành', dot: 'is-green' },
  CANCELLED: { label: 'Đã hủy', dot: 'is-gray' },
  RESCHEDULED: { label: 'Đã đổi lịch', dot: 'is-amber' },
  NO_SHOW: { label: 'Vắng mặt', dot: 'is-gray' },
};

const EMPTY_FEEDBACK = {
  technicalScore: 4,
  communicationScore: 4,
  experienceScore: 4,
  fitScore: 4,
  overallScore: 4,
  strengths: '',
  weaknesses: '',
  comments: '',
  recommendation: 'PASS',
  additionalNotes: '',
};

function ScorePicker({ label, value, onChange, disabled }) {
  return (
    <div className="d-flex align-items-center justify-content-between py-2 border-bottom">
      <span className="small fw-semibold text-dark">{label}</span>
      <div className="d-flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => {
          const active = Number(value) === n;
          return (
            <button
              key={n}
              type="button"
              disabled={disabled}
              onClick={() => onChange(n)}
              className="btn btn-sm fw-bold"
              style={{
                width: 32,
                height: 30,
                padding: 0,
                background: active ? '#ea580c' : '#f8f7f6',
                color: active ? '#ffffff' : '#2d2d2d',
                border: active ? '1px solid #ea580c' : '1px solid #d4d2d0',
              }}
            >
              {n}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function InterviewerDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [keyword, setKeyword] = useState('');

  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [showDeclineInput, setShowDeclineInput] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [responding, setResponding] = useState(false);

  const [fbForm, setFbForm] = useState(EMPTY_FEEDBACK);
  const [savingFb, setSavingFb] = useState(false);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter && statusFilter !== 'ALL') params.status = statusFilter;
      if (keyword.trim()) params.keyword = keyword.trim();
      const res = await interviewApi.getInterviewerDashboard(params);
      setData(res);
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể tải danh sách lịch phỏng vấn được giao.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, keyword]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const openDetail = async (interviewId) => {
    setSelectedId(interviewId);
    setDetailLoading(true);
    setShowDeclineInput(false);
    setDeclineReason('');
    try {
      const res = await interviewApi.getInterviewerInterviewDetail(interviewId);
      setDetail(res);
      if (res?.myFeedback) {
        setFbForm({
          technicalScore: res.myFeedback.technicalScore ?? 4,
          communicationScore: res.myFeedback.communicationScore ?? 4,
          experienceScore: res.myFeedback.experienceScore ?? 4,
          fitScore: res.myFeedback.fitScore ?? 4,
          overallScore: res.myFeedback.overallScore ?? 4,
          strengths: res.myFeedback.strengths || '',
          weaknesses: res.myFeedback.weaknesses || '',
          comments: res.myFeedback.comments || '',
          recommendation: res.myFeedback.recommendation || 'PASS',
          additionalNotes: res.myFeedback.additionalNotes || '',
        });
      } else {
        setFbForm(EMPTY_FEEDBACK);
      }
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể mở chi tiết buổi phỏng vấn.');
      setSelectedId(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleRespond = async (action) => {
    if (action === 'DECLINED' && !declineReason.trim()) {
      showToast('error', 'Vui lòng nhập lý do từ chối lịch phỏng vấn.');
      return;
    }
    setResponding(true);
    try {
      const res = await interviewApi.respondToAssignment(
        selectedId,
        action,
        action === 'DECLINED' ? declineReason.trim() : ''
      );
      showToast('success', res?.message || 'Đã cập nhật phản hồi.');
      if (res?.detail) setDetail(res.detail);
      setShowDeclineInput(false);
      setDeclineReason('');
      fetchDashboard();
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể gửi phản hồi.');
    } finally {
      setResponding(false);
    }
  };

  const handleSaveFeedback = async (mode) => {
    if (mode === 'SUBMITTED' && !fbForm.comments.trim()) {
      showToast('error', 'Vui lòng nhập nhận xét chi tiết trước khi gửi đánh giá chính thức.');
      return;
    }
    if (
      mode === 'SUBMITTED' &&
      !window.confirm('Xác nhận gửi đánh giá chính thức? Nhà tuyển dụng sẽ xem được toàn bộ điểm và nhận xét này.')
    ) {
      return;
    }
    setSavingFb(true);
    try {
      const res = await interviewApi.submitFeedback(selectedId, {
        ...fbForm,
        status: mode,
      });
      showToast('success', res?.message || 'Đã lưu đánh giá!');
      if (res?.detail) setDetail(res.detail);
      fetchDashboard();
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể lưu đánh giá.');
    } finally {
      setSavingFb(false);
    }
  };

  const handleOpenCv = async (applicationId) => {
    try {
      const blobUrl = await interviewApi.fetchCandidateCvBlob(applicationId);
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast('error', err?.message || 'Không thể mở CV ứng viên.');
    }
  };

  const overview = data?.overview || {};
  const interviews = data?.interviews || [];

  return (
    <div className="interviewer-dashboard-page">
      {/* 1. Clean Indeed-style Page Head (No bulky KPI squares) */}
      <div className="ind-page-head">
        <div>
          <h1 className="ind-page-title">Lịch phỏng vấn được phân công</h1>
          <div className="small text-muted mt-1">
            Xem hồ sơ ứng viên, thông tin địa điểm / link họp trực tuyến và gửi phiếu đánh giá chính thức.
          </div>
        </div>
      </div>

      {/* 2. Underline Status Tabs with Inline Counts (Matching EmployerJobs & AppliedJobs) */}
      <div className="ind-status-tabs">
        {[
          { key: 'ALL', label: 'Tất cả', count: overview.totalAssigned ?? 0 },
          { key: 'TODAY', label: 'Hôm nay', count: overview.today ?? 0 },
          { key: 'UPCOMING', label: 'Sắp tới', count: overview.upcoming ?? 0 },
          { key: 'PENDING_CONFIRM', label: 'Chờ xác nhận', count: overview.pendingConfirmation ?? 0 },
          { key: 'COMPLETED', label: 'Đã hoàn thành', count: overview.completed ?? 0 },
          { key: 'CANCELLED_RESCHEDULED', label: 'Hủy / Đổi lịch', count: overview.cancelledOrRescheduled ?? 0 },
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

      {/* 3. Borderless Pill Filter Bar */}
      <div className="ind-filter-bar">
        <div className="ind-filter-group">
          <div className="ind-search-pill" style={{ minWidth: 280 }}>
            <LuSearch size={14} className="text-muted flex-shrink-0" />
            <input
              type="text"
              placeholder="Tìm ứng viên, vị trí, công ty..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
        </div>
        <span className="small text-muted">
          Hiển thị <strong className="text-dark">{interviews.length}</strong> lịch phỏng vấn
        </span>
      </div>

      {/* 4. Clean Hairline Table (Exact JobNest Workspace Pattern) */}
      {loading ? (
        <div className="ind-empty-state">
          <Spinner size="lg" className="mb-3" />
          <p className="ind-empty-desc mb-0">Đang tải lịch phỏng vấn được giao...</p>
        </div>
      ) : interviews.length === 0 ? (
        <div className="ind-empty-state">
          <LuCalendarClock size={38} className="text-muted opacity-50 mb-2" />
          <div className="ind-empty-title">Chưa có lịch phỏng vấn nào</div>
          <p className="ind-empty-desc">
            Khi Nhà tuyển dụng phân công bạn vào buổi phỏng vấn mới, lịch sẽ xuất hiện ngay tại đây.
          </p>
        </div>
      ) : (
        <div className="ind-fullbleed-table-wrap">
          <table className="ind-table">
            <thead>
              <tr>
                <th>Ứng viên &amp; Vị trí</th>
                <th>Doanh nghiệp</th>
                <th>Thời gian</th>
                <th>Hình thức &amp; Địa điểm</th>
                <th>Xác nhận / Trạng thái</th>
                <th>Đánh giá của bạn</th>
                <th className="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {interviews.map((item) => {
                const stMeta = STATUS_META[item.status] || { label: item.status, dot: 'is-gray' };
                return (
                  <tr key={item.interviewId}>
                    <td>
                      <button
                        type="button"
                        className="ind-table-link border-0 bg-transparent p-0 text-start"
                        onClick={() => openDetail(item.interviewId)}
                      >
                        {item.candidateName}
                      </button>
                      <div className="text-muted mt-1" style={{ fontSize: 12.5 }}>
                        {item.jobTitle} · Vòng {item.roundNumber || 1}
                      </div>
                    </td>
                    <td className="small text-muted">{item.companyName}</td>
                    <td className="small text-nowrap">
                      <div className="fw-semibold text-dark">{item.interviewDate}</div>
                      <div className="text-muted">
                        {String(item.startTime || '').slice(0, 5)} – {String(item.endTime || '').slice(0, 5)}
                      </div>
                    </td>
                    <td className="small" style={{ maxWidth: 230 }}>
                      {item.interviewType === 'ONLINE' ? (
                        <div>
                          <LuVideo size={13} className="me-1 text-primary" />
                          <strong>Online</strong> · {item.meetingPlatform || 'Link họp'}
                        </div>
                      ) : (
                        <div>
                          <LuMapPin size={13} className="me-1 text-muted" />
                          <strong>Onsite</strong>
                          <div className="text-muted text-truncate" title={item.address}>
                            {item.address} {item.room ? `· ${item.room}` : ''}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="text-nowrap">
                      <span className="ind-status-pill">
                        <span className={`ind-dot ${stMeta.dot}`} />
                        <span>{stMeta.label}</span>
                      </span>
                      <div className="small text-muted mt-1" style={{ fontSize: 11.5 }}>
                        Bạn: <strong className="text-dark">{item.assignmentStatus}</strong>
                      </div>
                    </td>
                    <td className="small text-nowrap">
                      {item.myFeedbackStatus === 'SUBMITTED' ? (
                        <span className="text-success fw-semibold">
                          Đã gửi ({item.myRecommendation} · {item.myOverallScore}/5)
                        </span>
                      ) : item.myFeedbackStatus === 'DRAFT' ? (
                        <span className="text-warning fw-semibold">Đang lưu nháp</span>
                      ) : (
                        <span className="text-muted">Chưa đánh giá</span>
                      )}
                    </td>
                    <td className="text-end text-nowrap">
                      <button
                        type="button"
                        className="ind-btn ind-btn-primary"
                        style={{ height: 32, padding: '0 12px', fontSize: 12.5 }}
                        onClick={() => openDetail(item.interviewId)}
                      >
                        Xem &amp; Đánh giá
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL CHI TIẾT PHỎNG VẤN & PHIẾU ĐÁNH GIÁ */}
      {selectedId && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: 'rgba(15, 23, 42, 0.55)' }}
          onClick={() => setSelectedId(null)}
        >
          <div
            className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content border-0 shadow" style={{ borderRadius: 10 }}>
              <div className="modal-header border-bottom py-3">
                <div>
                  <h5 className="modal-title fw-bold mb-0" style={{ fontSize: 17 }}>
                    Phỏng vấn #{selectedId} — {detail?.candidate?.fullName || '...'}
                  </h5>
                  {detail && (
                    <div className="small text-muted">
                      {detail.location?.companyName} · {detail.job?.title} · Vòng {detail.roundNumber || 1}
                    </div>
                  )}
                </div>
                <button type="button" className="btn-close" onClick={() => setSelectedId(null)} />
              </div>

              <div className="modal-body" style={{ maxHeight: '80vh', overflowY: 'auto' }}>
                {detailLoading || !detail ? (
                  <div className="text-center py-5">
                    <Spinner />
                  </div>
                ) : (
                  <div className="row g-4">
                    {/* CỘT TRÁI */}
                    <div className="col-lg-6">
                      <div className="p-3 border rounded-2 mb-3" style={{ background: '#fff7ed', borderColor: '#fdba74' }}>
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <span className="fw-bold small" style={{ color: '#9a3412' }}>
                            Trạng thái tham gia: {detail.assignmentStatus}
                          </span>
                          <span className="small fw-semibold text-dark">Lịch: {detail.status}</span>
                        </div>
                        {detail.declineReason && (
                          <div className="small text-danger mb-2">Lý do từ chối: {detail.declineReason}</div>
                        )}
                        {detail.status !== 'CANCELLED' && detail.status !== 'COMPLETED' && detail.status !== 'NO_SHOW' && (
                          <>
                            <div className="d-flex flex-wrap gap-2">
                              <button
                                type="button"
                                className="ind-btn ind-btn-primary"
                                style={{ height: 32, fontSize: 12.5 }}
                                disabled={responding || detail.assignmentStatus === 'CONFIRMED'}
                                onClick={() => handleRespond('CONFIRMED')}
                              >
                                <LuCircleCheck size={14} />
                                {detail.assignmentStatus === 'CONFIRMED' ? 'Đã xác nhận' : 'Xác nhận tham gia'}
                              </button>
                              <button
                                type="button"
                                className="ind-btn ind-btn-outline text-danger"
                                style={{ height: 32, fontSize: 12.5 }}
                                disabled={responding}
                                onClick={() => setShowDeclineInput((v) => !v)}
                              >
                                <LuCircleX size={14} /> Từ chối lịch
                              </button>
                            </div>
                            {showDeclineInput && (
                              <div className="mt-2 pt-2 border-top">
                                <textarea
                                  className="form-control form-control-sm mb-2"
                                  rows={2}
                                  placeholder="Nhập lý do từ chối lịch phỏng vấn *"
                                  value={declineReason}
                                  onChange={(e) => setDeclineReason(e.target.value)}
                                />
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  disabled={responding}
                                  onClick={() => handleRespond('DECLINED')}
                                >
                                  Gửi từ chối
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>

                      <div className="p-3 border rounded-2 bg-light mb-3">
                        <h6 className="fw-bold small mb-2 d-flex align-items-center gap-2">
                          {detail.interviewType === 'ONLINE' ? (
                            <>
                              <LuVideo size={15} className="text-primary" /> Thông tin trực tuyến
                            </>
                          ) : (
                            <>
                              <LuMapPin size={15} className="text-muted" /> Địa điểm phỏng vấn trực tiếp
                            </>
                          )}
                        </h6>
                        <div className="small mb-1">
                          <strong>Thời gian:</strong> {detail.interviewDate} ·{' '}
                          {String(detail.startTime || '').slice(0, 5)} – {String(detail.endTime || '').slice(0, 5)}
                        </div>
                        <div className="small mb-1">
                          <LuBuilding2 size={13} className="me-1 text-muted" />
                          <strong>Công ty:</strong> {detail.location?.companyName}
                        </div>
                        {detail.interviewType === 'ONLINE' ? (
                          <>
                            <div className="small mb-2 text-break">
                              <strong>Link ({detail.location?.meetingPlatform}):</strong> {detail.location?.meetingLink}
                            </div>
                            {detail.location?.meetingLink && (
                              <a
                                href={detail.location.meetingLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ind-btn ind-btn-outline"
                                style={{ height: 30, fontSize: 12 }}
                              >
                                Tham gia cuộc họp <LuExternalLink size={12} />
                              </a>
                            )}
                          </>
                        ) : (
                          <>
                            <div className="small mb-1">
                              <strong>Địa chỉ:</strong> {detail.location?.address}
                            </div>
                            {(detail.location?.branch || detail.location?.floor || detail.location?.room) && (
                              <div className="small text-muted mb-1">
                                {[detail.location?.branch, detail.location?.floor, detail.location?.room]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            )}
                            {(detail.location?.contactPerson || detail.location?.contactPhone) && (
                              <div className="small mb-2">
                                <LuPhone size={12} className="me-1 text-muted" />
                                {detail.location.contactPerson} {detail.location.contactPhone}
                              </div>
                            )}
                            {detail.location?.googleMapsUrl && (
                              <a
                                href={detail.location.googleMapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ind-btn ind-btn-outline"
                                style={{ height: 30, fontSize: 12 }}
                              >
                                Mở Google Maps <LuExternalLink size={12} />
                              </a>
                            )}
                          </>
                        )}
                        {detail.location?.notes && (
                          <div className="small text-muted border-top mt-2 pt-2">
                            <strong>Ghi chú:</strong> {detail.location.notes}
                          </div>
                        )}
                      </div>

                      <div className="p-3 border rounded-2">
                        <h6 className="fw-bold small mb-2 d-flex align-items-center gap-2">
                          <LuUser size={14} /> Thông tin ứng viên
                        </h6>
                        <div className="small mb-1"><strong>Họ tên:</strong> {detail.candidate?.fullName}</div>
                        <div className="small mb-1"><strong>Email:</strong> {detail.candidate?.email}</div>
                        {detail.candidate?.phone && (
                          <div className="small mb-1"><strong>SĐT:</strong> {detail.candidate.phone}</div>
                        )}
                        <div className="small mb-2"><strong>Vị trí:</strong> {detail.job?.title}</div>
                        {detail.candidate?.hasCv && (
                          <button
                            type="button"
                            className="ind-btn ind-btn-outline"
                            style={{ height: 30, fontSize: 12 }}
                            onClick={() => handleOpenCv(detail.candidate.applicationId)}
                          >
                            <LuFileText size={13} /> Xem CV ({detail.candidate.cvFileName || 'CV'})
                          </button>
                        )}
                      </div>
                    </div>

                    {/* CỘT PHẢI: PHIẾU ĐÁNH GIÁ */}
                    <div className="col-lg-6">
                      <div className="p-3 border rounded-2 h-100">
                        <div className="d-flex justify-content-between align-items-center mb-2">
                          <h6 className="fw-bold small mb-0 d-flex align-items-center gap-2">
                            <LuStar size={15} style={{ color: '#ea580c' }} />
                            Phiếu đánh giá (Thang điểm 1 – 5)
                          </h6>
                          {detail.myFeedback?.status && (
                            <span className="small fw-semibold text-muted">
                              {detail.myFeedback.status === 'SUBMITTED' ? 'Đã gửi chính thức' : 'Đang lưu nháp'}
                            </span>
                          )}
                        </div>

                        {!detail.canEditFeedback && (
                          <div className="alert alert-secondary py-2 px-3 small d-flex align-items-center gap-2">
                            <LuLock size={14} />
                            <span>{detail.feedbackLockedReason || 'Không thể chỉnh sửa đánh giá lúc này.'}</span>
                          </div>
                        )}

                        <div className="mb-3">
                          <ScorePicker label="Điểm chuyên môn" value={fbForm.technicalScore} disabled={!detail.canEditFeedback} onChange={(v) => setFbForm({ ...fbForm, technicalScore: v })} />
                          <ScorePicker label="Kỹ năng giao tiếp" value={fbForm.communicationScore} disabled={!detail.canEditFeedback} onChange={(v) => setFbForm({ ...fbForm, communicationScore: v })} />
                          <ScorePicker label="Kinh nghiệm" value={fbForm.experienceScore} disabled={!detail.canEditFeedback} onChange={(v) => setFbForm({ ...fbForm, experienceScore: v })} />
                          <ScorePicker label="Phù hợp vị trí" value={fbForm.fitScore} disabled={!detail.canEditFeedback} onChange={(v) => setFbForm({ ...fbForm, fitScore: v })} />
                          <ScorePicker label="Điểm tổng thể" value={fbForm.overallScore} disabled={!detail.canEditFeedback} onChange={(v) => setFbForm({ ...fbForm, overallScore: v })} />
                        </div>

                        <div className="mb-2">
                          <label className="form-label small fw-semibold mb-1">Đề xuất *</label>
                          <div className="d-flex gap-2">
                            {[
                              { k: 'PASS', l: 'PASS' },
                              { k: 'CONSIDER', l: 'CONSIDER' },
                              { k: 'FAIL', l: 'FAIL' },
                            ].map((opt) => (
                              <button
                                key={opt.k}
                                type="button"
                                disabled={!detail.canEditFeedback}
                                className={`ind-btn flex-grow-1 justify-content-center ${
                                  fbForm.recommendation === opt.k ? 'ind-btn-dark' : 'ind-btn-outline'
                                }`}
                                style={{ height: 32, fontSize: 12.5 }}
                                onClick={() => setFbForm({ ...fbForm, recommendation: opt.k })}
                              >
                                {opt.l}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="mb-2">
                          <label className="form-label small fw-semibold mb-1">Điểm mạnh</label>
                          <textarea className="form-control form-control-sm" rows={2} disabled={!detail.canEditFeedback} value={fbForm.strengths} onChange={(e) => setFbForm({ ...fbForm, strengths: e.target.value })} />
                        </div>
                        <div className="mb-2">
                          <label className="form-label small fw-semibold mb-1">Điểm yếu</label>
                          <textarea className="form-control form-control-sm" rows={2} disabled={!detail.canEditFeedback} value={fbForm.weaknesses} onChange={(e) => setFbForm({ ...fbForm, weaknesses: e.target.value })} />
                        </div>
                        <div className="mb-2">
                          <label className="form-label small fw-semibold mb-1">Nhận xét chi tiết *</label>
                          <textarea className="form-control form-control-sm" rows={3} disabled={!detail.canEditFeedback} value={fbForm.comments} onChange={(e) => setFbForm({ ...fbForm, comments: e.target.value })} />
                        </div>
                        <div className="mb-3">
                          <label className="form-label small fw-semibold mb-1">Ghi chú thêm</label>
                          <input type="text" className="form-control form-control-sm" disabled={!detail.canEditFeedback} value={fbForm.additionalNotes} onChange={(e) => setFbForm({ ...fbForm, additionalNotes: e.target.value })} />
                        </div>

                        {detail.canEditFeedback && (
                          <div className="d-flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="ind-btn ind-btn-outline"
                              disabled={savingFb}
                              onClick={() => handleSaveFeedback('DRAFT')}
                            >
                              <LuSave size={13} /> Lưu nháp (Riêng tư)
                            </button>
                            <button
                              type="button"
                              className="ind-btn ind-btn-primary flex-grow-1 justify-content-center"
                              disabled={savingFb}
                              onClick={() => handleSaveFeedback('SUBMITTED')}
                            >
                              <LuSend size={13} /> {savingFb ? 'Đang gửi...' : 'Gửi đánh giá chính thức'}
                            </button>
                          </div>
                        )}

                        {detail.myFeedback?.submittedAt && (
                          <div className="small text-muted mt-2">
                            Đã gửi lúc: {formatDateTimeVN(detail.myFeedback.submittedAt)}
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
