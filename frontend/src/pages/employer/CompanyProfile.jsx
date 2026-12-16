import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import companyApi from '../../api/companyApi.js';
import { COMPANY_TECH_STACK } from '../Companies.jsx';
import { showToast } from '../../components/common/ToastHost.jsx';
import { FaBuilding, FaMapMarkerAlt, FaCamera, FaImage, FaSave, FaCheckCircle, FaExternalLinkAlt, FaCheck, FaSearch, FaTimes, FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { Link, useSearchParams } from 'react-router-dom';

export default function CompanyProfile() {
  const { user, updateUser } = useAuth();
  const [searchParams] = useSearchParams();
  const queryCompanyId = searchParams.get('companyId') || searchParams.get('id');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [noCompanyMatch, setNoCompanyMatch] = useState(false);

  // Default to company id 1 (or matched by name/user id)
  const [companyId, setCompanyId] = useState(1);
  const [allCompanies, setAllCompanies] = useState(() => companyApi.getInitialCompanies());
  const [companySearch, setCompanySearch] = useState('');

  const filteredCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    if (!q) return allCompanies;
    const normalize = (str) =>
      String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    const normQ = normalize(q).replace(/^#/, '');
    return allCompanies.filter((c) => {
      const idMatch = String(c.id).includes(normQ);
      const nameMatch = normalize(c.name).includes(normQ);
      const shortMatch = normalize(c.shortName).includes(normQ);
      return idMatch || nameMatch || shortMatch;
    });
  }, [allCompanies, companySearch]);
  const [formData, setFormData] = useState({
    name: '',
    shortName: '',
    industry: '',
    size: '',
    location: '',
    website: '',
    headline: '',
    subHeadline: '',
    description: '',
    logo: '',
    cover: '',
    photos: [],
    workModel: 'Hybrid (3 ngày tại văn phòng, 2 ngày từ xa)',
    techStack: 'Java, Spring Boot, React, TypeScript, MySQL, Docker',
  });

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      const initial = companyApi.getInitialCompanies();
      if (initial.length === 0) setLoading(true);
      setNoCompanyMatch(false);
      try {
        const companies = await companyApi.getCompanies(undefined, { force: true });
        if (cancelled) return;
        setAllCompanies(companies);
        const userCompName = (user?.companyName || '').trim().toLowerCase();
        const savedId = (() => {
          try { return sessionStorage.getItem('jn_active_company_id'); } catch { return null; }
        })();
        const isAdminUser = user?.role === 'ADMIN';
        const matchedByUser = userCompName
          ? companies.find((c) => c.name && c.name.trim().toLowerCase() === userCompName) ||
            companies.find(
              (c) =>
                (c.name && c.name.toLowerCase().includes(userCompName)) ||
                (c.shortName && c.shortName.toLowerCase().includes(userCompName))
            )
          : null;
        // NTD chỉ được quản trị đúng doanh nghiệp của mình; Admin mới được chuyển đổi giữa 87 công ty
        const matched = isAdminUser
          ? (queryCompanyId && companies.find((c) => String(c.id) === String(queryCompanyId))) ||
            (savedId && companies.find((c) => String(c.id) === String(savedId))) ||
            matchedByUser ||
            companies[0]
          : matchedByUser;

        if (!isAdminUser && !matched) {
          setNoCompanyMatch(true);
          return;
        }

        if (matched) {
          setCompanyId(matched.id);
          const skills = Array.isArray(matched.skills) ? matched.skills.join(', ') : (matched.skills || '');
          setFormData({
            name: matched.name || '',
            shortName: matched.shortName || '',
            industry: matched.industry || 'IT - Phần mềm / Viễn thông',
            size: normalizeCompanySize(matched.size),
            location: matched.location || 'Hà Nội & TP. Hồ Chí Minh',
            website: matched.website || 'https://jobnest.vn',
            headline: matched.headline || '',
            subHeadline: matched.subHeadline || '',
            description: matched.description || '',
            logo: matched.logo || '',
            cover: matched.cover || '',
            photos: Array.isArray(matched.photos) ? matched.photos : [],
            workModel: matched.workModel || 'Hybrid (3 ngày tại văn phòng, 2 ngày từ xa)',
            techStack: matched.techStack || (skills || 'Java, Spring Boot, React, MySQL, Docker'),
          });

          // Tải chi tiết đầy đủ (gồm bộ ảnh gallery `photos`) ngay lần đầu vào trang
          companyApi
            .getCompanyDetail(matched.id)
            .then((detail) => {
              if (cancelled || !detail) return;
              setFormData((prev) => ({
                ...prev,
                photos: Array.isArray(detail.photos) ? detail.photos : prev.photos,
                description: detail.description || prev.description,
                headline: detail.headline ?? prev.headline,
                subHeadline: detail.subHeadline ?? prev.subHeadline,
                workModel: detail.workModel || prev.workModel,
                techStack: detail.techStack ?? prev.techStack,
                website: detail.website || prev.website,
              }));
            })
            .catch(() => {});
        }
      } catch (error) {
        if (!cancelled) showToast('error', error?.message || 'Không tải được hồ sơ công ty.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadProfile();
    return () => { cancelled = true; };
  }, [user, queryCompanyId]);

  function normalizeCompanySize(rawSize) {
    if (!rawSize) return '500 - 1.000 nhân sự';
    const s = String(rawSize).toLowerCase();
    if (s.includes('10 - 50') || s.includes('1 - 50') || s.includes('dưới 50')) return '1 - 50 nhân sự';
    if (s.includes('50 - 200') || s.includes('100 - 200')) return '50 - 200 nhân sự';
    if (s.includes('200 - 500') || s.includes('300 - 500')) return '200 - 500 nhân sự';
    if (s.includes('500 - 1.000') || s.includes('500 - 1000')) return '500 - 1.000 nhân sự';
    if (s.includes('1.000 - 5.000') || s.includes('1000 - 5000') || s.includes('2.000') || s.includes('3.000') || s.includes('5.000')) {
      return '1.000 - 5.000 nhân sự';
    }
    if (s.includes('10.000') || s.includes('15.000') || s.includes('20.000') || s.includes('30.000') || s.includes('50.000')) {
      return '10.000+ nhân sự';
    }
    return '500 - 1.000 nhân sự';
  };

  const selectCompany = (c) => {
    setCompanyId(c.id);
    try { sessionStorage.setItem('jn_active_company_id', String(c.id)); } catch {}
    setFormData({
      name: c.name || '',
      shortName: c.shortName || '',
      industry: c.industry || 'IT - Phần mềm / Viễn thông',
      size: normalizeCompanySize(c.size),
      location: c.location || 'Hà Nội & TP. Hồ Chí Minh',
      website: c.website || 'https://jobnest.vn',
      headline: c.headline || '',
      subHeadline: c.subHeadline || '',
      description: c.description || '',
      logo: c.logo || '',
      cover: c.cover || '',
      photos: Array.isArray(c.photos) ? c.photos : [],
      workModel: c.workModel || 'Hybrid (3 ngày tại văn phòng, 2 ngày từ xa)',
      techStack: c.techStack || (c.skills ? c.skills.join(', ') : 'Java, Spring Boot, React, MySQL, Docker'),
    });
    // Tải chi tiết đầy đủ (gồm gallery photos) để tránh ghi đè mất ảnh gallery khi bấm Lưu
    companyApi.getCompanyDetail(c.id).then((detail) => {
      if (detail && Array.isArray(detail.photos) && detail.photos.length > 0) {
        setFormData((prev) => ({ ...prev, photos: detail.photos }));
      }
    }).catch(() => {});
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const [techPillar, setTechPillar] = useState('ENGINEERING');
  const [openTechAcc, setOpenTechAcc] = useState(false);
  const [openGalleryAcc, setOpenGalleryAcc] = useState(false);
  const [openMapPreview, setOpenMapPreview] = useState(false);

  const compressImageFile = (file, maxDim, quality = 0.72, preferPng = false) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
      reader.onload = (event) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Tệp ảnh không hợp lệ.'));
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          // WebP nén nhẹ hơn PNG 10-30 lần (vẫn giữ trong suốt cho logo); fallback JPEG nếu trình duyệt cũ
          let out = '';
          try {
            out = canvas.toDataURL('image/webp', quality);
          } catch {}
          if (!out || !out.startsWith('data:image/webp')) {
            out = canvas.toDataURL(preferPng && file.type === 'image/png' ? 'image/png' : 'image/jpeg', quality);
          }
          resolve(out);
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    });

  const handleImageUpload = async (field, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('error', 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('error', `${field === 'logo' ? 'Logo' : 'Ảnh bìa'} không được vượt quá 10 MB.`);
      e.target.value = '';
      return;
    }

    try {
      const maxDim = field === 'logo' ? 220 : 960;
      const quality = field === 'logo' ? 0.8 : 0.72;
      const compressedDataUrl = await compressImageFile(file, maxDim, quality, field === 'logo');
      setFormData((prev) => ({ ...prev, [field]: compressedDataUrl }));
    } catch (err) {
      showToast('error', err?.message || 'Không thể xử lý ảnh tải lên.');
    }
  };

  const handleAddPhoto = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 800, 0.7, false);
      setFormData((prev) => ({
        ...prev,
        photos: [...(prev.photos || []), compressed],
      }));
    } catch (err) {
      showToast('error', err?.message || 'Không thể nén ảnh bộ sưu tập.');
    }
  };

  const handleRemovePhoto = (index) => {
    setFormData((prev) => ({
      ...prev,
      photos: (prev.photos || []).filter((_, i) => i !== index),
    }));
  };

  const handleToggleTech = (techName) => {
    const currentList = formData.techStack
      ? formData.techStack.split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    let nextList;
    const exists = currentList.some((t) => t.toLowerCase() === techName.toLowerCase());
    if (exists) {
      nextList = currentList.filter((t) => t.toLowerCase() !== techName.toLowerCase());
    } else {
      nextList = [...currentList, techName];
    }
    setFormData((prev) => ({ ...prev, techStack: nextList.join(', ') }));
  };

  const handleClearAllTech = () => {
    setFormData((prev) => ({ ...prev, techStack: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);

    const skillsArray = formData.techStack
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const updatePayload = {
      ...formData,
      description: formData.description || formData.subHeadline,
      techStack: formData.techStack,
      skills: skillsArray,
      photosExplicit: true,
    };

    try {
      const res = await companyApi.updateCompanyProfile(companyId, updatePayload);
      if (res.success) {
        if (res.company) {
          setAllCompanies((prev) => prev.map((c) => (String(c.id) === String(companyId) ? { ...c, ...res.company } : c)));
          setFormData((prev) => ({
            ...prev,
            cover: res.company.cover ?? prev.cover,
            logo: res.company.logo ?? prev.logo,
            photos: Array.isArray(res.company.photos) ? res.company.photos : prev.photos,
          }));
          if (user?.role !== 'ADMIN' && res.company.name && res.company.name !== user?.companyName) {
            updateUser({ companyName: res.company.name, displayName: res.company.name });
          }
        }
        setSavedSuccess(true);
        showToast('success', 'Đã lưu và cập nhật hồ sơ công ty.');
        setTimeout(() => setSavedSuccess(false), 4000);
      } else {
        showToast('error', res.error || 'Không thể lưu hồ sơ công ty.');
      }
    } catch (error) {
      showToast('error', error?.message || 'Không thể lưu hồ sơ công ty.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border" style={{ color: '#ea580c' }} role="status" />
        <p className="text-muted mt-2">Đang tải hồ sơ thương hiệu...</p>
      </div>
    );
  }

  if (noCompanyMatch && user?.role !== 'ADMIN') {
    return (
      <div className="ind-panel p-4">
        <h2 className="fs-5 fw-bold text-dark mb-2">Chưa liên kết hồ sơ doanh nghiệp</h2>
        <p className="text-muted small mb-3">
          Tài khoản Nhà tuyển dụng của bạn chưa được gắn với hồ sơ doanh nghiệp khớp trên hệ thống. Vui lòng liên hệ Quản trị viên để kiểm tra hoặc tạo hồ sơ doanh nghiệp cho tài khoản <strong>{user?.username}</strong>.
        </p>
        <div className="d-flex gap-2">
          <Link to="/employer/dashboard" className="ind-btn ind-btn-outline">
            Về Tổng quan
          </Link>
          <Link to="/support" className="ind-btn ind-btn-primary">
            Liên hệ hỗ trợ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="company-profile-page d-flex flex-column gap-4">
      <style>{`
        .company-profile-page .company-profile__section-title { color: #09090b; font-size: 14px; font-weight: 700; letter-spacing: -.01em; }
        .company-profile-page .company-profile__tech-grid { background: #fafafa !important; border-color: #e4e4e7 !important; border-radius: 6px !important; }
        .company-profile-page .company-profile__tech-card { min-height: 46px; border-radius: 6px !important; transition: border-color .12s, background-color .12s, color .12s; }
        .company-profile-page .company-profile__tech-card:hover { border-color: #09090b !important; background: #fafafa !important; }
        .company-profile-page .company-profile__tech-card.is-selected { background: #fff7ed !important; border-color: #ea580c !important; color: #c2410c !important; }
        .company-profile-page .company-profile__tech-card.is-selected .company-profile__tech-name { color: #c2410c; }
        .company-profile-page .company-profile__muted { color: #71717a !important; }
        .company-profile-page select.form-select { -webkit-appearance: none; -moz-appearance: none; appearance: none; }
      `}</style>
      <div>
        <div className="ind-page-head">
          <div>
            <h1 className="ind-page-title">Hồ sơ thương hiệu doanh nghiệp</h1>
            <p className="ind-panel-sub mb-0">
              Thông tin này hiển thị công khai trên trang chi tiết công ty <code>/companies</code> và các thẻ việc làm.
            </p>
          </div>
          <Link
            to={`/companies?id=${companyId}`}
            target="_blank"
            className="ind-action-link"
          >
            <span>Xem trang công ty #{companyId}</span>
            <FaExternalLinkAlt size={12} />
          </Link>
        </div>

        <div className="ind-primary-tabs mb-0">
          <Link to="/employer/dashboard" className="ind-primary-tab">
            Tổng quan tuyển dụng
          </Link>
          <Link to="/employer/jobs" className="ind-primary-tab">
            Tin tuyển dụng
          </Link>
          <Link to="/employer/applications" className="ind-primary-tab">
            Quản lý ứng viên
          </Link>
          <span className="ind-primary-tab active">
            Hồ sơ công ty
          </span>
        </div>
      </div>

      {/* Bộ chọn Doanh nghiệp: chỉ dành cho Admin (NTD chỉ được quản trị đúng công ty của mình) */}
      <div className="ind-form-shell" style={{ maxWidth: '780px', paddingBottom: '0' }}>
        {user?.role === 'ADMIN' ? (
          <div className="ind-form-section">
            <div className="d-flex align-items-center justify-content-between gap-2 mb-2 flex-wrap">
              <span className="fw-semibold small text-dark">Quản trị hồ sơ doanh nghiệp (Chế độ Admin)</span>
              <span className="badge bg-light text-muted border" style={{ fontSize: '11.5px' }}>
                {companySearch.trim()
                  ? `Tìm thấy ${filteredCompanies.length} / ${allCompanies.length} công ty`
                  : `${allCompanies.length} công ty`}{' '}
                · ID #{companyId}
              </span>
            </div>
            <div className="row g-2 align-items-center">
              <div className="col-12 col-md-5">
                <div className="input-group input-group-sm">
                  <span className="input-group-text">
                    <FaSearch size={12} />
                  </span>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Tìm công ty theo tên hoặc ID (VD: FPT, MB, 10)..."
                    value={companySearch}
                    onChange={(e) => setCompanySearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && filteredCompanies.length > 0) {
                        e.preventDefault();
                        selectCompany(filteredCompanies[0]);
                      }
                    }}
                  />
                  {companySearch && (
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      title="Xóa tìm kiếm"
                      onClick={() => setCompanySearch('')}
                    >
                      <FaTimes size={11} />
                    </button>
                  )}
                </div>
              </div>
              <div className="col-12 col-md-7">
                <select
                  className="form-select form-select-sm fw-bold"
                  style={{ color: '#ea580c' }}
                  value={filteredCompanies.some((c) => String(c.id) === String(companyId)) ? companyId : ''}
                  onChange={(e) => {
                    const target = allCompanies.find((c) => String(c.id) === String(e.target.value));
                    if (target) selectCompany(target);
                  }}
                >
                  {filteredCompanies.length === 0 ? (
                    <option value="" disabled>
                      Không tìm thấy công ty khớp "{companySearch}"
                    </option>
                  ) : (
                    <>
                      {!filteredCompanies.some((c) => String(c.id) === String(companyId)) && (
                        <option value="" disabled>
                          -- Chọn công ty ({filteredCompanies.length} kết quả, hoặc nhấn Enter) --
                        </option>
                      )}
                      {filteredCompanies.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.id} - {c.name || c.shortName}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            </div>
          </div>
        ) : (
          <div className="ind-form-section py-3">
            <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
              <div className="d-flex align-items-center gap-2">
                <FaBuilding style={{ color: '#ea580c' }} />
                <span className="small text-muted">Doanh nghiệp của bạn:</span>
                <strong className="small text-dark">{formData.name || user?.companyName}</strong>
              </div>
              <span className="ind-metric-pill" style={{ fontSize: '11.5px' }}>
                ID #{companyId} · Bảo vệ quyền sở hữu
              </span>
            </div>
          </div>
        )}
      </div>

      {savedSuccess && (
        <div className="ind-form-shell" style={{ maxWidth: '780px', paddingBottom: '0' }}>
          <div className="alert alert-success d-flex align-items-center gap-2 py-2 mb-3" style={{ borderRadius: '8px' }}>
            <FaCheckCircle className="text-success fs-5" />
            <div>
              <strong>Lưu thành công!</strong> Hồ sơ công ty và nhận diện thương hiệu đã được cập nhật đồng bộ.
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="ind-form-shell" style={{ maxWidth: '780px' }}>
        {/* Open Section 1: Nhận diện hình ảnh */}
        <div className="ind-form-section">
          <h2 className="ind-form-section-title">Nhận diện hình ảnh</h2>
          <p className="ind-form-section-sub">Ảnh bìa và logo đại diện hiển thị trên trang công ty.</p>

          <div className="mb-4 position-relative">
            <label className="form-label fw-semibold small company-profile__muted">Ảnh bìa toàn cảnh (1200×400):</label>
            <div
              style={{
                height: '185px',
                width: '100%',
                borderRadius: '8px',
                backgroundImage: `url('${formData.cover || '/images/companies/covers/fpt-cover.jpg'}')`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                border: '1px solid #e4e2e0',
                position: 'relative',
              }}
            >
              <label
                className="ind-btn ind-btn-outline position-absolute bottom-0 end-0 m-3"
                style={{ height: '32px', fontSize: '12.5px', cursor: 'pointer' }}
              >
                <FaCamera /> Thay đổi ảnh bìa
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => handleImageUpload('cover', e)}
                />
              </label>
            </div>
          </div>

          <div className="d-flex align-items-center gap-4 flex-wrap">
            <div
              className="bg-white border rounded d-flex align-items-center justify-content-center p-2"
              style={{ width: '88px', height: '88px', borderRadius: '8px' }}
            >
              <img
                src={formData.logo || '/images/companies/fpt.png'}
                alt="Logo"
                style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                onError={(e) => {
                  e.target.src = '/images/companies/fpt.png';
                }}
              />
            </div>
            <div className="flex-grow-1">
              <label className="form-label fw-semibold small company-profile__muted">Logo doanh nghiệp:</label>
              <div className="d-flex gap-2 flex-wrap">
                <label className="ind-btn ind-btn-outline" style={{ height: '34px', fontSize: '12.5px', cursor: 'pointer' }}>
                  <FaImage /> Chọn tệp logo
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => handleImageUpload('logo', e)}
                  />
                </label>
                <input
                  type="text"
                  name="logo"
                  className="form-control form-control-sm flex-grow-1"
                  style={{ borderRadius: '8px', minWidth: '200px' }}
                  placeholder="Hoặc nhập đường dẫn ảnh logo URL..."
                  value={formData.logo}
                  onChange={handleChange}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Open Section 2: Thông tin doanh nghiệp & Trụ sở */}
        <div className="ind-form-section">
          <h2 className="ind-form-section-title">Thông tin doanh nghiệp &amp; Trụ sở</h2>
          <p className="ind-form-section-sub">Thông tin cơ bản, quy mô và địa điểm làm việc chính.</p>

          <div className="row g-3">
            <div className="col-md-8">
              <label className="form-label fw-semibold small">Tên đầy đủ công ty / Tập đoàn *</label>
              <input
                type="text"
                name="name"
                className="form-control form-control-sm"
                style={{ borderRadius: '8px' }}
                required
                value={formData.name}
                onChange={handleChange}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold small">Tên viết tắt</label>
              <input
                type="text"
                name="shortName"
                className="form-control form-control-sm"
                style={{ borderRadius: '8px' }}
                value={formData.shortName}
                onChange={handleChange}
              />
            </div>

            <div className="col-md-4">
              <label className="form-label fw-semibold small">Lĩnh vực hoạt động</label>
              <input
                type="text"
                name="industry"
                className="form-control form-control-sm"
                style={{ borderRadius: '8px' }}
                value={formData.industry}
                onChange={handleChange}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold small">Quy mô nhân sự</label>
              <select
                name="size"
                className="form-select form-select-sm"
                style={{ borderRadius: '8px' }}
                value={formData.size}
                onChange={handleChange}
              >
                <option value="1 - 50 nhân sự">1 - 50 nhân sự</option>
                <option value="50 - 200 nhân sự">50 - 200 nhân sự</option>
                <option value="200 - 500 nhân sự">200 - 500 nhân sự</option>
                <option value="500 - 1.000 nhân sự">500 - 1.000 nhân sự</option>
                <option value="1.000 - 5.000 nhân sự">1.000 - 5.000 nhân sự</option>
                <option value="10.000+ nhân sự">10.000+ nhân sự</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label fw-semibold small">Website chính thức</label>
              <input
                type="url"
                name="website"
                className="form-control form-control-sm"
                style={{ borderRadius: '8px' }}
                value={formData.website}
                onChange={handleChange}
              />
            </div>

            <div className="col-12">
              <div className="d-flex align-items-center justify-content-between mb-1 flex-wrap gap-2">
                <label className="form-label fw-semibold small mb-0">
                  Địa chỉ trụ sở chính *
                </label>
                <div className="d-flex align-items-center gap-3">
                  {formData.location?.trim() && (
                    <>
                      <button
                        type="button"
                        className="ind-text-link ind-text-link--muted p-0"
                        style={{ fontSize: '12px' }}
                        onClick={() => setOpenMapPreview((o) => !o)}
                      >
                        {openMapPreview ? 'Ẩn bản đồ' : 'Xem trước bản đồ'}
                      </button>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(formData.location.trim())}`}
                        target="_blank"
                        rel="noreferrer"
                        className="ind-text-link p-0"
                        style={{ fontSize: '12px' }}
                      >
                        <span>Mở Google Maps</span>
                        <FaExternalLinkAlt size={10} />
                      </a>
                    </>
                  )}
                </div>
              </div>
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-white">
                  <FaMapMarkerAlt className="text-danger" />
                </span>
                <input
                  type="text"
                  name="location"
                  className="form-control"
                  style={{ borderRadius: '0 8px 8px 0' }}
                  required
                  placeholder="VD: Số 10 Phạm Văn Bạch, P. Dịch Vọng Hậu, Q. Cầu Giấy, Hà Nội"
                  value={formData.location}
                  onChange={handleChange}
                />
              </div>
              {openMapPreview && formData.location?.trim() && (
                <div
                  className="mt-2 overflow-hidden"
                  style={{ height: '200px', borderRadius: '8px', border: '1px solid #e4e2e0' }}
                >
                  <iframe
                    title="Xem trước vị trí trụ sở trên Google Maps"
                    src={`https://www.google.com/maps?q=${encodeURIComponent(formData.location.trim())}&output=embed`}
                    style={{ width: '100%', height: '100%', border: 'none' }}
                    loading="lazy"
                  />
                </div>
              )}
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold small">Mô hình làm việc (Work Model)</label>
              <select
                name="workModel"
                className="form-select form-select-sm"
                style={{ borderRadius: '8px' }}
                value={formData.workModel}
                onChange={handleChange}
              >
                <option value="Hybrid (3 ngày tại văn phòng, 2 ngày từ xa)">Mô hình Hybrid linh hoạt (3 ngày tại VP, 2 ngày từ xa)</option>
                <option value="Tại văn phòng toàn thời gian (100% On-site)">Tại văn phòng toàn thời gian (100% On-site)</option>
                <option value="Làm việc từ xa hoàn toàn (100% Remote)">Làm việc từ xa hoàn toàn (100% Remote)</option>
                <option value="Linh hoạt tự do (Flexible Hours & Location)">Linh hoạt tự do (Flexible Hours &amp; Location)</option>
              </select>
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold small">Tiêu đề chính (Headline / Slogan)</label>
              <input
                type="text"
                name="headline"
                className="form-control form-control-sm"
                style={{ borderRadius: '8px' }}
                placeholder="Ví dụ: Tại FPT, chúng tôi hiểu rõ tầm quan trọng của công nghệ..."
                value={formData.headline}
                onChange={handleChange}
              />
            </div>

            <div className="col-12">
              <label className="form-label fw-semibold small">Mô tả sứ mệnh (Sub-headline)</label>
              <textarea
                name="subHeadline"
                rows={3}
                className="form-control form-control-sm"
                style={{ borderRadius: '8px' }}
                placeholder="Ví dụ: Chúng tôi luôn tin tưởng rằng sự kết nối và đồng hành cùng các đội ngũ..."
                value={formData.subHeadline}
                onChange={handleChange}
              />
            </div>
          </div>
        </div>

        {/* Accordion 1 (Collapsible): Kho công nghệ & Kỹ năng */}
        <div className="ind-accordion">
          <button
            type="button"
            className="ind-accordion-btn"
            onClick={() => setOpenTechAcc((o) => !o)}
            aria-expanded={openTechAcc}
          >
            <div>
              <div>Kho công nghệ &amp; Kỹ năng</div>
              <div className="ind-accordion-meta">
                {formData.techStack
                  ? `${formData.techStack.split(',').filter((s) => s.trim()).length} công nghệ đã chọn`
                  : 'Chưa chọn công nghệ'}
              </div>
            </div>
            {openTechAcc ? <FaChevronUp size={13} className="text-muted" /> : <FaChevronDown size={13} className="text-muted" />}
          </button>

          <div className={`ind-accordion-body ${openTechAcc ? '' : 'd-none'}`}>
            <div className="d-flex align-items-center justify-content-between mb-2 flex-wrap gap-2">
              <div className="d-flex gap-2 flex-wrap">
                {[
                  { key: 'ENGINEERING', label: 'Engineering' },
                  { key: 'PRODUCT', label: 'Product & Design' },
                  { key: 'MARKETING', label: 'Sales & Marketing' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    className={`company-profile__pillar btn btn-sm py-1 px-3 fw-semibold ${
                      techPillar === tab.key ? 'btn-brand' : 'btn-outline-secondary'
                    }`}
                    style={{ fontSize: '12px' }}
                    onClick={() => setTechPillar(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-link btn-sm text-danger text-decoration-none p-0"
                style={{ fontSize: '11.5px' }}
                onClick={handleClearAllTech}
              >
                Xóa tất cả
              </button>
            </div>

            <div
              className="company-profile__tech-grid p-3 bg-light rounded border mb-3"
              style={{ maxHeight: '260px', overflowY: 'auto' }}
            >
              <div className="row g-2">
                {COMPANY_TECH_STACK.filter((t) => t.pillar === techPillar).map((tech) => {
                  const selected = formData.techStack
                    .toLowerCase()
                    .includes(tech.name.toLowerCase());
                  return (
                    <div key={tech.name} className="col-6 col-sm-4 col-md-3">
                      <button
                        type="button"
                        className={`company-profile__tech-card btn btn-sm w-100 d-flex align-items-center justify-content-between text-start p-2 transition-all ${selected ? 'is-selected' : 'btn-white bg-white border text-dark'}`}
                        style={{ fontSize: '12px' }}
                        onClick={() => handleToggleTech(tech.name)}
                      >
                        <div className="d-flex align-items-center gap-2 text-truncate">
                          <img
                            src={tech.logo}
                            alt={tech.name}
                            style={{ width: '18px', height: '18px', objectFit: 'contain' }}
                          />
                          <div className="text-truncate">
                            <div className="company-profile__tech-name fw-medium text-truncate">{tech.name}</div>
                            <div style={{ fontSize: '9.5px', opacity: 0.75 }}>{tech.category}</div>
                          </div>
                        </div>
                        {selected && <FaCheck size={10} className="shrink-0 ms-1" />}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <label className="form-label small text-muted mb-1">
              Công nghệ bổ sung khác (ngăn cách bởi dấu phẩy):
            </label>
            <input
              type="text"
              name="techStack"
              className="form-control form-control-sm"
              style={{ borderRadius: '8px' }}
              placeholder="Danh sách công nghệ đã chọn và bổ sung..."
              value={formData.techStack}
              onChange={handleChange}
            />
          </div>
        </div>

        {/* Accordion 2 (Collapsible): Bộ sưu tập ảnh văn phòng */}
        <div className="ind-accordion">
          <button
            type="button"
            className="ind-accordion-btn"
            onClick={() => setOpenGalleryAcc((o) => !o)}
            aria-expanded={openGalleryAcc}
          >
            <div>
              <div>Bộ sưu tập ảnh môi trường &amp; văn phòng</div>
              <div className="ind-accordion-meta">{(formData.photos || []).length} ảnh</div>
            </div>
            {openGalleryAcc ? <FaChevronUp size={13} className="text-muted" /> : <FaChevronDown size={13} className="text-muted" />}
          </button>

          <div className={`ind-accordion-body ${openGalleryAcc ? '' : 'd-none'}`}>
            <div className="d-flex align-items-center justify-content-between mb-2 flex-wrap gap-2">
              <span className="text-muted" style={{ fontSize: '12px' }}>
                Ảnh không gian làm việc, phòng họp, sự kiện hiển thị tại trang /companies
              </span>
              <label
                className="ind-btn ind-btn-outline"
                style={{ height: '32px', fontSize: '12.5px', cursor: 'pointer' }}
              >
                <FaCamera size={12} /> Thêm ảnh vào bộ sưu tập
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleAddPhoto}
                />
              </label>
            </div>

            <div className="d-flex flex-wrap gap-3 mt-3">
              {(formData.photos || []).map((imgUrl, idx) => (
                <div
                  key={idx}
                  className="position-relative border rounded overflow-hidden"
                  style={{ width: '130px', height: '90px', background: '#f8fafc' }}
                >
                  <img
                    src={imgUrl}
                    alt={`Gallery ${idx + 1}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  <button
                    type="button"
                    className="btn btn-danger btn-sm position-absolute top-0 end-0 m-1 p-0 d-flex align-items-center justify-content-center"
                    style={{ width: '22px', height: '22px', borderRadius: '50%', fontSize: '11px' }}
                    onClick={() => handleRemovePhoto(idx)}
                    title="Xóa ảnh này"
                  >
                    ×
                  </button>
                  <span
                    className="position-absolute bottom-0 start-0 bg-dark bg-opacity-75 text-white px-1.5 py-0.5"
                    style={{ fontSize: '9px' }}
                  >
                    Ảnh {idx + 1}
                  </span>
                </div>
              ))}

              {(!formData.photos || formData.photos.length === 0) && (
                <div
                  className="border border-dashed rounded p-3 text-center text-muted w-100"
                  style={{ background: '#faf9f8', fontSize: '12px', borderColor: '#d4d2d0' }}
                >
                  Chưa có ảnh riêng trong bộ sưu tập. Hệ thống sẽ hiển thị ảnh nhận diện mặc định.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer: Bare link + Single Solid Orange CTA */}
        <div className="ind-form-footer">
          <Link to={`/companies?id=${companyId}`} target="_blank" className="ind-text-link ind-text-link--muted">
            Xem trang công ty
          </Link>
          <button
            type="submit"
            className="ind-btn ind-btn-primary"
            style={{ height: '42px', padding: '0 22px', fontSize: '14px' }}
            disabled={saving}
          >
            {saving ? (
              <>
                <span className="spinner-border spinner-border-sm" />
                <span>Đang lưu...</span>
              </>
            ) : (
              <>
                <FaSave />
                <span>Lưu thông tin hồ sơ</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
