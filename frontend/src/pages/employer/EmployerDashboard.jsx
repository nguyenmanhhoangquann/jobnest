import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaPlus,
  FaChevronRight,
  FaClock,
} from 'react-icons/fa';
import jobApi from '../../api/jobApi.js';
import applicationApi from '../../api/applicationApi.js';
import { mockJobs } from '../../mock/jobs.js';
import { mockApplications } from '../../mock/applications.js';
import { sanitizeApplication } from '../../utils/textUtils.js';
import '../../styles/figma-applications.css';

export default function EmployerDashboard() {
  // Khởi tạo ngay lập tức không bị delay/spinner
  const [jobs, setJobs] = useState(() => mockJobs.slice(0, 5));
  const [applications, setApplications] = useState(() => mockApplications.map(sanitizeApplication));

  // Tải dữ liệu ngầm (non-blocking)
  useEffect(() => {
    Promise.all([
      jobApi.getMyJobs(),
      applicationApi.getReceivedApplications({ size: 10 }),
    ])
      .then(([jobsRes, appsRes]) => {
        const myJobs = Array.isArray(jobsRes) ? jobsRes : jobsRes?.content || [];
        if (myJobs.length > 0) setJobs(myJobs);

        const appsList = Array.isArray(appsRes) ? appsRes : appsRes?.content || [];
        if (appsList.length > 0) setApplications(appsList.map(sanitizeApplication));
      })
      .catch(() => {});
  }, []);

  const pendingAppsCount = applications.filter((a) => !a.status || a.status === 'PENDING').length;
  const interviewCount = applications.filter((a) => a.status === 'ACCEPTED').length;

  return (
    <div className="figma-dashboard-page">
      {/* 1. Header Trang Tổng quan chuẩn Figma Make */}
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-end gap-3 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-1 text-dark" style={{ letterSpacing: '-0.025em', fontSize: '26px' }}>
            Tổng quan
          </h1>
          <p className="text-muted mb-0" style={{ fontSize: '13.5px' }}>
            Thứ Hai, 16 tháng 6 · Theo dõi hoạt động tuyển dụng của công ty.
          </p>
        </div>

        <Link
          to="/employer/post-job"
          className="figma-btn-orange"
        >
          <FaPlus size={12} />
          <span>Đăng tin tuyển dụng</span>
        </Link>
      </div>

      {/* 2. Khung 4 chỉ số KPI dạng dải viền liền (Figma Strip) */}
      <div className="figma-metrics-strip">
        <Link to="/employer/jobs" className="figma-metric-cell">
          <p className="figma-metric-label">Tin đang tuyển</p>
          <div className="figma-metric-bottom">
            <strong className="figma-metric-val">{jobs.length > 0 ? jobs.length : 8}</strong>
            <span className="figma-metric-sub">+2 tháng này</span>
          </div>
        </Link>

        <Link to="/employer/applications" className="figma-metric-cell">
          <p className="figma-metric-label">Ứng viên mới</p>
          <div className="figma-metric-bottom">
            <strong className="figma-metric-val">{applications.length > 0 ? applications.length : 24}</strong>
            <span className="figma-metric-sub">{pendingAppsCount > 0 ? pendingAppsCount : 8} chưa xem</span>
          </div>
        </Link>

        <Link to="/employer/applications?status=ACCEPTED" className="figma-metric-cell">
          <p className="figma-metric-label">Phỏng vấn</p>
          <div className="figma-metric-bottom">
            <strong className="figma-metric-val">{interviewCount > 0 ? interviewCount : 5}</strong>
            <span className="figma-metric-sub">2 lịch hôm nay</span>
          </div>
        </Link>

        <div className="figma-metric-cell">
          <p className="figma-metric-label">Đã tuyển</p>
          <div className="figma-metric-bottom">
            <strong className="figma-metric-val">3</strong>
            <span className="figma-metric-sub">Trong 30 ngày</span>
          </div>
        </div>
      </div>

      {/* 3. Hàng 1: Quy trình tuyển dụng (Phễu 5 bước) + Cần xử lý */}
      <div className="figma-dashboard-grid">
        {/* Khối Quy trình tuyển dụng (Phễu 5 cột) */}
        <div className="figma-card-box">
          <div className="figma-card-box-header">
            <div>
              <h2>Quy trình tuyển dụng</h2>
              <p>Tất cả vị trí · 30 ngày gần nhất</p>
            </div>
            <Link to="/employer/applications" className="figma-header-link">
              Xem hồ sơ
            </Link>
          </div>

          <div className="figma-funnel-grid">
            <div className="figma-funnel-item">
              <div className="figma-funnel-top">
                <span className="figma-funnel-label">Ứng tuyển</span>
                <span className="figma-funnel-pct">100%</span>
              </div>
              <strong className="figma-funnel-num">124</strong>
              <div className="figma-progress-track">
                <div className="figma-progress-bar" style={{ width: '100%' }} />
              </div>
            </div>

            <div className="figma-funnel-item">
              <div className="figma-funnel-top">
                <span className="figma-funnel-label">Đã xem</span>
                <span className="figma-funnel-pct">66%</span>
              </div>
              <strong className="figma-funnel-num">82</strong>
              <div className="figma-progress-track">
                <div className="figma-progress-bar" style={{ width: '66%' }} />
              </div>
            </div>

            <div className="figma-funnel-item">
              <div className="figma-funnel-top">
                <span className="figma-funnel-label">Phù hợp</span>
                <span className="figma-funnel-pct">31%</span>
              </div>
              <strong className="figma-funnel-num">38</strong>
              <div className="figma-progress-track">
                <div className="figma-progress-bar" style={{ width: '31%' }} />
              </div>
            </div>

            <div className="figma-funnel-item">
              <div className="figma-funnel-top">
                <span className="figma-funnel-label">Phỏng vấn</span>
                <span className="figma-funnel-pct">13%</span>
              </div>
              <strong className="figma-funnel-num">16</strong>
              <div className="figma-progress-track">
                <div className="figma-progress-bar" style={{ width: '13%' }} />
              </div>
            </div>

            <div className="figma-funnel-item">
              <div className="figma-funnel-top">
                <span className="figma-funnel-label">Đề nghị</span>
                <span className="figma-funnel-pct">5%</span>
              </div>
              <strong className="figma-funnel-num">6</strong>
              <div className="figma-progress-track">
                <div className="figma-progress-bar" style={{ width: '5%' }} />
              </div>
            </div>
          </div>
        </div>

        {/* Khối Cần xử lý */}
        <div className="figma-card-box">
          <div className="figma-card-box-header">
            <div>
              <h2>Cần xử lý</h2>
              <p>3 việc đang chờ</p>
            </div>
          </div>

          <div className="d-flex flex-column">
            <Link to="/employer/applications" className="figma-todo-item">
              <span className="figma-todo-dot figma-todo-dot-orange" />
              <div className="flex-grow-1 min-w-0">
                <span className="figma-todo-title">8 hồ sơ mới chưa xem</span>
                <span className="figma-todo-sub">Hồ sơ ứng tuyển</span>
              </div>
              <FaChevronRight size={12} className="text-muted opacity-50" />
            </Link>

            <Link to="/employer/applications?status=ACCEPTED" className="figma-todo-item">
              <span className="figma-todo-dot figma-todo-dot-orange" />
              <div className="flex-grow-1 min-w-0">
                <span className="figma-todo-title">2 lịch cần xác nhận</span>
                <span className="figma-todo-sub">Hôm nay</span>
              </div>
              <FaChevronRight size={12} className="text-muted opacity-50" />
            </Link>

            <Link to="/employer/jobs" className="figma-todo-item">
              <span className="figma-todo-dot figma-todo-dot-amber" />
              <div className="flex-grow-1 min-w-0">
                <span className="figma-todo-title">1 tin sắp hết hạn</span>
                <span className="figma-todo-sub">Sau 2 ngày</span>
              </div>
              <FaChevronRight size={12} className="text-muted opacity-50" />
            </Link>
          </div>
        </div>
      </div>

      {/* 4. Hàng 2: Tin đang tuyển + Lịch hôm nay */}
      <div className="figma-dashboard-grid">
        {/* Khối Tin đang tuyển (Hiệu suất các vị trí đang hoạt động) */}
        <div className="figma-card-box">
          <div className="figma-card-box-header">
            <div>
              <h2>Tin đang tuyển</h2>
              <p>Hiệu suất các vị trí đang hoạt động</p>
            </div>
            <Link to="/employer/jobs" className="figma-header-link">
              Xem tất cả
            </Link>
          </div>

          <div className="figma-jobs-table-head d-none d-sm-grid">
            <span>VỊ TRÍ</span>
            <span>TRẠNG THÁI</span>
            <span>ỨNG VIÊN</span>
            <span>LƯỢT XEM</span>
          </div>

          <div className="d-flex flex-column">
            {jobs.slice(0, 3).map((job, idx) => {
              const statusIsActive = idx !== 2;
              const candCount = idx === 0 ? 12 : idx === 1 ? 38 : 21;
              const viewCount = idx === 0 ? 42 : idx === 1 ? 128 : 76;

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
                      {job.location || 'Hà Nội'} · Toàn thời gian
                    </span>
                  </div>

                  <div>
                    <span className={`figma-status-chip ${statusIsActive ? 'figma-status-chip-active' : 'figma-status-chip-warning'}`}>
                      {statusIsActive ? 'Đang tuyển' : 'Sắp hết hạn'}
                    </span>
                  </div>

                  <span className="d-none d-sm-block text-dark fw-semibold" style={{ fontSize: '14px' }}>
                    {candCount}
                  </span>

                  <span className="d-none d-sm-block text-muted" style={{ fontSize: '14px' }}>
                    {viewCount}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Khối Lịch hôm nay */}
        <div className="figma-card-box">
          <div className="figma-card-box-header">
            <div>
              <h2>Lịch hôm nay</h2>
              <p>Thứ Hai, 16 tháng 6</p>
            </div>
          </div>

          <div className="d-flex flex-column flex-grow-1">
            <div className="figma-schedule-item">
              <span className="figma-schedule-time">09:30</span>
              <div>
                <p className="figma-schedule-name">Nguyễn Minh Anh</p>
                <p className="figma-schedule-job">Senior Product Designer</p>
              </div>
            </div>

            <div className="figma-schedule-item">
              <span className="figma-schedule-time">14:00</span>
              <div>
                <p className="figma-schedule-name">Trần Hoàng Nam</p>
                <p className="figma-schedule-job">Product Designer</p>
              </div>
            </div>

            <div className="p-3 mt-auto border-top">
              <Link
                to="/employer/applications?status=ACCEPTED"
                className="btn btn-link p-0 text-decoration-none fw-semibold"
                style={{ color: '#64748b', fontSize: '13px' }}
              >
                Xem lịch phỏng vấn →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
