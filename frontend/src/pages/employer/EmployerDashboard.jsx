import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaFileAlt,
  FaBriefcase,
  FaEye,
  FaPlus,
  FaCheckCircle,
  FaArrowRight,
  FaBuilding,
  FaMapMarkerAlt,
  FaUserCheck,
  FaEdit,
  FaUsers,
} from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext.jsx';
import jobApi from '../../api/jobApi.js';
import applicationApi from '../../api/applicationApi.js';
import StatusBadge from '../../components/common/StatusBadge.jsx';
import { Spinner } from '../../components/common/Loading.jsx';
import '../../styles/figma-applications.css';

export default function EmployerDashboard() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const timeoutFallback = new Promise((resolve) => setTimeout(() => resolve('TIMEOUT'), 1800));

    Promise.race([
      Promise.all([
        jobApi.getMyJobs(),
        applicationApi.getReceivedApplications({ size: 10 }),
      ]),
      timeoutFallback,
    ])
      .then((res) => {
        if (!active) return;
        if (res === 'TIMEOUT') {
          setLoading(false);
          return;
        }
        const [jobsRes, appsRes] = res;
        const myJobs = Array.isArray(jobsRes) ? jobsRes : jobsRes?.content || [];
        setJobs(myJobs);
        const appsList = Array.isArray(appsRes) ? appsRes : appsRes?.content || [];
        setApplications(appsList);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const pendingAppsCount = applications.filter((a) => a.status === 'PENDING' || a.status === 'VIEWED' || !a.status).length;
  const acceptedAppsCount = applications.filter((a) => a.status === 'ACCEPTED').length;

  const getAvatarTheme = (id) => {
    const themes = [
      { bg: '#fff7ed', color: '#c2410c' },
      { bg: '#fef3c7', color: '#b45309' },
      { bg: '#f1f5f9', color: '#334155' },
      { bg: '#ecfdf5', color: '#047857' },
      { bg: '#f8fafc', color: '#ea580c' },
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

  if (loading) {
    return (
      <div className="figma-app-workspace employer-dashboard">
        <div className="text-center py-5">
          <Spinner size="lg" className="my-4 text-warning" />
          <p className="text-muted">Đang tải dữ liệu tuyển dụng...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="figma-app-workspace employer-dashboard">
      {/* 1. Header Trang chuẩn B2B ATS tối ưu, gọn gàng */}
      <div className="mb-4">
        <div className="small text-muted mb-2 d-flex align-items-center gap-2" style={{ fontSize: '13px' }}>
          <span>Tuyển dụng</span>
          <span>›</span>
          <span className="text-secondary fw-medium">Tổng quan</span>
        </div>

        <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center gap-3">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1.5 flex-wrap">
              <span className="badge bg-white text-dark border px-2.5 py-1 fw-semibold shadow-xs" style={{ fontSize: '11.5px', borderRadius: '6px' }}>
                <FaBuilding className="me-1.5 text-secondary opacity-75" size={11} />
                {user?.companyName || user?.fullName || 'TẬP ĐOÀN CÔNG NGHỆ FPT'}
              </span>
              <span className="small text-muted d-inline-flex align-items-center gap-1.5" style={{ fontSize: '12px' }}>
                <span className="d-inline-block rounded-circle bg-success" style={{ width: '6px', height: '6px' }} />
                Cập nhật thời gian thực
              </span>
            </div>
            <h1 className="h3 fw-bold mb-1 text-dark" style={{ letterSpacing: '-0.02em' }}>
              Tổng quan hoạt động tuyển dụng
            </h1>
            <p className="text-muted mb-0" style={{ fontSize: '14px' }}>
              Theo dõi tập trung hồ sơ ứng viên, chiến dịch tuyển dụng và hiệu suất tiếp cận.
            </p>
          </div>

          <div className="d-flex align-items-center gap-2">
            <Link
              to="/employer/applications"
              className="figma-btn-white"
              title="Xem danh sách ứng viên"
            >
              <FaUsers size={12} />
              <span>Quản lý ứng viên</span>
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

      {/* 2. Bốn chỉ số KPI tối giản, thanh lịch */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="figma-stat-card h-100 d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex justify-content-between align-items-start mb-2">
                <span className="text-muted fw-semibold" style={{ fontSize: '13px' }}>Tin đang mở</span>
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle bg-light border flex-shrink-0"
                  style={{ width: '34px', height: '34px' }}
                >
                  <FaBriefcase size={13} className="text-secondary opacity-75" />
                </div>
              </div>
              <div className="h3 fw-bold text-dark mb-1">{jobs.length}</div>
              <span className="text-muted" style={{ fontSize: '12px' }}>Đang hoạt động trên JobNest</span>
            </div>
            <div className="pt-2.5 border-top mt-3 d-flex justify-content-between align-items-center">
              <span className="small text-muted" style={{ fontSize: '11.5px' }}>Chiến dịch mở</span>
              <Link to="/employer/jobs" className="figma-card-action-link small fw-semibold text-decoration-none">
                <span>Quản lý</span>
                <FaArrowRight size={9} />
              </Link>
            </div>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="figma-stat-card h-100 d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex justify-content-between align-items-start mb-2">
                <span className="text-muted fw-semibold" style={{ fontSize: '13px' }}>Hồ sơ đã nhận</span>
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle bg-light border flex-shrink-0"
                  style={{ width: '34px', height: '34px' }}
                >
                  <FaFileAlt size={13} className="text-secondary opacity-75" />
                </div>
              </div>
              <div className="h3 fw-bold mb-1" style={{ color: '#ea580c' }}>{applications.length}</div>
              <span style={{ fontSize: '12px', color: '#ea580c' }}>{pendingAppsCount} hồ sơ chưa xem</span>
            </div>
            <div className="pt-2.5 border-top mt-3 d-flex justify-content-between align-items-center">
              <span className="small text-muted" style={{ fontSize: '11.5px' }}>Cần xử lý</span>
              <Link to="/employer/applications" className="figma-card-action-link small fw-semibold text-decoration-none">
                <span>Xem CV</span>
                <FaArrowRight size={9} />
              </Link>
            </div>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="figma-stat-card h-100 d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex justify-content-between align-items-start mb-2">
                <span className="text-muted fw-semibold" style={{ fontSize: '13px' }}>Ứng viên phù hợp</span>
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle bg-light border flex-shrink-0"
                  style={{ width: '34px', height: '34px' }}
                >
                  <FaCheckCircle size={13} className="text-success opacity-75" />
                </div>
              </div>
              <div className="h3 fw-bold text-success mb-1">{acceptedAppsCount}</div>
              <span className="text-success" style={{ fontSize: '12px' }}>Đã duyệt / Phỏng vấn</span>
            </div>
            <div className="pt-2.5 border-top mt-3 d-flex justify-content-between align-items-center">
              <span className="small text-muted" style={{ fontSize: '11.5px' }}>Đạt tiêu chuẩn</span>
              <Link to="/employer/applications?status=ACCEPTED" className="figma-card-action-link small fw-semibold text-decoration-none">
                <span>Danh sách</span>
                <FaArrowRight size={9} />
              </Link>
            </div>
          </div>
        </div>

        <div className="col-6 col-lg-3">
          <div className="figma-stat-card h-100 d-flex flex-column justify-content-between">
            <div>
              <div className="d-flex justify-content-between align-items-start mb-2">
                <span className="text-muted fw-semibold" style={{ fontSize: '13px' }}>Lượt xem tin</span>
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle bg-light border flex-shrink-0"
                  style={{ width: '34px', height: '34px' }}
                >
                  <FaEye size={13} className="text-secondary opacity-75" />
                </div>
              </div>
              <div className="h3 fw-bold text-dark mb-1">1.450</div>
              <span className="text-muted" style={{ fontSize: '12px' }}>Tương tác 30 ngày qua</span>
            </div>
            <div className="pt-2.5 border-top mt-3 d-flex justify-content-between align-items-center">
              <span className="small text-muted" style={{ fontSize: '11.5px' }}>Lưu lượng tiếp cận</span>
              <span className="badge bg-light text-secondary border fw-medium" style={{ fontSize: '11px', borderRadius: '6px' }}>
                Ổn định
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Khối nội dung chính: 2 Cột nghiệp vụ cân xứng (6/12 - 6/12) */}
      <div className="row g-4 align-items-stretch">
        {/* Cột trái (6/12): Bảng hồ sơ ứng tuyển mới nhất */}
        <div className="col-12 col-lg-6">
          <div className="figma-main-card h-100 d-flex flex-column">
            <div className="p-3.5 border-bottom d-flex justify-content-between align-items-center bg-white">
              <div>
                <h2 className="h6 fw-bold mb-0.5 text-dark" style={{ letterSpacing: '-0.01em', fontSize: '15px' }}>
                  Hồ sơ ứng tuyển gần đây
                </h2>
                <span className="text-muted" style={{ fontSize: '12.5px' }}>
                  Ứng viên nộp CV trực tuyến mới nhất
                </span>
              </div>
              <Link
                to="/employer/applications"
                className="figma-btn-white"
                style={{ fontSize: '12px', padding: '5px 12px' }}
              >
                <span>Xem tất cả ({applications.length})</span>
                <FaArrowRight size={10} />
              </Link>
            </div>

            <div className="table-responsive flex-grow-1">
              <table className="table align-middle mb-0">
                <thead className="bg-light text-secondary" style={{ fontSize: '12px', borderBottom: '1px solid #e2e8f0' }}>
                  <tr>
                    <th scope="col" className="ps-3.5 py-3 fw-bold">Ứng viên</th>
                    <th scope="col" className="py-3 fw-bold">Vị trí</th>
                    <th scope="col" className="py-3 fw-bold">Ngày nộp</th>
                    <th scope="col" className="py-3 fw-bold">Trạng thái</th>
                    <th scope="col" className="text-end pe-3.5 py-3 fw-bold">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="text-center py-5 text-muted small">
                        Chưa có hồ sơ nào nộp gần đây.
                      </td>
                    </tr>
                  ) : (
                    applications.slice(0, 5).map((app) => {
                      const candidate = app.candidate || {};
                      const avatarTheme = getAvatarTheme(app.id);
                      return (
                        <tr key={app.id} className="figma-table-row border-bottom" style={{ borderColor: '#f1f5f9' }}>
                          <td className="ps-3.5 py-3">
                            <div className="d-flex align-items-center gap-2.5">
                              <div
                                className="d-flex align-items-center justify-content-center rounded-3 fw-bold flex-shrink-0"
                                style={{
                                  width: '36px',
                                  height: '36px',
                                  fontSize: '13px',
                                  background: avatarTheme.bg,
                                  color: avatarTheme.color,
                                  border: '1px solid rgba(0,0,0,0.06)',
                                }}
                              >
                                {getInitials(candidate.fullName)}
                              </div>
                              <div className="min-w-0">
                                <Link
                                  to={`/employer/applications?appId=${app.id}`}
                                  className="fw-bold text-dark text-decoration-none d-block text-truncate"
                                  style={{ fontSize: '13.5px' }}
                                  title={`Xem chi tiết hồ sơ ${candidate.fullName}`}
                                >
                                  {candidate.fullName || 'Ứng viên'}
                                </Link>
                                <span className="text-muted d-block text-truncate" style={{ fontSize: '11.5px', maxWidth: '160px' }}>
                                  {candidate.email || 'Chưa có email'}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3">
                            <span className="text-dark fw-medium text-truncate d-block" style={{ maxWidth: '140px', fontSize: '13px' }}>
                              {app.jobTitle}
                            </span>
                          </td>
                          <td className="py-3 text-secondary" style={{ fontSize: '12.5px' }}>
                            {formatShortDate(app.appliedAt)}
                          </td>
                          <td className="py-3">
                            <StatusBadge status={app.status || 'PENDING'} />
                          </td>
                          <td className="text-end pe-3.5 py-3">
                            <Link
                              to={`/employer/applications?appId=${app.id}`}
                              className="figma-btn-white"
                              style={{ fontSize: '12px', padding: '5px 12px' }}
                              title={`Xem chi tiết hồ sơ ${candidate.fullName}`}
                            >
                              Chi tiết
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Cột phải (6/12): Danh sách Tin tuyển dụng đang mở (Thay thế phần banner AI cũ) */}
        <div className="col-12 col-lg-6">
          <div className="figma-main-card h-100 d-flex flex-column bg-white">
            <div className="p-3.5 border-bottom d-flex justify-content-between align-items-center bg-white">
              <div>
                <h2 className="h6 fw-bold mb-0.5 text-dark" style={{ letterSpacing: '-0.01em', fontSize: '15px' }}>
                  Tin tuyển dụng đang mở
                </h2>
                <span className="text-muted" style={{ fontSize: '12.5px' }}>
                  Các vị trí đang tiếp nhận hồ sơ trên hệ thống
                </span>
              </div>
              <Link
                to="/employer/jobs"
                className="figma-btn-white"
                style={{ fontSize: '12px', padding: '5px 12px' }}
              >
                <span>Quản lý ({jobs.length})</span>
                <FaArrowRight size={10} />
              </Link>
            </div>

            <div className="flex-grow-1 overflow-auto">
              {jobs.length === 0 ? (
                <div className="text-center py-5 px-3">
                  <div className="text-muted small mb-3">Bạn chưa có tin tuyển dụng nào đang mở.</div>
                  <Link to="/employer/post-job" className="figma-btn-primary">
                    <FaPlus size={12} /> Đăng tin tuyển dụng đầu tiên
                  </Link>
                </div>
              ) : (
                jobs.slice(0, 5).map((job) => {
                  const jobAppsCount = applications.filter(
                    (a) => String(a.jobId) === String(job.id) || a.jobTitle === job.title
                  ).length;

                  return (
                    <div
                      key={job.id}
                      className="figma-dashboard-job-row p-3 border-bottom d-flex align-items-center justify-content-between gap-3"
                      style={{ borderColor: '#f1f5f9' }}
                    >
                      <div className="min-w-0 flex-grow-1">
                        <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                          <Link
                            to={`/jobs/${job.id}`}
                            target="_blank"
                            className="fw-bold text-dark text-decoration-none text-truncate d-inline-block"
                            style={{ fontSize: '13.5px', maxWidth: '300px' }}
                            title={job.title}
                          >
                            {job.title}
                          </Link>
                          <span
                            className="badge px-2 py-0.5"
                            style={{
                              backgroundColor: '#ecfdf5',
                              color: '#047857',
                              border: '1px solid #a7f3d0',
                              fontSize: '11px',
                              fontWeight: 600,
                              borderRadius: '6px',
                            }}
                          >
                            {job.salaryText || 'Thỏa thuận'}
                          </span>
                        </div>

                        <div className="d-flex align-items-center gap-2 text-secondary flex-wrap" style={{ fontSize: '12px' }}>
                          <span className="d-inline-flex align-items-center gap-1">
                            <FaMapMarkerAlt size={11} className="text-muted opacity-75" />
                            {job.location || 'Hà Nội'}
                          </span>
                          <span>•</span>
                          <span className="d-inline-flex align-items-center gap-1">
                            <FaUserCheck size={11} className="text-primary opacity-75" />
                            <strong className="text-dark">{jobAppsCount}</strong> ứng viên
                          </span>
                          <span>•</span>
                          <span className="text-muted">
                            Hạn: {job.deadline ? (String(job.deadline).includes('T') ? String(job.deadline).split('T')[0] : job.deadline) : '31/12/2026'}
                          </span>
                        </div>
                      </div>

                      <div className="d-flex align-items-center gap-1.5 flex-shrink-0">
                        <Link
                          to={`/employer/applications?jobTitle=${encodeURIComponent(job.title || '')}`}
                          className="figma-btn-white py-1 px-2.5"
                          style={{ fontSize: '12px' }}
                          title="Xem danh sách hồ sơ nộp vị trí này"
                        >
                          Ứng viên
                        </Link>
                        <Link
                          to={`/employer/edit-job/${job.id}`}
                          className="figma-btn-white py-1 px-2"
                          style={{ fontSize: '12px' }}
                          title="Chỉnh sửa tin tuyển dụng"
                        >
                          <FaEdit size={11} />
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-3 bg-light border-top d-flex align-items-center justify-content-between flex-wrap gap-2 mt-auto">
              <div className="d-flex align-items-center gap-1.5 text-secondary" style={{ fontSize: '12.5px' }}>
                <FaCheckCircle className="text-success" size={13} />
                <span><strong className="text-dark">{jobs.length}</strong> tin đang hiển thị ngoài cổng việc làm</span>
              </div>
              <Link
                to="/employer/post-job"
                className="figma-btn-primary py-1.5 px-3"
                style={{ fontSize: '12.5px' }}
              >
                <FaPlus size={11} /> Đăng tin mới
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
