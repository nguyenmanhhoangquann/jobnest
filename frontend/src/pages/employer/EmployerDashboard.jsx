import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FaPlus,
  FaChevronRight,
} from 'react-icons/fa';
import jobApi from '../../api/jobApi.js';
import applicationApi from '../../api/applicationApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { sanitizeApplication, formatInterviewTime, formatDateVN, formatLiveClockVN } from '../../utils/textUtils.js';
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
  const isAdmin = user?.role === 'ADMIN';
  const initialCache = useMemo(() => readDashboardCache(userId), [userId]);
  const [jobs, setJobs] = useState(() => initialCache?.jobs || []);
  const [applications, setApplications] = useState(() => initialCache?.applications || []);
  const [loadingJobs, setLoadingJobs] = useState(!initialCache);
  const [loadingApps, setLoadingApps] = useState(!initialCache);
  const [activeDetailTab, setActiveDetailTab] = useState('jobs');
  const [nowTick, setNowTick] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNowTick(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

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
  const interviewOnlyCount = applications.filter((a) => a.status === 'INTERVIEW').length;
  const acceptedCount = applications.filter((a) => a.status === 'ACCEPTED').length;
  const interviewCount = interviewOnlyCount + acceptedCount;
  const rejectedCount = applications.filter((a) => a.status === 'REJECTED').length;
  const reviewedTotal = totalApps - pendingAppsCount;

  const pct = (n) => (totalApps > 0 ? Math.round((n / totalApps) * 100) : 0);
  const todayLabel = useMemo(() => formatLiveClockVN(nowTick), [nowTick]);

  const appCountByJobId = useMemo(() => {
    const map = new Map();
    applications.forEach((a) => {
      const key = String(a.jobId || '');
      if (key) map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  }, [applications]);

  // Admin: tách số hồ sơ phỏng vấn theo từng công ty
  const interviewByCompany = useMemo(() => {
    const map = new Map();
    applications
      .filter((a) => a.status === 'INTERVIEW')
      .forEach((a) => {
        const k = a.companyName || 'Chưa rõ công ty';
        map.set(k, (map.get(k) || 0) + 1);
      });
    return Array.from(map.entries()).sort((x, y) => y[1] - x[1]);
  }, [applications]);

  const acceptedApps = useMemo(
    () =>
      applications
        .filter((a) => a.status === 'INTERVIEW' || a.status === 'ACCEPTED')
        .sort((a, b) => {
          // Lịch phỏng vấn sắp tới lên đầu
          const ta = a.interviewAt ? new Date(a.interviewAt).getTime() : Infinity;
          const tb = b.interviewAt ? new Date(b.interviewAt).getTime() : Infinity;
          return ta - tb;
        })
        .slice(0, isAdmin ? 8 : 3),
    [applications, isAdmin]
  );

  const donutBackground = useMemo(() => {
    if (totalApps <= 0) return '#e4e2e0';
    const p1 = Math.round((pendingAppsCount / totalApps) * 100);
    const p2 = p1 + Math.round((viewedAppsCount / totalApps) * 100);
    const p3 = p2 + Math.round((interviewCount / totalApps) * 100);
    return `conic-gradient(#ea580c 0% ${p1}%, #f59e0b ${p1}% ${p2}%, #15803d ${p2}% ${p3}%, #94a3b8 ${p3}% 100%)`;
  }, [totalApps, pendingAppsCount, viewedAppsCount, interviewCount]);

  return (
    <div>
      {/* 1. Indeed-style Heading & Primary Underline Tabs */}
      <div className="ind-page-head">
        <h1 className="ind-page-title">Tổng quan tuyển dụng</h1>
        <Link to="/employer/post-job" className="ind-btn ind-btn-primary">
          <FaPlus size={11} />
          <span>Đăng tin mới</span>
        </Link>
      </div>

      {/* 2. Analytics Snapshot Box (Indeed Analytics Pattern: Donut + Borderless 2x2 Cluster) */}
      <div className="ind-analytics-box">
        <div className="ind-analytics-head">
          <div>
            <h2 className="ind-panel-title" style={{ fontSize: '16px' }}>Tổng quan hiệu suất tuyển dụng</h2>
            <p className="ind-panel-sub">{todayLabel} · Dữ liệu đồng bộ trực tiếp từ hệ thống</p>
          </div>
          <Link to="/employer/applications" className="ind-text-link">
            Xem toàn bộ hồ sơ →
          </Link>
        </div>

        <div className="ind-snapshot-layout">
          <div className="ind-donut-wrap" style={{ background: donutBackground }}>
            <div className="ind-donut-hole">
              <strong>{loadingApps ? '—' : totalApps}</strong>
              <span>Hồ sơ nhận</span>
            </div>
          </div>

          <div className="ind-stat-cluster">
            <Link to="/employer/jobs" className="ind-stat-item">
              <span className="ind-stat-label">
                <span className="ind-dot is-orange" />
                <span>Tin đang tuyển</span>
              </span>
              <span className="ind-stat-num">{loadingJobs ? '—' : activeJobsCount}</span>
              <span className="ind-stat-sub">Trên tổng {jobs.length} vị trí đã đăng</span>
            </Link>

            <Link to="/employer/applications" className="ind-stat-item">
              <span className="ind-stat-label">
                <span className="ind-dot is-amber" />
                <span>Hồ sơ chờ xử lý</span>
              </span>
              <span className="ind-stat-num">{loadingApps ? '—' : pendingAppsCount}</span>
              <span className="ind-stat-sub">{viewedAppsCount} hồ sơ đã xem trước</span>
            </Link>

            <Link to="/employer/applications?status=INTERVIEW" className="ind-stat-item">
              <span className="ind-stat-label">
                <span className="ind-dot is-green" />
                <span>Phỏng vấn &amp; Phù hợp</span>
              </span>
              <span className="ind-stat-num">{loadingApps ? '—' : interviewCount}</span>
              <span className="ind-stat-sub">
                {interviewOnlyCount} phỏng vấn · {acceptedCount} phù hợp
                {isAdmin && interviewByCompany.length > 0 && ` · ${interviewByCompany.length} công ty`}
              </span>
            </Link>

            <Link to="/employer/applications" className="ind-stat-item">
              <span className="ind-stat-label">
                <span className="ind-dot is-gray" />
                <span>Tỷ lệ phản hồi</span>
              </span>
              <span className="ind-stat-num">{loadingApps ? '—' : `${pct(reviewedTotal)}%`}</span>
              <span className="ind-stat-sub">Đã xử lý {reviewedTotal}/{totalApps} hồ sơ</span>
            </Link>
          </div>
        </div>

        {/* Admin: phỏng vấn tách theo công ty */}
        {isAdmin && interviewByCompany.length > 0 && (
          <div className="pt-3 mt-3 border-top d-flex flex-wrap align-items-center gap-2" style={{ fontSize: '12.5px' }}>
            <span className="fw-bold text-secondary me-1">Phỏng vấn theo công ty:</span>
            {interviewByCompany.map(([name, n]) => (
              <Link
                key={name}
                to={`/employer/applications?status=INTERVIEW&company=${encodeURIComponent(name)}`}
                className="text-decoration-none"
                style={{
                  border: '1px solid #e4e2e0',
                  borderRadius: '999px',
                  padding: '3px 10px',
                  color: '#2d2d2d',
                  fontWeight: 600,
                  background: '#fff',
                }}
              >
                {name} · <span style={{ color: '#c2410c' }}>{n}</span>
              </Link>
            ))}
          </div>
        )}

        {/* Compact 5-Stage Pipeline Bar inside the same container */}
        <div className="pt-4 mt-4 border-top">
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
                <span className="figma-funnel-pct">{pct(interviewOnlyCount)}%</span>
              </div>
              <strong className="figma-funnel-num">{loadingApps ? '—' : interviewOnlyCount}</strong>
              <div className="figma-progress-track">
                <div className="figma-progress-bar" style={{ width: `${pct(interviewOnlyCount)}%` }} />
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
      </div>

      {/* 3. Single Tabbed Workspace Box (Indeed ROI-style inline underline tabs) */}
      <div className="ind-analytics-box">
        <div className="ind-inline-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeDetailTab === 'jobs'}
            className={`ind-inline-tab ${activeDetailTab === 'jobs' ? 'active' : ''}`}
            onClick={() => setActiveDetailTab('jobs')}
          >
            Tin tuyển dụng · {jobs.length}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDetailTab === 'candidates'}
            className={`ind-inline-tab ${activeDetailTab === 'candidates' ? 'active' : ''}`}
            onClick={() => setActiveDetailTab('candidates')}
          >
            Ứng viên phù hợp · {acceptedApps.length}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeDetailTab === 'todo'}
            className={`ind-inline-tab ${activeDetailTab === 'todo' ? 'active' : ''}`}
            onClick={() => setActiveDetailTab('todo')}
          >
            Cần xử lý · {pendingAppsCount}
          </button>
        </div>

        {activeDetailTab === 'jobs' && (
          <div>
            {jobs.length === 0 ? (
              <div className="py-4 text-center text-muted small">
                {loadingJobs ? 'Đang tải danh sách tin tuyển dụng...' : 'Chưa có tin tuyển dụng nào đang mở.'}
              </div>
            ) : (
              <div className="ind-table-wrap">
                <table className="ind-table">
                  <thead>
                    <tr>
                      <th>Vị trí</th>
                      <th>Trạng thái</th>
                      <th>Ứng viên</th>
                      <th className="text-end">Hạn nộp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobs.slice(0, 5).map((job, idx) => {
                      const candCount = appCountByJobId.get(String(job.id)) || 0;
                      const deadlineStr = job.deadline ? formatDateVN(job.deadline, 'Đang mở') : 'Đang mở';
                      const st = String(job.status || 'ACTIVE').toUpperCase();
                      const dotClass =
                        st === 'PENDING' ? 'is-amber' : st === 'REJECTED' ? 'is-red' : st === 'PAUSED' ? 'is-gray' : 'is-green';
                      const stLabel =
                        st === 'PENDING' ? 'Chờ duyệt' : st === 'REJECTED' ? 'Từ chối' : st === 'PAUSED' ? 'Tạm ẩn' : 'Đang tuyển';

                      return (
                        <tr key={job.id || idx}>
                          <td>
                            <Link to={`/jobs/${job.id}`} target="_blank" className="ind-table-link">
                              {job.title}
                            </Link>
                            <div className="text-muted small">
                              {job.location || 'Hà Nội'} · {job.salaryText || 'Thỏa thuận'}
                            </div>
                          </td>
                          <td>
                            <span className="ind-status-pill">
                              <span className={`ind-dot ${dotClass}`} />
                              <span>{stLabel}</span>
                            </span>
                          </td>
                          <td className="fw-semibold">{candCount} hồ sơ</td>
                          <td className="text-end text-muted small">{deadlineStr}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="pt-3 mt-2 border-top d-flex justify-content-end">
              <Link to="/employer/jobs" className="ind-text-link">
                Xem tất cả tin →
              </Link>
            </div>
          </div>
        )}

        {activeDetailTab === 'candidates' && (
          <div>
            {acceptedApps.length === 0 ? (
              <div className="py-4 text-center text-muted small">
                {loadingApps ? 'Đang tải danh sách ứng viên...' : 'Chưa có ứng viên nào được duyệt phỏng vấn.'}
              </div>
            ) : (
              <div>
                {acceptedApps.map((app) => (
                  <div key={app.id} className="figma-schedule-item">
                    <span className="figma-schedule-time" style={{ color: '#ea580c' }}>
                      {app.status === 'ACCEPTED' ? 'Phù hợp' : app.interviewAt ? formatInterviewTime(app.interviewAt).split(' · ')[0] : 'PV'}
                    </span>
                    <div className="min-w-0">
                      <p className="figma-schedule-name text-truncate">{app.candidate?.fullName || 'Ứng viên'}</p>
                      <p className="figma-schedule-job text-truncate">
                        {app.jobTitle}
                        {isAdmin && app.companyName ? ` · ${app.companyName}` : ''}
                        {app.status === 'INTERVIEW' && app.interviewAt
                          ? ` · ${formatInterviewTime(app.interviewAt).split(' · ')[1]}`
                          : app.status === 'INTERVIEW'
                          ? ' · Chưa có lịch'
                          : ''}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="pt-3 mt-2 border-top d-flex justify-content-end">
              <Link to="/employer/applications?status=INTERVIEW" className="ind-text-link">
                Xem danh sách hồ sơ →
              </Link>
            </div>
          </div>
        )}

        {activeDetailTab === 'todo' && (
          <div className="d-flex flex-column">
            <Link to="/employer/applications" className="figma-todo-item">
              <span className="figma-todo-dot figma-todo-dot-orange" />
              <div className="flex-grow-1 min-w-0">
                <span className="figma-todo-title">{pendingAppsCount} hồ sơ mới chưa xử lý</span>
                <span className="figma-todo-sub">Hồ sơ ứng tuyển</span>
              </div>
              <FaChevronRight size={12} className="text-muted opacity-50" />
            </Link>

            <Link to="/employer/applications?status=INTERVIEW" className="figma-todo-item">
              <span className="figma-todo-dot figma-todo-dot-orange" />
              <div className="flex-grow-1 min-w-0">
                <span className="figma-todo-title">{interviewCount} ứng viên đã duyệt phỏng vấn / phù hợp</span>
                <span className="figma-todo-sub">Theo dõi lịch phỏng vấn</span>
              </div>
              <FaChevronRight size={12} className="text-muted opacity-50" />
            </Link>

            <Link to="/employer/jobs" className="figma-todo-item">
              <span className="figma-todo-dot figma-todo-dot-amber" />
              <div className="flex-grow-1 min-w-0">
                <span className="figma-todo-title">{jobs.length} tin tuyển dụng đang quản lý</span>
                <span className="figma-todo-sub">Quản lý tin đã đăng</span>
              </div>
              <FaChevronRight size={12} className="text-muted opacity-50" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
