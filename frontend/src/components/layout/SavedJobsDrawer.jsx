import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import {
  FaTimes,
  FaBookmark,
  FaTrashAlt,
  FaArrowRight,
  FaMapMarkerAlt,
  FaMoneyBillWave,
  FaBriefcase,
  FaBuilding,
  FaExternalLinkAlt,
} from 'react-icons/fa';
import jobApi from '../../api/jobApi.js';
import companyApi from '../../api/companyApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { resolveCompanyLogo } from '../job/JobCard.jsx';
import { showToast } from '../common/ToastHost.jsx';
import '../../styles/saved-jobs-drawer.css';

export default function SavedJobsDrawer({
  isOpen,
  onClose,
  savedJobs = [],
  onUpdateJobs,
  initialTab = 'jobs',
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const onUpdateJobsRef = useRef(onUpdateJobs);
  onUpdateJobsRef.current = onUpdateJobs;
  const [mounted, setMounted] = useState(false);
  const [active, setActive] = useState(false);
  const [closing, setClosing] = useState(false);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [followedCompanies, setFollowedCompanies] = useState([]);
  const [internalJobs, setInternalJobs] = useState(savedJobs);
  const [failedLogos, setFailedLogos] = useState(() => new Set());

  const markLogoFailed = useCallback((url) => {
    if (!url) return;
    setFailedLogos((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  }, []);

  const loadSavedJobs = useCallback(() => {
    if (!user?.id) {
      setInternalJobs([]);
      return;
    }
    jobApi
      .getSavedJobs()
      .then((data) => {
        const list = data?.content || (Array.isArray(data) ? data : []);
        setInternalJobs(list);
        if (onUpdateJobsRef.current) onUpdateJobsRef.current(list);
      })
      .catch(() => {});
  }, [user?.id]);

  const loadFollowedCompanies = useCallback(() => {
    if (!user?.id) {
      setFollowedCompanies([]);
      return;
    }
    const ids = companyApi.getFollowedIds();
    if (!ids.length) {
      setFollowedCompanies([]);
      return;
    }
    const instant = companyApi.getInitialFollowedCompanies();
    if (instant.length > 0) {
      setFollowedCompanies(instant);
    }
    companyApi
      .getFollowedCompanies()
      .then((comps) => setFollowedCompanies(comps || []))
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setInternalJobs([]);
      setFollowedCompanies([]);
    }
  }, [user?.id]);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      if (user?.id) {
        const localJobs = jobApi.getSavedJobsList();
        if (localJobs.length > 0) setInternalJobs(localJobs);
        const instantComps = companyApi.getInitialFollowedCompanies();
        if (instantComps.length > 0) setFollowedCompanies(instantComps);
      }
      loadSavedJobs();
      loadFollowedCompanies();
    }
  }, [isOpen, initialTab, user?.id, loadSavedJobs, loadFollowedCompanies]);

  useEffect(() => {
    const handleUpdate = () => {
      if (!user?.id) {
        setFollowedCompanies([]);
        return;
      }
      const instant = companyApi.getInitialFollowedCompanies();
      setFollowedCompanies(instant);
      if (isOpen) loadFollowedCompanies();
    };
    const handleJobsUpdate = () => {
      if (!user?.id) {
        setInternalJobs([]);
        return;
      }
      setInternalJobs(jobApi.getSavedJobsList());
      if (isOpen) loadSavedJobs();
    };
    window.addEventListener('followed-companies-updated', handleUpdate);
    window.addEventListener('saved-jobs-updated', handleJobsUpdate);
    return () => {
      window.removeEventListener('followed-companies-updated', handleUpdate);
      window.removeEventListener('saved-jobs-updated', handleJobsUpdate);
    };
  }, [isOpen, user?.id, loadFollowedCompanies, loadSavedJobs]);

  useEffect(() => {
    let timer;
    if (isOpen) {
      setMounted(true);
      setClosing(false);
      timer = setTimeout(() => setActive(true), 20);
      document.body.style.overflow = 'hidden';
    } else {
      setActive(false);
      setClosing(true);
      timer = setTimeout(() => {
        setMounted(false);
        setClosing(false);
        document.body.style.overflow = '';
      }, 220);
    }
    return () => clearTimeout(timer);
  }, [isOpen]);

  const handleClose = useCallback(() => {
    setActive(false);
    setClosing(true);
    setTimeout(() => {
      setMounted(false);
      setClosing(false);
      document.body.style.overflow = '';
      onClose();
    }, 220);
  }, [onClose]);

  useEffect(() => {
    if (!mounted) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mounted, handleClose]);

  if (!mounted) return null;

  const handleUnsave = async (jobId, e) => {
    if (e) e.stopPropagation();
    const updated = internalJobs.filter((j) => String(j.id) !== String(jobId));
    setInternalJobs(updated);
    if (onUpdateJobs) onUpdateJobs(updated);
    showToast('info', 'Đã bỏ lưu công việc.', 'BỎ QUAN TÂM');
    try {
      await jobApi.unsaveJob(jobId);
    } catch {
      showToast('error', 'Không thể bỏ lưu công việc này.');
    }
  };

  const handleUnfollowCompany = (compId, compName, e) => {
    if (e) e.stopPropagation();
    companyApi.toggleFollow(compId);
    setFollowedCompanies((prev) => prev.filter((c) => Number(c.id) !== Number(compId)));
    showToast('info', `Đã bỏ quan tâm ${compName || 'công ty'}.`, 'BỎ QUAN TÂM');
  };

  const handleGoToJob = (jobId) => {
    handleClose();
    navigate(`/jobs/${jobId}`);
  };

  const handleGoToCompany = (compId) => {
    handleClose();
    navigate(`/companies?id=${compId}`);
  };

  const formatSalary = (salary, job) => {
    if (job?.salaryText) return job.salaryText;
    if (!salary) return 'Thoả thuận';
    if (typeof salary === 'number') {
      return `${(salary / 1000000).toFixed(0)} triệu`;
    }
    return salary;
  };

  return createPortal(
    <>
      <div
        className={`saved-drawer-backdrop ${active ? 'saved-drawer-backdrop--active' : ''} ${closing ? 'saved-drawer-backdrop--closing' : ''}`}
        onClick={handleClose}
        aria-hidden="true"
      />

      <aside
        className={`saved-drawer-panel ${active ? 'saved-drawer-panel--active' : ''} ${closing ? 'saved-drawer-panel--closing' : ''}`}
        role="dialog"
        aria-modal="true"
      >
        {/* Header chuẩn ảnh image_d34859.png */}
        <div className="saved-drawer-header">
          <div className="d-flex align-items-center justify-content-between mb-1">
            <h2 className="saved-drawer-title mb-0">Mục quan tâm</h2>
            <button
              type="button"
              className="saved-drawer-close-btn"
              onClick={handleClose}
              aria-label="Đóng"
            >
              <FaTimes size={16} />
            </button>
          </div>
          <p className="saved-drawer-subtitle mb-0">
            Lưu cơ hội phù hợp, dễ dàng tìm lại khi bạn cần.
          </p>
        </div>

        {/* 2 Tabs chuyển đổi Việc làm & Công ty */}
        <div className="saved-drawer-tabs">
          <button
            type="button"
            className={`saved-drawer-tab-btn ${activeTab === 'jobs' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('jobs')}
          >
            <span>Việc làm quan tâm</span>
            <span className={`saved-drawer-tab-pill ${activeTab === 'jobs' ? 'is-active' : ''}`}>
              {internalJobs.length}
            </span>
          </button>
          <button
            type="button"
            className={`saved-drawer-tab-btn ${activeTab === 'companies' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('companies')}
          >
            <span>Công ty quan tâm</span>
            <span className={`saved-drawer-tab-pill ${activeTab === 'companies' ? 'is-active' : ''}`}>
              {followedCompanies.length}
            </span>
          </button>
        </div>

        {/* Sub-bar: Nhãn nhóm + Link Trang chi tiết */}
        <div className="saved-drawer-subbar">
          <span className="saved-drawer-subbar-title">
            {activeTab === 'jobs' ? 'Việc làm đã lưu' : 'Công ty đã theo dõi'}
          </span>
          <Link
            to={activeTab === 'jobs' ? '/candidate/saved-jobs' : '/candidate/saved-jobs?tab=companies'}
            onClick={handleClose}
            className="saved-drawer-detail-link"
          >
            <span>Trang chi tiết</span>
            <FaExternalLinkAlt size={11} />
          </Link>
        </div>

        {/* Body Items List */}
        <div className="saved-drawer-body">
          {activeTab === 'jobs' ? (
            internalJobs.length === 0 ? (
              /* Empty State khớp 100% ảnh image_d34859.png */
              <div className="saved-drawer-empty-wrapper">
                <div className="saved-drawer-empty-circle">
                  <div className="saved-drawer-empty-doc-back" />
                  <div className="saved-drawer-empty-doc-front">
                    <FaBookmark className="saved-drawer-empty-bookmark-icon" size={24} />
                    <div className="saved-drawer-empty-lines">
                      <span className="saved-drawer-empty-line" />
                      <span className="saved-drawer-empty-line saved-drawer-empty-line--short" />
                    </div>
                  </div>
                </div>
                <h3 className="saved-drawer-empty-title">
                  Chưa có việc làm nào được lưu
                </h3>
                <p className="saved-drawer-empty-desc">
                  Nhấn biểu tượng đánh dấu trên tin tuyển dụng để lưu và theo dõi cơ hội bạn quan tâm tại đây.
                </p>
                <button
                  type="button"
                  className="saved-drawer-cta-btn"
                  onClick={() => {
                    handleClose();
                    navigate('/jobs');
                  }}
                >
                  <span>Khám phá việc làm ngay</span>
                  <FaArrowRight size={13} />
                </button>
              </div>
            ) : (
              internalJobs.map((job) => {
                const compName = job.company?.name || job.companyName || 'Doanh nghiệp uy tín';
                const logoUrl = resolveCompanyLogo({
                  name: compName,
                  logoUrl: job.company?.logoUrl || job.logoUrl,
                  logo: job.company?.logo || job.logo,
                });
                const showLogo = logoUrl && !failedLogos.has(logoUrl);
                const compInitial = compName.trim().charAt(0).toUpperCase() || 'J';
                const location = job.location || 'Toàn quốc';

                return (
                  <div key={job.id} className="saved-drawer-card">
                    <div className="saved-drawer-logo-wrap">
                      {showLogo ? (
                        <img
                          src={logoUrl}
                          alt={compName}
                          className="saved-drawer-logo-img"
                          onError={() => markLogoFailed(logoUrl)}
                        />
                      ) : (
                        <span
                          className="fw-bold d-inline-flex align-items-center justify-content-center w-100 h-100 rounded-2"
                          style={{ background: '#fff7ed', color: '#c2410c', fontSize: '16px' }}
                        >
                          {compInitial}
                        </span>
                      )}
                    </div>

                    <div className="saved-drawer-card-info">
                      <span
                        className="saved-drawer-card-title text-truncate"
                        onClick={() => handleGoToJob(job.id)}
                        role="button"
                        tabIndex={0}
                      >
                        {job.title}
                      </span>
                      <div className="saved-drawer-card-comp text-truncate">
                        {compName}
                      </div>
                      <div className="saved-drawer-card-meta">
                        <span className="saved-drawer-meta-pill saved-drawer-meta-pill--salary">
                          {formatSalary(job.salary, job)}
                        </span>
                        <span className="saved-drawer-meta-pill">
                          {location}
                        </span>
                      </div>
                    </div>

                    <div className="saved-drawer-card-actions">
                      <button
                        type="button"
                        className="saved-drawer-unsave-icon-btn"
                        onClick={(e) => handleUnsave(job.id, e)}
                        title="Bỏ lưu việc làm này"
                      >
                        <FaTrashAlt size={12} />
                      </button>
                      <button
                        type="button"
                        className="saved-drawer-apply-btn"
                        onClick={() => handleGoToJob(job.id)}
                      >
                        <span>Ứng tuyển</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )
          ) : followedCompanies.length === 0 ? (
            /* Empty State khi chưa theo dõi công ty nào */
            <div className="saved-drawer-empty-wrapper">
              <div className="saved-drawer-empty-circle">
                <div className="saved-drawer-empty-doc-back" />
                <div className="saved-drawer-empty-doc-front">
                  <FaBuilding className="saved-drawer-empty-bookmark-icon" size={24} />
                  <div className="saved-drawer-empty-lines">
                    <span className="saved-drawer-empty-line" />
                    <span className="saved-drawer-empty-line saved-drawer-empty-line--short" />
                  </div>
                </div>
              </div>
              <h3 className="saved-drawer-empty-title">
                Chưa có công ty nào được theo dõi
              </h3>
              <p className="saved-drawer-empty-desc">
                Nhấn quan tâm các doanh nghiệp hàng đầu để cập nhật sớm nhất cơ hội tuyển dụng hấp dẫn.
              </p>
              <button
                type="button"
                className="saved-drawer-cta-btn"
                onClick={() => {
                  handleClose();
                  navigate('/companies');
                }}
              >
                <span>Khám phá công ty ngay</span>
                <FaArrowRight size={13} />
              </button>
            </div>
          ) : (
            followedCompanies.map((comp) => {
              const compDisplayName = comp.shortName || comp.name || 'Doanh nghiệp';
              const compLogo = resolveCompanyLogo({
                name: comp.name || compDisplayName,
                logoUrl: comp.logoUrl,
                logo: comp.logo,
              });
              const showCompLogo = compLogo && !failedLogos.has(compLogo);
              const compInitial = compDisplayName.trim().charAt(0).toUpperCase() || 'C';
              return (
                <div key={comp.id} className="saved-drawer-card align-items-center">
                  <div className="saved-drawer-logo-wrap">
                    {showCompLogo ? (
                      <img
                        src={compLogo}
                        alt={comp.name}
                        className="saved-drawer-logo-img"
                        onError={() => markLogoFailed(compLogo)}
                      />
                    ) : (
                      <span
                        className="fw-bold d-inline-flex align-items-center justify-content-center w-100 h-100 rounded-2"
                        style={{ background: '#fff7ed', color: '#c2410c', fontSize: '16px' }}
                      >
                        {compInitial}
                      </span>
                    )}
                  </div>

                <div className="saved-drawer-card-info">
                  <span
                    className="saved-drawer-card-title text-truncate"
                    onClick={() => handleGoToCompany(comp.id)}
                    role="button"
                    tabIndex={0}
                  >
                    {comp.shortName || comp.name}
                  </span>
                  <div className="saved-drawer-card-comp text-truncate">
                    {comp.industry || 'Đa ngành'} · {comp.location || 'Hà Nội'}
                  </div>
                </div>

                <div className="saved-drawer-card-actions">
                  <button
                    type="button"
                    className="saved-drawer-unsave-icon-btn"
                    onClick={(e) => handleUnfollowCompany(comp.id, comp.name, e)}
                    title="Bỏ theo dõi công ty này"
                  >
                    <FaTrashAlt size={12} />
                  </button>
                  <button
                    type="button"
                    className="saved-drawer-apply-btn"
                    onClick={() => handleGoToCompany(comp.id)}
                  >
                    <span>Khám phá</span>
                  </button>
                </div>
              </div>
              );
            })
          )}
        </div>
      </aside>
    </>,
    document.body
  );
}
