import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FaPlus,
  FaEye,
  FaCalendarAlt,
  FaEdit,
  FaTrash,
  FaSearch,
  FaBriefcase,
  FaMapMarkerAlt,
  FaMoneyBillWave,
} from 'react-icons/fa';
import jobApi from '../../api/jobApi.js';
import applicationApi from '../../api/applicationApi.js';
import { Spinner } from '../../components/common/Loading.jsx';
import { showToast } from '../../components/common/ToastHost.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';

export default function EmployerJobs() {
  const [jobs, setJobs] = useState([]);
  const [appCountByJobId, setAppCountByJobId] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [togglingId, setTogglingId] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    Promise.all([
      jobApi.getMyJobs(),
      applicationApi.getReceivedApplications({ size: 200 }).catch(() => []),
    ])
      .then(([jobsData, appsData]) => {
        if (!active) return;
        const list = Array.isArray(jobsData) ? jobsData : jobsData?.content || [];
        setJobs(list);

        const apps = Array.isArray(appsData) ? appsData : appsData?.content || [];
        const counts = {};
        apps.forEach((a) => {
          const key = String(a.jobId || '');
          if (key) counts[key] = (counts[key] || 0) + 1;
        });
        setAppCountByJobId(counts);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setJobs([]);
        setLoadError(
          err?.response?.data?.message ||
            err?.message ||
            'Không thể tải danh sách tin tuyển dụng lúc này.'
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retryKey]);

  const handleRemoveJob = async (jobId, jobTitle) => {
    if (!window.confirm(`Bạn có chắc muốn gỡ tin tuyển dụng "${jobTitle}" khỏi cộng đồng không?`)) {
      return;
    }
    try {
      await jobApi.deleteJob(jobId);
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      showToast('success', `Đã gỡ tin tuyển dụng #${jobId} khỏi cộng đồng.`);
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Không thể gỡ bài đăng lúc này.';
      showToast('error', msg);
    }
  };

  const handleTogglePause = async (job) => {
    const current = String(job.status || 'ACTIVE').toUpperCase();
    if (current === 'PENDING') {
      showToast('info', 'Tin đang chờ Quản trị viên kiểm duyệt trước khi hiển thị.');
      return;
    }
    const nextStatus = current === 'PAUSED' ? 'ACTIVE' : 'PAUSED';
    setTogglingId(job.id);
    try {
      await jobApi.updateJob(job.id, { status: nextStatus });
      setJobs((prev) => prev.map((j) => (j.id === job.id ? { ...j, status: nextStatus } : j)));
      showToast('success', nextStatus === 'PAUSED' ? 'Đã tạm ẩn tin tuyển dụng.' : 'Đã mở tuyển lại tin tuyển dụng.');
    } catch (err) {
      showToast('error', err?.response?.data?.message || err?.message || 'Không thể đổi trạng thái tin.');
    } finally {
      setTogglingId(null);
    }
  };

  const statusCounts = useMemo(() => {
    const upper = (j) => String(j.status || 'ACTIVE').toUpperCase();
    return {
      ALL: jobs.length,
      ACTIVE: jobs.filter((j) => upper(j) === 'ACTIVE').length,
      PENDING: jobs.filter((j) => upper(j) === 'PENDING').length,
      REJECTED: jobs.filter((j) => upper(j) === 'REJECTED').length,
      PAUSED: jobs.filter((j) => upper(j) === 'PAUSED').length,
    };
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      const st = String(j.status || 'ACTIVE').toUpperCase();
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (!searchKeyword.trim()) return true;
      const kw = searchKeyword.toLowerCase();
      return (
        (j.title || '').toLowerCase().includes(kw) ||
        (j.location || '').toLowerCase().includes(kw)
      );
    });
  }, [jobs, searchKeyword, statusFilter]);

  return (
    <div className="employer-jobs-page">
      {/* 1. Indeed-style Page Head */}
      <div className="ind-page-head">
        <h1 className="ind-page-title">Tin tuyển dụng của bạn</h1>
        <Link to="/employer/post-job" className="ind-action-link">
          <FaPlus size={11} />
          <span>Đăng tin mới</span>
        </Link>
      </div>

      {/* 2. Primary Underline Navigation Tabs */}
      <div className="ind-primary-tabs">
        <Link to="/employer/dashboard" className="ind-primary-tab">
          Tổng quan tuyển dụng
        </Link>
        <span className="ind-primary-tab active">
          Tin tuyển dụng
        </span>
        <Link to="/employer/applications" className="ind-primary-tab">
          Quản lý ứng viên
        </Link>
        <Link to="/employer/company-profile" className="ind-primary-tab">
          Hồ sơ công ty
        </Link>
      </div>

      {/* 3. Secondary Status Underline Tabs with Inline Counts */}
      <div className="ind-status-tabs">
        {[
          { key: 'ALL', label: 'Tất cả tin', count: statusCounts.ALL },
          { key: 'ACTIVE', label: 'Đang tuyển', count: statusCounts.ACTIVE },
          { key: 'PENDING', label: 'Chờ duyệt', count: statusCounts.PENDING },
          { key: 'REJECTED', label: 'Bị từ chối', count: statusCounts.REJECTED },
          { key: 'PAUSED', label: 'Tạm ẩn', count: statusCounts.PAUSED },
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

      {/* 4. Rounded Pill Filter Bar */}
      <div className="ind-filter-bar">
        <div className="ind-filter-group">
          <div className="ind-search-pill" style={{ minWidth: '280px' }}>
            <FaSearch size={13} className="text-muted flex-shrink-0" />
            <input
              type="text"
              placeholder="Tìm theo tiêu đề, địa điểm..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
            />
          </div>
        </div>
        <span className="small text-muted">
          Hiển thị <strong className="text-dark">{filteredJobs.length}</strong> / {jobs.length} tin tuyển dụng
        </span>
      </div>

      {loading ? (
        <div className="ind-panel">
          <div className="ind-empty-state">
            <Spinner size="lg" className="mb-3" />
            <p className="ind-empty-desc mb-0">Đang tải danh sách bài đăng...</p>
          </div>
        </div>
      ) : loadError ? (
        <div className="ind-panel">
          <div className="ind-empty-state">
            <div className="ind-empty-title text-danger">Không thể tải tin tuyển dụng</div>
            <p className="ind-empty-desc">{loadError}</p>
            <button
              type="button"
              className="ind-btn ind-btn-primary"
              onClick={() => setRetryKey((k) => k + 1)}
            >
              Thử lại
            </button>
          </div>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="ind-panel">
          <div className="ind-empty-state">
            <FaBriefcase size={38} className="text-muted opacity-50 mb-2" />
            <div className="ind-empty-title">Không tìm thấy tin tuyển dụng nào</div>
            <p className="ind-empty-desc">
              {searchKeyword || statusFilter !== 'ALL'
                ? 'Không có bài đăng nào khớp với bộ lọc hiện tại.'
                : 'Bạn chưa đăng tin tuyển dụng nào trên JobNest.'}
            </p>
            {searchKeyword || statusFilter !== 'ALL' ? (
              <button
                type="button"
                className="ind-btn ind-btn-outline"
                onClick={() => {
                  setSearchKeyword('');
                  setStatusFilter('ALL');
                }}
              >
                Đặt lại bộ lọc
              </button>
            ) : (
              <Link to="/employer/post-job" className="ind-btn ind-btn-primary">
                <FaPlus size={11} /> Tạo tin tuyển dụng đầu tiên
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="ind-panel">
          <div className="ind-table-wrap">
            <table className="ind-table">
              <thead>
                <tr>
                  <th scope="col" className="ps-3 py-3">Bài đăng tuyển dụng</th>
                  <th scope="col" className="py-3">Mức lương &amp; Khu vực</th>
                  <th scope="col" className="py-3 text-center">Hồ sơ</th>
                  <th scope="col" className="py-3">Hạn nộp</th>
                  <th scope="col" className="py-3">Trạng thái</th>
                  <th scope="col" className="text-end pe-3 py-3">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredJobs.map((job) => (
                  <tr key={job.id}>
                    <td className="ps-3 py-3">
                      <div className="d-flex align-items-center gap-1.5 mb-1 flex-wrap">
                        <span className="badge bg-light text-muted border" style={{ fontSize: '11px' }}>
                          #{job.id}
                        </span>
                        {job.jobType && (
                          <span className="badge bg-primary-subtle text-primary" style={{ fontSize: '11px' }}>
                            {job.jobType === 'FULL_TIME'
                              ? 'Toàn thời gian'
                              : job.jobType === 'PART_TIME'
                              ? 'Bán thời gian'
                              : 'Thực tập'}
                          </span>
                        )}
                      </div>
                      <Link
                        to={`/jobs/${job.id}`}
                        state={{ from: '/employer/jobs' }}
                        className="fw-bold text-dark text-decoration-none d-block small"
                        style={{ maxWidth: '250px' }}
                      >
                        {job.title}
                      </Link>
                      {String(job.status || '').toUpperCase() === 'REJECTED' && job.rejectionReason && (
                        <div className="text-danger mt-1" style={{ fontSize: '11.5px', maxWidth: '250px' }}>
                          <strong>Lý do từ chối:</strong> {job.rejectionReason}
                        </div>
                      )}
                    </td>

                    <td>
                      <div className="d-flex flex-column gap-1 small" style={{ fontSize: '12px' }}>
                        <span className="text-success fw-semibold d-inline-flex align-items-center gap-1">
                          <FaMoneyBillWave size={12} />
                          {job.salaryText || 'Thỏa thuận'}
                        </span>
                        <span className="text-muted d-inline-flex align-items-center gap-1">
                          <FaMapMarkerAlt size={11} className="text-secondary" />
                          {job.location || 'Toàn quốc'}
                        </span>
                      </div>
                    </td>

                    <td className="text-center">
                      <Link
                        to={`/employer/applications?job=${encodeURIComponent(job.title)}`}
                        className="badge bg-light text-dark border text-decoration-none px-2 py-1"
                        style={{ fontSize: '12px' }}
                      >
                        <strong>{appCountByJobId[String(job.id)] || 0}</strong> CV
                      </Link>
                    </td>

                    <td className="text-muted small text-nowrap">
                      <span className="d-inline-flex align-items-center gap-1">
                        <FaCalendarAlt size={11} className="text-muted" />
                        {job.deadline ? (job.deadline.includes('T') ? job.deadline.split('T')[0] : job.deadline) : 'Không giới hạn'}
                      </span>
                    </td>

                    <td className="text-nowrap">
                      {String(job.status || 'ACTIVE').toUpperCase() === 'PENDING' ? (
                        <span className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle px-2 py-1 fw-medium" style={{ fontSize: '11.5px' }}>
                          ● Chờ duyệt
                        </span>
                      ) : String(job.status || 'ACTIVE').toUpperCase() === 'REJECTED' ? (
                        <span className="badge bg-danger text-white px-2 py-1 fw-medium" style={{ fontSize: '11.5px' }}>
                          ● Bị từ chối
                        </span>
                      ) : String(job.status || 'ACTIVE').toUpperCase() === 'PAUSED' ? (
                        <span className="badge bg-secondary-subtle text-secondary border px-2 py-1 fw-medium" style={{ fontSize: '11.5px' }}>
                          ● Tạm ẩn
                        </span>
                      ) : (
                        <span className="badge bg-success-subtle text-success border border-success-subtle px-2 py-1 fw-medium" style={{ fontSize: '11.5px' }}>
                          ● Đang tuyển
                        </span>
                      )}
                    </td>

                    <td className="text-end pe-3 text-nowrap">
                      <div className="emp-action-group d-inline-flex gap-1">
                        <Link
                          to={`/jobs/${job.id}`}
                          state={{ from: '/employer/jobs' }}
                          className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1 px-2"
                          title="Xem trên cộng đồng"
                        >
                          <FaEye size={11} />
                        </Link>
                        <Link
                          to={`/employer/edit-job/${job.id}`}
                          state={{ from: '/employer/jobs' }}
                          className="btn btn-sm btn-brand-soft d-inline-flex align-items-center gap-1 px-2"
                          title={String(job.status || '').toUpperCase() === 'REJECTED' ? 'Sửa & gửi duyệt lại' : 'Chỉnh sửa nội dung tin'}
                        >
                          <FaEdit size={11} /> <span>{String(job.status || '').toUpperCase() === 'REJECTED' ? 'Sửa lại' : 'Sửa'}</span>
                        </Link>
                        {!['PENDING', 'REJECTED'].includes(String(job.status || 'ACTIVE').toUpperCase()) && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-warning text-dark d-inline-flex align-items-center gap-1 px-2"
                            disabled={togglingId === job.id}
                            onClick={() => handleTogglePause(job)}
                            title={String(job.status || 'ACTIVE').toUpperCase() === 'PAUSED' ? 'Mở tuyển lại' : 'Tạm ẩn tin này'}
                          >
                            <span>{String(job.status || 'ACTIVE').toUpperCase() === 'PAUSED' ? 'Mở' : 'Ẩn'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1 px-2"
                          onClick={() => handleRemoveJob(job.id, job.title)}
                          title="Gỡ tin này khỏi cộng đồng"
                        >
                          <FaTrash size={11} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}