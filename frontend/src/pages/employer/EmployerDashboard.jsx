import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FaPlus,
  FaChevronRight,
} from 'react-icons/fa';
import jobApi from '../../api/jobApi.js';
import applicationApi from '../../api/applicationApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { sanitizeApplication } from '../../utils/textUtils.js';
import '../../styles/figma-applications.css';

function getDashCacheKey(userId) {
  return `jn_employer_dashboard_v2_${userId || 'guest'}`;
}

function readDashboardCache(userId) {
  try {
    const raw = localStorage.getItem(getDashCacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.jobs) && Array.isArray(parsed.applications)) {
      return parsed;
    }
  } catch {}
  return null;
}

function writeDashboardCache(userId, partial) {
  try {
    const prev = readDashboardCache(userId) || { jobs: [], applications: [] };
    localStorage.setItem(getDashCacheKey(userId), JSON.stringify({ ...prev, ...partial, updatedAt: Date.now() }));
  } catch {}
}

function formatVietnameseToday() {
  const now = new Date();
  const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  return `${weekdays[now.getDay()]}, ngày ${now.getDate()} tháng ${now.getMonth() + 1}`;
}

export default function EmployerDashboard() {
  const { user } = useAuth();
  const userId = user?.id;
  const initialCache = useMemo(() => readDashboardCache(userId), [userId]);
  const [jobs, setJobs] = useState(() => initialCache?.jobs || []);
  const [applications, setApplications] = useState(() => initialCache?.applications || []);
  const [loadingJobs, setLoadingJobs] = useState(!initialCache);
  const [loadingApps, setLoadingApps] = useState(!initialCache);

  // Tải song song độc lập từng nguồn (không block lẫn nhau) + cập nhật cache theo user.id
  useEffect(() => {
    let active = true;
    const cached = readDashboardCache(userId);
    if (cached) {
      setJobs(cached.jobs);
      setApplications(cached.applications);
      setLoadingJobs(false);
      setLoadingApps(false);
    } else {
      setJobs([]);
      setApplications([]);
      setLoadingJobs(true);
      setLoadingApps(true);
    }

    jobApi
      .getMyJobs()
      .then((jobsRes) => {
        if (!active) return;
        const myJobs = Array.isArray(jobsRes) ? jobsRes : jobsRes?.content || [];
        setJobs(myJobs);
        writeDashboardCache(userId, { jobs: myJobs });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingJobs(false);
      });

    applicationApi
      .getReceivedApplications({ size: 200 })
      .then((appsRes) => {
        if (!active) return;
        const appsList = Array.isArray(appsRes) ? appsRes : appsRes?.content || [];
        const sanitized = appsList.map(sanitizeApplication);
        setApplications(sanitized);
        writeDashboardCache(userId, { applications: sanitized });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingApps(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  const activeJobsCount = useMemo(
    () => jobs.filter((j) => !j.status || String(j.status).toUpperCase() === 'ACTIVE').length,
    [jobs]
  );

  const totalApps = applications.length;
  const pendingAppsCount = applications.filter((a) => !a.status || a.status === 'PENDING').length;
  const viewedAppsCount = applications.filter((a) => a.status === 'VIEWED' || a.status === 'REVIEWED').length;
  const interviewCount = applications.filter((a) => a.status === 'INTERVIEW' || a.status === 'ACCEPTED').length;
  const rejectedCount = applications.filter((a) => a.status === 'REJECTED').length;
  const reviewedTotal = totalApps - pendingAppsCount;

  const pct = (n) => (totalApps > 0 ? Math.round((n / totalApps) * 100) : 0);
  const todayLabel = useMemo(() => formatVietnameseToday(), []);

  const appCountByJobId = useMemo(() => {
    const map = new Map();
    applications.forEach((a) => {
      const key = String(a.jobId || '');
      if (key) map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [applications]);

  const acceptedApps = useMemo(
    () => applications.filter((a) => a.status === 'INTERVIEW' || a.status === 'ACCEPTED').slice(0, 3),
    [applications]
  );

  return (
    <div>
      {/* 1. Indeed-style Heading & Primary Underline Tabs */}
      <div className="ind-page-head">
        <h1 className="ind-page-title">Tổng quan tuyển dụng</h1>
        <Link to="/employer/post-job" className="ind-action-link">
          <FaPlus size={11} />
          <span>Đăng tin mới</span>
        </Link>
      </div>

      <div className="ind-primary-tabs">
        <span className="ind-primary-tab active">Tổng quan tuyển dụng</span>
        <Link to="/employer/jobs" className="ind-primary-tab">
          Tin tuyển dụng
        </Link>
        <Link to="/employer/applications" className="ind-primary-tab">
          Quản lý ứng viên
        </Link>
        <Link to="/employer/company-profile" className="ind-primary-tab">
          Hồ sơ công ty
        </Link>
      </div>

      {/* 2. Flat Hairline 4-Metric Strip (No bulky cards) */}
      <div className="ind-metrics-strip">
        <Link to="/employer/jobs" className="ind-metric-box">
          <div className="ind-metric-top">
            <span>Tin đang tuyển</span>
            <span className="ind-metric-pill is-accent">
              {loadingJobs ? '...' : `${jobs.length} tổng`}
            </span>
          </div>
          <div className="ind-metric-val">{loadingJobs ? '—' : activeJobsCount}</div>
          <div className="ind-metric-sub">Vị trí đang hiển thị công khai</div>
        </Link>

        <Link to="/employer/applications" className="ind-metric-box">
          <div className="ind-metric-top">
            <span>Hồ sơ đã nhận</span>
            <span className="ind-metric-pill is-accent">
              {loadingApps ? '...' : `${pendingAppsCount} mới`}
            </span>
          </div>
          <div className="ind-metric-val">{loadingApps ? '—' : totalApps}</div>
          <div className="ind-metric-sub">{pendingAppsCount} hồ sơ đang chờ xem</div>
        </Link>

        <Link to="/employer/applications?status=INTERVIEW" className="ind-metric-box">
          <div className="ind-metric-top">
            <span>Phỏng vấn / Phù hợp</span>
            <span className="ind-metric-pill is-green">{pct(interviewCount)}%</span>
          </div>
          <div className="ind-metric-val">{loadingApps ? '—' : interviewCount}</div>
          <div className="ind-metric-sub">Ứng viên đã duyệt / mời phỏng vấn</div>
        </Link>

        <Link to="/employer/applications" className="ind-metric-box">
          <div className="ind-metric-top">
            <span>Tỷ lệ phản hồi</span>
            <span className="ind-metric-pill">{reviewedTotal}/{totalApps}</span>
          </div>
          <div className="ind-metric-val">{loadingApps ? '—' : `${pct(reviewedTotal)}%`}</div>
          <div className="ind-metric-sub">Hồ sơ đã được xử lý</div>
        </Link>
      </div>

      {/* 3. Hàng 1: Quy trình tuyển dụng + Cần xử lý */}
      <div className="figma-dashboard-grid">
        <div className="figma-card-box">
          <div className="figma-card-box-header">
            <div>
              <h2>Quy trình tuyển dụng</h2>
              <p>Số liệu thực tế từ hệ thống</p>
            </div>
            <Link to="/employer/applications" className="figma-header-link">
              Xem hồ sơ
            </Link>
          </div>

          <div className="figma-funnel-grid">
            <div className="figma-funnel-item">
              <div className="figma-funnel-top">
                <span className="figma-funnel-label">Ứng tuyển</span>
                <span className="figma-funnel-pct">{totalApps > 0 ? '100%' : '0%'}</span>
              </div>
              <strong className="figma-funnel-num">{loadingApps ? '—' : totalApps}</strong>
              <div className="figma-progress-track">
                <div className="figma-progress-bar" style={{ width: totalApps > 0 ? '100%' : '0%' }} />
              </div>
            </div>

            <div className="figma-funnel-item">
              <div className="figma-funnel-top">
                <span className="figma-funnel-label">Chờ xử lý</span>
                <span className="figma-funnel-pct">{pct(pendingAppsCount)}%</span>
              </div>
              <strong className="figma-funnel-num">{loadingApps ? '—' : pendingAppsCount}</strong>
              <div className="figma-progress-track">
                <div className="figma-progress-bar" style={{ width: `${pct(pendingAppsCount)}%` }} />
              </div>
            </div>

            <div className="figma-funnel-item">
              <div className="figma-funnel-top">
                <span className="figma-funnel-label">Đã xem</span>
                <span className="figma-funnel-pct">{pct(viewedAppsCount)}%</span>
              </div>
              <strong className="figma-funnel-num">{loadingApps ? '—' : viewedAppsCount}</strong>
              <div className="figma-progress-track">
                <div className="figma-progress-bar" style={{ width: `${pct(viewedAppsCount)}%` }} />
              </div>
            </div>

            <div className="figma-funnel-item">
              <div className="figma-funnel-top">
                <span className="figma-funnel-label">Phỏng vấn</span>
                <span className="figma-funnel-pct">{pct(interviewCount)}%</span>
              </div>
              <strong className="figma-funnel-num">{loadingApps ? '—' : interviewCount}</strong>
              <div className="figma-progress-track">
                <div className="figma-progress-bar" style={{ width: `${pct(interviewCount)}%` }} />
              </div>
            </div>

            <div className="figma-funnel-item">
              <div className="figma-funnel-top">
                <span className="figma-funnel-label">Từ chối</span>
                <span className="figma-funnel-pct">{pct(rejectedCount)}%</span>
              </div>
              <strong className="figma-funnel-num">{loadingApps ? '—' : rejectedCount}</strong>
              <div className="figma-progress-track">
                <div className="figma-progress-bar" style={{ width: `${pct(rejectedCount)}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Khối Cần xử lý */}
        <div className="figma-card-box">
          <div className="figma-card-box-header">
            <div>
              <h2>Cần xử lý</h2>
              <p>{pendingAppsCount > 0 ? `${pendingAppsCount} hồ sơ đang chờ duyệt` : 'Mọi hồ sơ đã được cập nhật'}</p>
            </div>
          </div>

          <div className="d-flex flex-column">
            <Link to="/employer/applications" className="figma-todo-item">
              <span className="figma-todo-dot figma-todo-dot-orange" />
              <div className="flex-grow-1 min-w-0">
                <span className="figma-todo-title">{pendingAppsCount} hồ sơ mới chưa xử lý</span>
                <span className="figma-todo-sub">Hồ sơ ứng tuyển</span>
              </div>
              <FaChevronRight size={12} className="text-muted opacity-50" />
            </Link>

            <Link to="/employer/applications?status=ACCEPTED" className="figma-todo-item">
              <span className="figma-todo-dot figma-todo-dot-orange" />
              <div className="flex-grow-1 min-w-0">
                <span className="figma-todo-title">{interviewCount} ứng viên đã duyệt phỏng vấn</span>
                <span className="figma-todo-sub">Theo dõi lịch phỏng vấn</span>
              </div>
              <FaChevronRight size={12} className="text-muted opacity-50" />
            </Link>

            <Link to="/employer/jobs" className="figma-todo-item">
              <span className="figma-todo-dot figma-todo-dot-amber" />
              <div className="flex-grow-1 min-w-0">
                <span className="figma-todo-title">{jobs.length} tin tuyển dụng đang mở</span>
                <span className="figma-todo-sub">Quản lý tin đã đăng</span>
              </div>
              <FaChevronRight size={12} className="text-muted opacity-50" />
            </Link>
          </div>
        </div>
      </div>

      {/* 4. Hàng 2: Tin đang tuyển + Ứng viên đã duyệt phỏng vấn */}
      <div className="figma-dashboard-grid">
        <div className="figma-card-box">
          <div className="figma-card-box-header">
            <div>
              <h2>Tin đang tuyển</h2>
              <p>Các vị trí đang hoạt động trên hệ thống</p>
            </div>
            <Link to="/employer/jobs" className="figma-header-link">
              Xem tất cả
            </Link>
          </div>

          <div className="figma-jobs-table-head d-none d-sm-grid">
            <span>VỊ TRÍ</span>
            <span>TRẠNG THÁI</span>
            <span>ỨNG VIÊN</span>
            <span>HẠN NỘP</span>
          </div>

          <div className="d-flex flex-column">
            {jobs.length === 0 ? (
              <div className="p-4 text-center text-muted small">
                {loadingJobs ? 'Đang tải danh sách tin tuyển dụng...' : 'Chưa có tin tuyển dụng nào đang mở.'}
              </div>
            ) : (
              jobs.slice(0, 5).map((job, idx) => {
                const candCount = appCountByJobId.get(String(job.id)) || 0;
                const deadlineStr = job.deadline ? String(job.deadline).split('T')[0] : 'Đang mở';

                return (
                  <Link
                    key={job.id || idx}
                    to={`/jobs/${job.id}`}
                    target="_blank"
                    className="figma-job-row-item"
                  >
                    <div className="min-w-0">
                      <strong className="d-block text-dark text-truncate" style={{ fontSize: '14px' }}>
                        {job.title}
                      </strong>
                      <span className="text-muted" style={{ fontSize: '12px' }}>
                        {job.location || 'Hà Nội'} · {job.salaryText || 'Thỏa thuận'}
                      </span>
                    </div>

                    <div>
                      {String(job.status || 'ACTIVE').toUpperCase() === 'PENDING' ? (
                        <span className="figma-status-chip" style={{ background: '#fef3c7', color: '#92400e' }}>
                          Chờ duyệt
                        </span>
                      ) : String(job.status || 'ACTIVE').toUpperCase() === 'REJECTED' ? (
                        <span className="figma-status-chip" style={{ background: '#fee2e2', color: '#b91c1c' }}>
                          Từ chối
                        </span>
                      ) : String(job.status || 'ACTIVE').toUpperCase() === 'PAUSED' ? (
                        <span className="figma-status-chip" style={{ background: '#f1f5f9', color: '#475569' }}>
                          Tạm ẩn
                        </span>
                      ) : (
                        <span className="figma-status-chip figma-status-chip-active">
                          Đang tuyển
                        </span>
                      )}
                    </div>

                    <span className="d-none d-sm-block text-dark fw-semibold" style={{ fontSize: '14px' }}>
                      {candCount}
                    </span>

                    <span className="d-none d-sm-block text-muted" style={{ fontSize: '13px' }}>
                      {deadlineStr}
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        {/* Khối Ứng viên đã duyệt phỏng vấn */}
        <div className="figma-card-box">
          <div className="figma-card-box-header">
            <div>
              <h2>Ứng viên phù hợp</h2>
              <p>{todayLabel}</p>
            </div>
          </div>

          <div className="d-flex flex-column flex-grow-1">
            {acceptedApps.length === 0 ? (
              <div className="p-4 text-center text-muted small">
                {loadingApps ? 'Đang tải danh sách ứng viên...' : 'Chưa có ứng viên nào được duyệt phỏng vấn.'}
              </div>
            ) : (
              acceptedApps.map((app) => (
                <div key={app.id} className="figma-schedule-item">
                  <span className="figma-schedule-time" style={{ color: '#ea580c' }}>
                    {app.aiScore ? `${app.aiScore}%` : 'PV'}
                  </span>
                  <div className="min-w-0">
                    <p className="figma-schedule-name text-truncate">{app.candidate?.fullName || 'Ứng viên'}</p>
                    <p className="figma-schedule-job text-truncate">{app.jobTitle}</p>
                  </div>
                </div>
              ))
            )}

            <div className="p-3 mt-auto border-top">
              <Link
                to="/employer/applications?status=ACCEPTED"
                className="btn btn-link p-0 text-decoration-none fw-semibold"
                style={{ color: '#ea580c', fontSize: '13px' }}
              >
                Xem danh sách hồ sơ →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
