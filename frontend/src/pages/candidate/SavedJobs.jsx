import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  LuBriefcase,
  LuBuilding2,
  LuTrash2,
  LuMapPin,
  LuExternalLink,
  LuBookmark,
  LuSearch,
} from 'react-icons/lu';
import jobApi from '../../api/jobApi.js';
import companyApi from '../../api/companyApi.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { resolveCompanyLogo } from '../../components/job/JobCard.jsx';
import { Spinner } from '../../components/common/Loading.jsx';
import { showToast } from '../../components/common/ToastHost.jsx';

function formatSalaryText(job) {
  if (job?.salaryText) return job.salaryText;
  if (job?.salary) return job.salary;
  if (job?.salaryMin && job?.salaryMax) return `${job.salaryMin} - ${job.salaryMax} triệu`;
  if (job?.salaryMin) return `Từ ${job.salaryMin} triệu`;
  if (job?.salaryMax) return `Đến ${job.salaryMax} triệu`;
  return 'Thỏa thuận';
}

export default function SavedJobs() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'companies' ? 'companies' : 'jobs';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [jobs, setJobs] = useState(() => (user?.id ? jobApi.getSavedJobsList() : []));
  const [companies, setCompanies] = useState(() => (user?.id ? companyApi.getInitialFollowedCompanies() : []));
  const [failedLogos, setFailedLogos] = useState(() => new Set());
  const [loading, setLoading] = useState(() => {
    if (!user?.id) return false;
    const hasCachedJobs = jobApi.getSavedJobsList().length > 0;
    const hasCachedComps =
      companyApi.getFollowedIds().length === 0 ||
      companyApi.getInitialFollowedCompanies().length > 0;
    return initialTab === 'companies' ? !hasCachedComps : !hasCachedJobs;
  });

  useEffect(() => {
    setActiveTab(searchParams.get('tab') === 'companies' ? 'companies' : 'jobs');
  }, [searchParams]);

  const loadData = useCallback(() => {
    if (!user?.id) {
      setJobs([]);
      setCompanies([]);
      setLoading(false);
      return;
    }

    const cachedJobs = jobApi.getSavedJobsList();
    if (cachedJobs.length > 0) {
      setJobs(cachedJobs);
      if (initialTab !== 'companies') setLoading(false);
    }

    const followedIds = companyApi.getFollowedIds();
    const cachedComps = companyApi.getInitialFollowedCompanies();
    if (cachedComps.length > 0 || followedIds.length === 0) {
      setCompanies(cachedComps);
      if (initialTab === 'companies') setLoading(false);
    }

    jobApi
      .getSavedJobs()
      .then((jobsRes) => {
        const list = jobsRes?.content || (Array.isArray(jobsRes) ? jobsRes : []);
        setJobs(list);
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    if (followedIds.length > 0) {
      companyApi
        .getFollowedCompanies()
        .then((compsRes) => {
          setCompanies(compsRes || []);
        })
        .catch(() => {});
    }
  }, [user?.id, initialTab]);

  useEffect(() => {
    loadData();
    const handleSyncJobs = () => {
      if (!user?.id) {
        setJobs([]);
        return;
      }
      setJobs(jobApi.getSavedJobsList());
    };
    const handleSyncComps = () => {
      if (!user?.id) {
        setCompanies([]);
        return;
      }
      const instant = companyApi.getInitialFollowedCompanies();
      setCompanies(instant);
      if (companyApi.getFollowedIds().length > instant.length) {
        companyApi.getFollowedCompanies().then((comps) => setCompanies(comps || []));
      }
    };

    window.addEventListener('saved-jobs-updated', handleSyncJobs);
    window.addEventListener('followed-companies-updated', handleSyncComps);
    return () => {
      window.removeEventListener('saved-jobs-updated', handleSyncJobs);
      window.removeEventListener('followed-companies-updated', handleSyncComps);
    };
  }, [loadData, user?.id]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'companies' ? { tab: 'companies' } : {});
  };

  const handleUnsave = (jobId) => {
    setJobs((prev) => prev.filter((j) => String(j.id) !== String(jobId)));
    jobApi.unsaveJob(jobId);
    showToast('info', 'Đã bỏ lưu công việc thành công.', 'BỎ QUAN TÂM');
  };

  const handleUnfollowCompany = (compId, compName) => {
    companyApi.toggleFollow(compId);
    setCompanies((prev) => prev.filter((c) => Number(c.id) !== Number(compId)));
    showToast('info', `Đã bỏ quan tâm ${compName || 'doanh nghiệp'}.`, 'BỎ QUAN TÂM');
  };

  const markLogoFailed = (url) => {
    setFailedLogos((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  };

  return (
    <div>
      {/* 1. Indeed-style Page Head */}
      <div className="ind-page-head">
        <div>
          <h1 className="ind-page-title">Mục quan tâm</h1>
          <p className="ind-panel-sub">
            Theo dõi các vị trí việc làm và doanh nghiệp bạn đã đánh dấu để ứng tuyển nhanh chóng.
          </p>
        </div>

        <Link
          to={activeTab === 'companies' ? '/companies' : '/jobs'}
          className="ind-btn ind-btn-primary"
        >
          <LuSearch size={14} />
          <span>{activeTab === 'companies' ? 'Khám phá công ty' : 'Tìm thêm việc làm'}</span>
        </Link>
      </div>

      {/* 2. Indeed Underline Tabs */}
      <div className="ind-status-tabs">
        <button
          type="button"
          className={`ind-status-tab ${activeTab === 'jobs' ? 'active' : ''}`}
          onClick={() => handleTabChange('jobs')}
        >
          <LuBriefcase size={14} />
          <span>Việc làm quan tâm</span>
          <span>· {jobs.length}</span>
        </button>
        <span className="ind-status-sep" aria-hidden="true" />
        <button
          type="button"
          className={`ind-status-tab ${activeTab === 'companies' ? 'active' : ''}`}
          onClick={() => handleTabChange('companies')}
        >
          <LuBuilding2 size={14} />
          <span>Công ty quan tâm</span>
          <span>· {companies.length}</span>
        </button>
      </div>

      {/* 3. Flat Full-Bleed Table / Empty State */}
      {loading ? (
        <div className="ind-empty-state">
          <Spinner size="lg" />
          <p className="ind-empty-desc mt-3 mb-0">Đang đồng bộ danh sách quan tâm...</p>
        </div>
      ) : activeTab === 'jobs' ? (
        jobs.length === 0 ? (
          <div className="ind-empty-state">
            <LuBookmark size={36} style={{ color: '#a8a29e' }} />
            <h3 className="ind-empty-title">Bạn chưa lưu công việc nào</h3>
            <p className="ind-empty-desc">
              Bấm vào biểu tượng lưu trên các thẻ việc làm để theo dõi và ứng tuyển thuận tiện tại đây.
            </p>
            <Link to="/jobs" className="ind-btn ind-btn-primary">
              Khám phá việc làm ngay
            </Link>
          </div>
        ) : (
          <div className="ind-fullbleed-table-wrap">
            <table className="ind-table">
              <thead>
                <tr>
                  <th scope="col">Vị trí công việc</th>
                  <th scope="col">Mức lương</th>
                  <th scope="col">Địa điểm</th>
                  <th scope="col" className="text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const companyName = job.companyName || job.company?.name || 'Doanh nghiệp đối tác';
                  const logoUrl = resolveCompanyLogo({
                    name: companyName,
                    logoUrl: job.company?.logoUrl || job.logoUrl,
                    logo: job.company?.logo || job.logo,
                  });
                  const showLogo = logoUrl && !failedLogos.has(logoUrl);
                  const initial = companyName.trim().charAt(0).toUpperCase() || 'C';

                  return (
                    <tr key={job.id}>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          <div
                            className="d-flex align-items-center justify-content-center flex-shrink-0 overflow-hidden"
                            style={{
                              width: '38px',
                              height: '38px',
                              borderRadius: '6px',
                              border: '1px solid #e4e2e0',
                              background: '#ffffff',
                              padding: showLogo ? '4px' : 0,
                            }}
                          >
                            {showLogo ? (
                              <img
                                src={logoUrl}
                                alt={companyName}
                                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                onError={() => markLogoFailed(logoUrl)}
                              />
                            ) : (
                              <span
                                className="fw-bold d-inline-flex align-items-center justify-content-center w-100 h-100"
                                style={{ background: '#fff7ed', color: '#c2410c', fontSize: '14px' }}
                              >
                                {initial}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <Link to={`/jobs/${job.id}`} className="ind-table-link d-block text-truncate">
                              {job.title}
                            </Link>
                            <div style={{ fontSize: '12.5px', color: '#595959' }} className="text-truncate">
                              {companyName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="ind-status-pill">
                          <span className="ind-dot is-green" />
                          <span>{formatSalaryText(job)}</span>
                        </span>
                      </td>
                      <td style={{ color: '#595959', fontSize: '13px' }}>
                        <span className="d-inline-flex align-items-center gap-1">
                          <LuMapPin size={13} />
                          {job.location || 'Toàn quốc'}
                        </span>
                      </td>
                      <td className="text-end">
                        <div className="d-inline-flex align-items-center gap-2">
                          <Link
                            to={`/jobs/${job.id}`}
                            className="ind-btn ind-btn-primary ind-btn-sm"
                          >
                            <span>Ứng tuyển</span>
                            <LuExternalLink size={12} />
                          </Link>
                          <button
                            type="button"
                            className="ind-btn ind-btn-danger-outline ind-btn-sm"
                            onClick={() => handleUnsave(job.id)}
                          >
                            <LuTrash2 size={12} />
                            <span>Bỏ lưu</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : companies.length === 0 ? (
        <div className="ind-empty-state">
          <LuBuilding2 size={36} style={{ color: '#a8a29e' }} />
          <h3 className="ind-empty-title">Bạn chưa quan tâm công ty nào</h3>
          <p className="ind-empty-desc">
            Bấm nút quan tâm trên danh sách doanh nghiệp để theo dõi hoạt động tuyển dụng mới nhất.
          </p>
          <Link to="/companies" className="ind-btn ind-btn-primary">
            Khám phá doanh nghiệp ngay
          </Link>
        </div>
      ) : (
        <div className="ind-fullbleed-table-wrap">
          <table className="ind-table">
            <thead>
              <tr>
                <th scope="col">Doanh nghiệp</th>
                <th scope="col">Địa điểm</th>
                <th scope="col">Vị trí đang tuyển</th>
                <th scope="col" className="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((comp) => {
                const compName = comp.name || 'Doanh nghiệp uy tín';
                const logoUrl = resolveCompanyLogo({
                  name: compName,
                  logoUrl: comp.logoUrl,
                  logo: comp.logo,
                });
                const showLogo = logoUrl && !failedLogos.has(logoUrl);
                const compInitial = compName.trim().charAt(0).toUpperCase() || 'C';
                const location = comp.location || comp.hq || 'Toàn quốc';
                const jobsCount = comp.jobs?.length || comp.jobCount || 0;

                return (
                  <tr key={comp.id}>
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        <div
                          className="d-flex align-items-center justify-content-center flex-shrink-0 overflow-hidden"
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '6px',
                            border: '1px solid #e4e2e0',
                            background: '#ffffff',
                            padding: showLogo ? '4px' : 0,
                          }}
                        >
                          {showLogo ? (
                            <img
                              src={logoUrl}
                              alt={compName}
                              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                              onError={() => markLogoFailed(logoUrl)}
                            />
                          ) : (
                            <span
                              className="fw-bold d-inline-flex align-items-center justify-content-center w-100 h-100"
                              style={{ background: '#fff7ed', color: '#c2410c', fontSize: '14px' }}
                            >
                              {compInitial}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/companies?id=${comp.id}`}
                            className="ind-table-link d-block text-truncate"
                          >
                            {compName}
                          </Link>
                          <div style={{ fontSize: '12.5px', color: '#595959' }} className="text-truncate">
                            {comp.industry || 'Công nghệ thông tin'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ color: '#595959', fontSize: '13px' }}>
                      <span className="d-inline-flex align-items-center gap-1">
                        <LuMapPin size={13} />
                        {location}
                      </span>
                    </td>
                    <td>
                      <span className="ind-status-pill">
                        <span className={`ind-dot ${jobsCount > 0 ? 'is-green' : 'is-gray'}`} />
                        <span>{jobsCount} vị trí đang tuyển</span>
                      </span>
                    </td>
                    <td className="text-end">
                      <div className="d-inline-flex align-items-center gap-2">
                        <Link
                          to={`/companies?id=${comp.id}`}
                          className="ind-btn ind-btn-outline ind-btn-sm"
                        >
                          <span>Xem trang</span>
                          <LuExternalLink size={12} />
                        </Link>
                        <button
                          type="button"
                          className="ind-btn ind-btn-danger-outline ind-btn-sm"
                          onClick={() => handleUnfollowCompany(comp.id, compName)}
                        >
                          <LuTrash2 size={12} />
                          <span>Bỏ quan tâm</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
