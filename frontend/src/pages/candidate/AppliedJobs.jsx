import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  LuSearch,
  LuFileText,
  LuExternalLink,
  LuTrash2,
  LuCalendar,
  LuBriefcase,
} from 'react-icons/lu';
import applicationApi from '../../api/applicationApi.js';
import { formatInterviewTime } from '../../utils/textUtils.js';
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

  const handleWithdraw = async (app) => {
    if (!window.confirm(`Bạn có chắc muốn hủy đơn ứng tuyển vị trí "${app.jobTitle}" không?`)) return;
    try {
      await applicationApi.deleteApplication(app.id);
      setApplications((prev) => prev.filter((a) => a.id !== app.id));
      showToast('success', 'Đã hủy đơn ứng tuyển thành công.');
    } catch (err) {
      showToast('error', err?.response?.data?.message || err?.message || 'Không thể hủy đơn lúc này.');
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
                <th scope="col">Vị trí công việc</th>
                <th scope="col">Công ty</th>
                <th scope="col">Ngày nộp</th>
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
                return (
                  <React.Fragment key={app.id}>
                  <tr>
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
                        {app.appliedAt ? new Date(app.appliedAt).toLocaleDateString('vi-VN') : 'Gần đây'}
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
                            onClick={() => handleWithdraw(app)}
                            className="ind-btn ind-btn-danger-outline ind-btn-sm"
                            title="Hủy đơn ứng tuyển đang chờ duyệt"
                          >
                            <LuTrash2 size={12} />
                            <span>Hủy đơn</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {showInterview && (
                    <tr>
                      <td colSpan={6} style={{ background: '#fff7ed', borderTop: 'none' }}>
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
    </div>
  );
}
