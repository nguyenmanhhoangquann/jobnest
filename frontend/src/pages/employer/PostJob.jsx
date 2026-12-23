import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { FaMagic, FaCheckCircle, FaArrowLeft, FaCheck, FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { COMPANY_TECH_STACK } from '../Companies.jsx';
import jobApi from '../../api/jobApi.js';
import aiApi from '../../api/aiApi.js';
import { showToast } from '../../components/common/ToastHost.jsx';
import { Spinner } from '../../components/common/Loading.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { toLocalDateInput } from '../../utils/textUtils.js';

function getDefaultDeadlineIso() {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return toLocalDateInput(d);
}

export default function PostJob() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [submitting, setSubmitting] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [loadingJob, setLoadingJob] = useState(isEdit);
  const [techPillar, setTechPillar] = useState('ENGINEERING');
  const [editingJobMeta, setEditingJobMeta] = useState({ status: '', rejectionReason: '' });
  const [openSkillsAcc, setOpenSkillsAcc] = useState(false);
  const [openAddressAcc, setOpenAddressAcc] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: '',
      category: 'cntt',
      department: 'Kỹ thuật & Phát triển phần mềm',
      skillsText: 'Java, Spring Boot, ReactJS, Docker',
      location: 'Hà Nội',
      address: 'Số 63 Lê Văn Lương, Cầu Giấy, Hà Nội',
      salaryText: '15 - 25 triệu',
      position: 'staff',
      jobType: 'FULL_TIME',
      experience: '1-year',
      deadline: getDefaultDeadlineIso(),
      description: '',
      requirements: '',
      benefits: '',
    },
  });

  useEffect(() => {
    if (id) {
      setLoadingJob(true);
      jobApi
        .getJobDetail(id)
        .then((job) => {
          let expVal = job.experience || '1-year';
          if (expVal === '1-2') expVal = '1-year';
          if (expVal === '2-5') expVal = '2-years';
          if (expVal === 'gt5') expVal = '5-plus';
          if (expVal === 'lt1' || expVal === 'none') expVal = 'none';

          setEditingJobMeta({
            status: String(job.status || 'ACTIVE').toUpperCase(),
            rejectionReason: job.rejectionReason || '',
          });
          reset({
            title: job.title || '',
            category: job.category?.slug || (typeof job.category === 'string' ? job.category : 'cntt'),
            department: job.department || 'Kỹ thuật & Phát triển phần mềm',
            skillsText: Array.isArray(job.skills) ? job.skills.join(', ') : (job.skills || 'Java, Spring Boot, Docker'),
            location: job.location || '',
            address: job.address || job.location || '',
            salaryText: job.salaryText || '',
            position: job.position || 'staff',
            jobType: job.jobType || 'FULL_TIME',
            experience: expVal,
            deadline: job.deadline ? String(job.deadline).split('T')[0] : getDefaultDeadlineIso(),
            description: job.description || '',
            requirements: job.requirements || '',
            benefits: job.benefits || '',
          });
        })
        .catch(() => {
          showToast('error', 'Không tìm thấy tin tuyển dụng cần sửa.');
          navigate('/employer/jobs');
        })
        .finally(() => {
          setLoadingJob(false);
        });
    }
  }, [id, reset, navigate]);

  const jobTitle = watch('title');

  // Tính năng AI tự động sinh JD (Mục 14.3 & 14.4 PDF)
  const handleGenerateAiJd = async () => {
    let titleVal = watch('title');
    if (!titleVal || !titleVal.trim()) {
      const inputEl = document.querySelector('input[placeholder*="Senior Frontend"]');
      if (inputEl && inputEl.value) {
        titleVal = inputEl.value;
        setValue('title', titleVal);
      }
    }

    if (!titleVal || !titleVal.trim()) {
      showToast('info', 'Vui lòng nhập Tiêu đề công việc trước khi tạo bằng AI!');
      return;
    }

    setGeneratingAi(true);
    try {
      const generated = await aiApi.generateJd({
        title: titleVal,
        keywords: watch('skillsText') || '',
        companyName: user?.companyName || '',
      });
      setValue('description', generated.description, { shouldDirty: true, shouldValidate: true });
      setValue('requirements', generated.requirements, { shouldDirty: true, shouldValidate: true });
      setValue('benefits', generated.benefits, { shouldDirty: true, shouldValidate: true });
      showToast('success', 'AI đã tạo thành công bản mô tả công việc hoàn chỉnh!');
    } catch (err) {
      showToast('error', 'Không thể tạo nội dung từ AI lúc này.');
    } finally {
      setGeneratingAi(false);
    }
  };

  const onSubmit = async (data) => {
    setSubmitting(true);
    const formattedData = {
      ...data,
      categoryId: Number(data.categoryId) || undefined,
      quantity: Number(data.quantity) || 1,
      skills: data.skillsText
        ? data.skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : ['Chuyên môn', 'Làm việc nhóm'],
    };
    try {
      if (isEdit) {
        const updated = await jobApi.updateJob(id, formattedData);
        const movedToPending = String(updated?.status || '').toUpperCase() === 'PENDING' && user?.role !== 'ADMIN';
        showToast(
          'success',
          movedToPending
            ? 'Đã cập nhật nội dung tin và gửi lại Ban quản trị kiểm duyệt!'
            : 'Cập nhật tin tuyển dụng thành công!'
        );
        navigate('/employer/jobs');
      } else {
        const created = await jobApi.createJob(formattedData);
        if (created?.aiRiskLevel === 'HIGH' || created?.aiRiskLevel === 'MEDIUM') {
          showToast(
            'error',
            `Tin đã gửi chờ duyệt nhưng AI cảnh báo (${created.aiRiskScore}/100): ${created.aiFlags || created.aiSummary}`,
            'CẢNH BÁO KIỂM DUYỆT AI',
            6000
          );
        } else {
          showToast('success', 'Đăng tin thành công! Tin đang ở trạng thái Chờ Admin duyệt.');
        }
        navigate('/employer/jobs');
      }
    } catch (err) {
      showToast('error', err?.response?.data?.message || err?.message || 'Lỗi khi lưu tin tuyển dụng.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ind-form-shell">
      <div className="mb-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="ind-text-link ind-text-link--muted px-0 mb-2"
        >
          <FaArrowLeft size={12} />
          <span>Quay lại</span>
        </button>
        <h1 className="ind-page-title" style={{ fontSize: '24px' }}>
          {isEdit ? 'Chỉnh sửa tin tuyển dụng' : 'Đăng tin tuyển dụng mới'}
        </h1>
        <p className="ind-panel-sub mb-0">
          {isEdit ? 'Cập nhật thông tin bài đăng tuyển dụng trên hệ thống' : 'Điền thông tin cốt lõi để xuất bản tin tuyển dụng trên JobNest'}
        </p>
      </div>

      {isEdit && !loadingJob && editingJobMeta.status === 'REJECTED' && (
        <div className="ind-row-warning-strip mb-3">
          <span>
            <strong>Tin này đã bị Quản trị viên từ chối:</strong>{' '}
            {editingJobMeta.rejectionReason || 'Nội dung chưa đáp ứng tiêu chuẩn kiểm duyệt.'} — Hãy chỉnh sửa thông tin và bấm <strong>Cập nhật &amp; gửi duyệt lại</strong>.
          </span>
        </div>
      )}

      {isEdit && !loadingJob && editingJobMeta.status === 'ACTIVE' && user?.role !== 'ADMIN' && (
        <div className="alert alert-warning py-2.5 px-3 mb-3 small" style={{ borderRadius: '10px' }}>
          <strong>Lưu ý kiểm duyệt:</strong> Khi bạn thay đổi nội dung chính (tiêu đề, mô tả, yêu cầu, lương, địa điểm) của tin đang tuyển, tin sẽ tự động chuyển về trạng thái <strong>Chờ Admin duyệt lại</strong>.
        </div>
      )}

      {loadingJob ? (
        <div className="ind-empty-state">
          <Spinner size="lg" className="my-3" />
          <p className="ind-empty-desc mb-0">Đang tải thông tin tin tuyển dụng...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)}>
          {/* Section 1 (Open): Thông tin cốt lõi */}
          <div className="ind-form-section">
            <h2 className="ind-form-section-title">Thông tin cốt lõi</h2>
            <p className="ind-form-section-sub">Các thông tin bắt buộc hiển thị trực tiếp cho ứng viên.</p>

            <div className="row g-3">
              <div className="col-12">
                <label className="form-label small fw-semibold">Tiêu đề công việc *</label>
                <input
                  type="text"
                  className={`form-control ${errors.title ? 'is-invalid' : ''}`}
                  placeholder="Ví dụ: Senior Frontend Developer (ReactJS)"
                  {...register('title', { required: 'Vui lòng nhập tiêu đề bài đăng' })}
                />
                {errors.title && <div className="invalid-feedback">{errors.title.message}</div>}
              </div>

              <div className="col-12 col-sm-6">
                <label className="form-label small fw-semibold">Ngành nghề *</label>
                <select className="form-select" {...register('category')}>
                  <option value="cntt">Công nghệ thông tin</option>
                  <option value="marketing">Marketing / Truyền thông</option>
                  <option value="kinh-doanh">Kinh doanh / Bán hàng</option>
                  <option value="thiet-ke">Thiết kế / Đồ họa</option>
                  <option value="ke-toan">Kế toán / Kiểm toán</option>
                  <option value="nhan-su">Nhân sự / Hành chính</option>
                  <option value="tai-chinh">Tài chính / Ngân hàng</option>
                  <option value="san-xuat">Sản xuất / Vận hành</option>
                </select>
              </div>

              <div className="col-12 col-sm-6">
                <label className="form-label small fw-semibold">Mức lương hiển thị *</label>
                <input
                  type="text"
                  className={`form-control ${errors.salaryText ? 'is-invalid' : ''}`}
                  placeholder="Ví dụ: 15 - 25 triệu hoặc Thỏa thuận"
                  {...register('salaryText', { required: 'Vui lòng nhập mức lương' })}
                />
              </div>

              <div className="col-12 col-sm-6">
                <label className="form-label small fw-semibold">Khu vực / Tỉnh thành *</label>
                <input
                  type="text"
                  className={`form-control ${errors.location ? 'is-invalid' : ''}`}
                  placeholder="Ví dụ: Hà Nội hoặc TP. Hồ Chí Minh"
                  {...register('location', { required: 'Vui lòng nhập khu vực làm việc' })}
                />
              </div>

              <div className="col-12 col-sm-6">
                <label className="form-label small fw-semibold">Hạn nộp hồ sơ *</label>
                <input type="date" className="form-control" {...register('deadline')} />
              </div>
            </div>
          </div>

          {/* Section 2 (Open): Mô tả công việc (JD) */}
          <div className="ind-form-section">
            <div className="d-flex align-items-start justify-content-between flex-wrap gap-2 mb-3">
              <div>
                <h2 className="ind-form-section-title">Mô tả công việc (JD)</h2>
                <p className="ind-form-section-sub mb-0">Trách nhiệm, yêu cầu năng lực và quyền lợi đãi ngộ.</p>
              </div>
              <button
                type="button"
                className="ind-btn ind-btn-outline"
                style={{ height: '32px', fontSize: '12.5px' }}
                onClick={handleGenerateAiJd}
                disabled={generatingAi}
              >
                {generatingAi ? <Spinner size="sm" /> : <FaMagic size={11} />}
                <span>Gợi ý JD bằng AI</span>
              </button>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Mô tả công việc *</label>
              <textarea
                className={`form-control ${errors.description ? 'is-invalid' : ''}`}
                rows={4}
                placeholder="- Thực hiện phát triển tính năng sản phẩm...&#10;- Phối hợp cùng đội ngũ kỹ thuật..."
                {...register('description', { required: 'Vui lòng nhập mô tả công việc' })}
              />
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold">Yêu cầu ứng viên *</label>
              <textarea
                className={`form-control ${errors.requirements ? 'is-invalid' : ''}`}
                rows={4}
                placeholder="- Có kinh nghiệm làm việc thực tế...&#10;- Thành thạo các kỹ năng chuyên môn..."
                {...register('requirements', { required: 'Vui lòng nhập yêu cầu ứng viên' })}
              />
            </div>

            <div>
              <label className="form-label small fw-semibold">Quyền lợi được hưởng</label>
              <textarea
                className="form-control"
                rows={3}
                placeholder="- Thu nhập cạnh tranh theo năng lực...&#10;- Đầy đủ chế độ bảo hiểm và đãi ngộ..."
                {...register('benefits')}
              />
            </div>
          </div>

          {/* Accordion 1 (Collapsible): Kỹ năng, Phòng ban & Cấp bậc */}
          <div className="ind-accordion">
            <button
              type="button"
              className="ind-accordion-btn"
              onClick={() => setOpenSkillsAcc((o) => !o)}
              aria-expanded={openSkillsAcc}
            >
              <div>
                <div>Kỹ năng, Phòng ban &amp; Cấp bậc</div>
                <div className="ind-accordion-meta">
                  {watch('department')} · {watch('skillsText') ? `${watch('skillsText').split(',').filter((s) => s.trim()).length} kỹ năng` : 'Tùy chọn'}
                </div>
              </div>
              {openSkillsAcc ? <FaChevronUp size={13} className="text-muted" /> : <FaChevronDown size={13} className="text-muted" />}
            </button>

            <div className={`ind-accordion-body ${openSkillsAcc ? '' : 'd-none'}`}>
              <div className="row g-3 mb-3">
                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">Phòng ban tuyển dụng</label>
                  <select className="form-select" {...register('department')}>
                    <option value="Kỹ thuật & Phát triển phần mềm">Kỹ thuật & Phát triển phần mềm</option>
                    <option value="Hạ tầng Cloud & DevOps">Hạ tầng Cloud & DevOps</option>
                    <option value="Trí tuệ nhân tạo (AI & Data)">Trí tuệ nhân tạo (AI & Data)</option>
                    <option value="Kiểm thử phần mềm (QA / QC / Tester)">Kiểm thử phần mềm (QA / QC / Tester)</option>
                    <option value="Quản lý dự án & Cầu nối">Quản lý dự án & Cầu nối</option>
                    <option value="Khách hàng Doanh nghiệp & B2B">Khách hàng Doanh nghiệp & B2B</option>
                    <option value="An toàn thông tin & An ninh mạng">An toàn thông tin & An ninh mạng</option>
                    <option value="Marketing & Quản trị thương hiệu">Marketing & Quản trị thương hiệu</option>
                  </select>
                </div>

                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">Cấp bậc</label>
                  <select className="form-select" {...register('position')}>
                    <option value="staff">Nhân viên</option>
                    <option value="specialist">Chuyên viên</option>
                    <option value="lead">Trưởng nhóm / Quản lý</option>
                    <option value="intern">Thực tập sinh</option>
                  </select>
                </div>

                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">Hình thức làm việc</label>
                  <select className="form-select" {...register('jobType')}>
                    <option value="FULL_TIME">Toàn thời gian (Full time)</option>
                    <option value="PART_TIME">Bán thời gian (Part time)</option>
                    <option value="INTERN">Thực tập sinh</option>
                  </select>
                </div>

                <div className="col-12 col-sm-6">
                  <label className="form-label small fw-semibold">Kinh nghiệm yêu cầu</label>
                  <select className="form-select" {...register('experience')}>
                    <option value="none">Không yêu cầu</option>
                    <option value="1-year">1 năm</option>
                    <option value="2-years">2 năm</option>
                    <option value="3-years">3 năm</option>
                    <option value="5-plus">Trên 5 năm</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="form-label small fw-semibold d-flex justify-content-between align-items-center mb-1">
                  <span>Kỹ năng &amp; Ngôn ngữ công nghệ</span>
                  <span className="text-muted" style={{ fontSize: '11px' }}>Click icon để chọn nhanh</span>
                </label>

                <div className="d-flex gap-1.5 mb-2 flex-wrap">
                  {[
                    { key: 'ENGINEERING', label: 'Engineering' },
                    { key: 'PRODUCT', label: 'Product & Design' },
                    { key: 'MARKETING', label: 'Sales & Mkt' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      className={`btn btn-sm py-1 px-2.5 ${
                        techPillar === t.key ? 'btn-brand' : 'btn-outline-secondary'
                      }`}
                      style={{ fontSize: '12px' }}
                      onClick={() => setTechPillar(t.key)}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div
                  className="job-tech-picker p-2 bg-light rounded border mb-2"
                  style={{ maxHeight: '160px', overflowY: 'auto' }}
                >
                  <div className="row g-1">
                    {COMPANY_TECH_STACK.filter((t) => t.pillar === techPillar).map((tech) => {
                      const currentVal = watch('skillsText') || '';
                      const isSelected = currentVal
                        .toLowerCase()
                        .includes(tech.name.toLowerCase());
                      return (
                        <div key={tech.name} className="col-6 col-sm-4">
                          <button
                            type="button"
                            className={`job-tech-button btn btn-sm w-100 d-flex align-items-center justify-content-between text-start p-1.5 ${isSelected ? 'is-selected' : 'bg-white border text-dark'}`}
                            style={{ fontSize: '11px' }}
                            onClick={() => {
                              const list = currentVal
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean);
                              let next;
                              if (isSelected) {
                                next = list.filter((s) => s.toLowerCase() !== tech.name.toLowerCase());
                              } else {
                                next = [...list, tech.name];
                              }
                              setValue('skillsText', next.join(', '), { shouldValidate: true });
                            }}
                          >
                            <div className="d-flex align-items-center gap-1.5 text-truncate">
                              <img
                                src={tech.logo}
                                alt={tech.name}
                                style={{ width: '14px', height: '14px', objectFit: 'contain' }}
                              />
                              <span className="text-truncate">{tech.name}</span>
                            </div>
                            {isSelected && <FaCheck size={8} />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Gõ tay bổ sung nếu kho trên chưa có (VD: VueJS, Next.js, Golang...)"
                  {...register('skillsText')}
                />
              </div>
            </div>
          </div>

          {/* Accordion 2 (Collapsible): Địa chỉ cụ thể & Bản đồ Google Maps */}
          <div className="ind-accordion">
            <button
              type="button"
              className="ind-accordion-btn"
              onClick={() => setOpenAddressAcc((o) => !o)}
              aria-expanded={openAddressAcc}
            >
              <div>
                <div>Địa chỉ làm việc cụ thể &amp; Bản đồ</div>
                <div className="ind-accordion-meta">
                  {watch('address') || 'Tùy chọn'}
                </div>
              </div>
              {openAddressAcc ? <FaChevronUp size={13} className="text-muted" /> : <FaChevronDown size={13} className="text-muted" />}
            </button>

            <div className={`ind-accordion-body ${openAddressAcc ? '' : 'd-none'}`}>
              <label className="form-label small fw-semibold">Địa chỉ trụ sở / Văn phòng làm việc cụ thể</label>
              <input
                type="text"
                className="form-control"
                placeholder="Ví dụ: Số 63 Lê Văn Lương, P. Trung Hòa, Q. Cầu Giấy, Hà Nội"
                {...register('address')}
              />
              {openAddressAcc && watch('address') && (
                <div className="mt-2 rounded-3 overflow-hidden border" style={{ height: '160px' }}>
                  <iframe
                    title="Xem trước bản đồ Google Maps"
                    src={`https://www.google.com/maps?q=${encodeURIComponent(watch('address'))}&output=embed`}
                    style={{ width: '100%', height: '100%', border: 'none' }}
                    loading="lazy"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Footer: Cancel text link + Single Solid Orange CTA */}
          <div className="ind-form-footer">
            <button
              type="button"
              className="ind-text-link ind-text-link--muted"
              onClick={() => navigate(-1)}
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="ind-btn ind-btn-primary"
              style={{ height: '42px', padding: '0 22px', fontSize: '14px' }}
              disabled={submitting}
            >
              {submitting ? (
                <Spinner size="sm" />
              ) : (
                <>
                  <FaCheckCircle />
                  <span>
                    {isEdit
                      ? editingJobMeta.status === 'REJECTED'
                        ? 'Cập nhật & gửi duyệt lại'
                        : 'Lưu thay đổi'
                      : 'Xuất bản tin tuyển dụng'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
