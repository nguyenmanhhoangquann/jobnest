import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LuBriefcase, LuSave, LuCheck, LuX } from 'react-icons/lu';
import { useAuth } from '../../context/AuthContext.jsx';
import userApi from '../../api/userApi.js';
import { showToast } from '../../components/common/ToastHost.jsx';
import { Spinner } from '../../components/common/Loading.jsx';

const DEFAULT_PREFERENCES = {
  status: 'actively_looking', // actively_looking | open_to_offers | not_interested
  desiredTitles: 'Fullstack Developer, Frontend ReactJS',
  bio: 'Lập trình viên đam mê công nghệ mới, hướng tới xây dựng sản phẩm chất lượng cao với hiệu năng tối ưu.',
  experienceLevel: 'junior',
  workTypes: ['FULL_TIME'],
  workplaceSettings: ['HYBRID', 'REMOTE'],
  locations: ['Hà Nội'],
  targetSalaryMin: 18,
  skills: ['ReactJS', 'JavaScript', 'TypeScript', 'Java', 'Spring Boot', 'MySQL', 'Git'],
  industries: ['Công nghệ thông tin / Phần mềm', 'Fintech & Ngân hàng số'],
};

const SUGGESTED_SKILLS = [
  'ReactJS',
  'Vue.js',
  'TypeScript',
  'Node.js',
  'Java',
  'Spring Boot',
  'Python',
  'Docker',
  'Kubernetes',
  'AWS',
  'MySQL',
  'PostgreSQL',
  'RESTful API',
  'Tailwind CSS',
  'Next.js',
];

const INDUSTRIES_LIST = [
  'Công nghệ thông tin / Phần mềm',
  'Fintech & Ngân hàng số',
  'Thương mại điện tử (E-commerce)',
  'Marketing & Quảng cáo số',
  'Sản xuất & Kỹ thuật',
  'Giáo dục trực tuyến (EdTech)',
  'Y tế & Chăm sóc sức khỏe (HealthTech)',
];

function getPrefStorageKey(userId) {
  return `jn_job_preferences_u_${userId || 'guest'}`;
}

export default function JobPreferences() {
  const { user } = useAuth();
  const storageKey = getPrefStorageKey(user?.id);

  const [formData, setFormData] = useState(() => {
    try {
      const saved =
        localStorage.getItem(getPrefStorageKey(user?.id)) ||
        localStorage.getItem('jn_job_preferences');
      if (saved) return { ...DEFAULT_PREFERENCES, ...JSON.parse(saved) };
    } catch {
      // Fallback to default
    }
    return DEFAULT_PREFERENCES;
  });

  const [skillInput, setSkillInput] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    userApi
      .getPreferences()
      .then((prefs) => {
        if (!active || !prefs || Object.keys(prefs).length === 0) return;
        const merged = { ...DEFAULT_PREFERENCES, ...prefs };
        setFormData(merged);
        try {
          localStorage.setItem(storageKey, JSON.stringify(merged));
        } catch {}
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [storageKey]);

  const userName = user?.displayName || user?.fullName || user?.username || 'Ứng viên';

  const handleStatusChange = (status) => {
    setFormData((prev) => ({ ...prev, status }));
  };

  const toggleWorkType = (type) => {
    setFormData((prev) => {
      const exists = prev.workTypes.includes(type);
      return {
        ...prev,
        workTypes: exists
          ? prev.workTypes.filter((t) => t !== type)
          : [...prev.workTypes, type],
      };
    });
  };

  const toggleSetting = (setting) => {
    setFormData((prev) => {
      const exists = prev.workplaceSettings.includes(setting);
      return {
        ...prev,
        workplaceSettings: exists
          ? prev.workplaceSettings.filter((s) => s !== setting)
          : [...prev.workplaceSettings, setting],
      };
    });
  };

  const toggleLocation = (loc) => {
    setFormData((prev) => {
      const exists = prev.locations.includes(loc);
      return {
        ...prev,
        locations: exists
          ? prev.locations.filter((l) => l !== loc)
          : [...prev.locations, loc],
      };
    });
  };

  const toggleIndustry = (ind) => {
    setFormData((prev) => {
      const exists = prev.industries.includes(ind);
      return {
        ...prev,
        industries: exists
          ? prev.industries.filter((i) => i !== ind)
          : [...prev.industries, ind],
      };
    });
  };

  const handleAddSkill = (skill) => {
    const trimmed = skill.trim();
    if (!trimmed) return;
    if (!formData.skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setFormData((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
    }
    setSkillInput('');
  };

  const handleRemoveSkill = (skillToRemove) => {
    setFormData((prev) => ({
      ...prev,
      skills: prev.skills.filter((s) => s !== skillToRemove),
    }));
  };

  const handleSkillKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      handleAddSkill(skillInput);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await userApi.savePreferences(formData);
      try {
        localStorage.setItem(storageKey, JSON.stringify(formData));
      } catch {}
      showToast('success', 'Đã lưu nguyện vọng nghề nghiệp lên máy chủ thành công!', 'THÀNH CÔNG');
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể lưu nguyện vọng lúc này.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ind-form-shell" style={{ maxWidth: '780px' }}>
      {/* Indeed Editorial Page Header */}
      <div className="ind-page-head">
        <div>
          <h1 className="ind-page-title">Nguyện vọng tìm việc</h1>
          <p className="ind-panel-sub">
            Xin chào <strong>{userName}</strong>. Thiết lập mục tiêu nghề nghiệp, mức lương kỳ vọng và kỹ năng để JobNest gợi ý việc làm phù hợp.
          </p>
        </div>

        <Link to="/jobs" className="ind-btn ind-btn-outline">
          <LuBriefcase size={14} />
          <span>Khám phá việc làm</span>
        </Link>
      </div>

      <form onSubmit={handleSave}>
        {/* Section 1: Trạng thái tìm việc */}
        <div className="ind-form-section">
          <h2 className="ind-form-section-title">Trạng thái tìm việc hiện tại</h2>
          <p className="ind-form-section-sub">
            Nhà tuyển dụng sẽ biết được mức độ sẵn sàng chuyển việc của bạn khi tiếp cận hồ sơ.
          </p>

          <div className="ind-status-option-grid">
            <button
              type="button"
              className={`ind-status-option ${formData.status === 'actively_looking' ? 'is-active' : ''}`}
              onClick={() => handleStatusChange('actively_looking')}
            >
              <div className="ind-status-option-title">
                <span className="ind-dot is-green" />
                <span>Đang tích cực tìm việc</span>
              </div>
              <p className="ind-status-option-desc">
                Sẵn sàng phỏng vấn và nhận offer việc làm ngay trong thời gian này.
              </p>
            </button>

            <button
              type="button"
              className={`ind-status-option ${formData.status === 'open_to_offers' ? 'is-active' : ''}`}
              onClick={() => handleStatusChange('open_to_offers')}
            >
              <div className="ind-status-option-title">
                <span className="ind-dot is-amber" />
                <span>Mở lòng với cơ hội tốt</span>
              </div>
              <p className="ind-status-option-desc">
                Hiện vẫn đang đi làm nhưng muốn lắng nghe các cơ hội đãi ngộ hấp dẫn hơn.
              </p>
            </button>

            <button
              type="button"
              className={`ind-status-option ${formData.status === 'not_interested' ? 'is-active' : ''}`}
              onClick={() => handleStatusChange('not_interested')}
            >
              <div className="ind-status-option-title">
                <span className="ind-dot is-gray" />
                <span>Tạm thời chưa có nhu cầu</span>
              </div>
              <p className="ind-status-option-desc">
                Đang hài lòng với công việc hiện tại và tạm hạn chế nhận đề xuất mới.
              </p>
            </button>
          </div>
        </div>

        {/* Section 2: Chức danh mục tiêu & Cấp bậc */}
        <div className="ind-form-section">
          <h2 className="ind-form-section-title">Chức danh mục tiêu &amp; Cấp bậc</h2>
          <p className="ind-form-section-sub">
            Những vai trò công việc bạn muốn theo đuổi tiếp theo trong sự nghiệp.
          </p>

          <div className="mb-3">
            <label className="ind-label">Chức danh hoặc từ khóa công việc mong muốn</label>
            <input
              type="text"
              className="ind-input"
              placeholder="Ví dụ: Frontend Engineer, Java Backend Developer, Fullstack Web..."
              value={formData.desiredTitles}
              onChange={(e) => setFormData({ ...formData, desiredTitles: e.target.value })}
            />
            <div className="ind-field-hint">
              Ngăn cách các chức danh bằng dấu phẩy để hệ thống tối ưu bộ lọc.
            </div>
          </div>

          <div className="mb-3">
            <label className="ind-label">Cấp bậc kinh nghiệm mong muốn</label>
            <div className="ind-chip-group">
              {[
                { id: 'intern', label: 'Thực tập sinh / Mới ra trường' },
                { id: 'junior', label: 'Junior (1 - 2 năm)' },
                { id: 'mid', label: 'Mid-level (2 - 5 năm)' },
                { id: 'senior', label: 'Senior (5+ năm)' },
                { id: 'lead', label: 'Trưởng nhóm / Quản lý' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`ind-chip ${formData.experienceLevel === item.id ? 'is-active' : ''}`}
                  onClick={() => setFormData({ ...formData, experienceLevel: item.id })}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="ind-label">Giới thiệu ngắn gọn về bản thân (Bio)</label>
            <textarea
              className="ind-textarea"
              rows={3}
              placeholder="Tóm tắt ngắn về kinh nghiệm, định hướng và thế mạnh nổi bật của bạn..."
              value={formData.bio}
              onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
            />
          </div>
        </div>

        {/* Section 3: Hình thức làm việc & Địa điểm */}
        <div className="ind-form-section">
          <h2 className="ind-form-section-title">Hình thức làm việc &amp; Địa điểm</h2>
          <p className="ind-form-section-sub">
            Lựa chọn chế độ làm việc và khu vực địa lý phù hợp với bạn.
          </p>

          <div className="row g-3 mb-3">
            <div className="col-12 col-md-6">
              <label className="ind-label">Loại hình hợp đồng</label>
              <div className="ind-chip-group">
                {[
                  { id: 'FULL_TIME', label: 'Toàn thời gian' },
                  { id: 'PART_TIME', label: 'Bán thời gian' },
                  { id: 'INTERN', label: 'Thực tập' },
                  { id: 'CONTRACT', label: 'Freelance / Hợp đồng' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`ind-chip ${formData.workTypes.includes(item.id) ? 'is-active' : ''}`}
                    onClick={() => toggleWorkType(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="col-12 col-md-6">
              <label className="ind-label">Chế độ văn phòng</label>
              <div className="ind-chip-group">
                {[
                  { id: 'REMOTE', label: 'Từ xa (Remote)' },
                  { id: 'HYBRID', label: 'Linh hoạt (Hybrid)' },
                  { id: 'ONSITE', label: 'Tại văn phòng (On-site)' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`ind-chip ${formData.workplaceSettings.includes(item.id) ? 'is-active' : ''}`}
                    onClick={() => toggleSetting(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="ind-label">Khu vực ưu tiên làm việc</label>
            <div className="ind-chip-group">
              {['Hà Nội', 'TP. Hồ Chí Minh', 'Đà Nẵng', 'Hải Phòng', 'Cần Thơ', 'Toàn quốc'].map(
                (loc) => (
                  <button
                    key={loc}
                    type="button"
                    className={`ind-chip ${formData.locations.includes(loc) ? 'is-active' : ''}`}
                    onClick={() => toggleLocation(loc)}
                  >
                    {loc}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        {/* Section 4: Mức lương kỳ vọng */}
        <div className="ind-form-section">
          <h2 className="ind-form-section-title">Mức lương mong muốn</h2>
          <p className="ind-form-section-sub">
            Mức lương tối thiểu bạn mong muốn nhận được khi chuyển việc.
          </p>

          <div className="d-flex flex-wrap align-items-center gap-3">
            <div className="d-inline-flex align-items-center gap-2">
              <input
                type="number"
                min="5"
                max="150"
                step="1"
                className="ind-input fw-bold"
                style={{ width: '110px' }}
                value={formData.targetSalaryMin}
                onChange={(e) =>
                  setFormData({ ...formData, targetSalaryMin: Number(e.target.value) || 0 })
                }
              />
              <span style={{ fontSize: '13.5px', fontWeight: 600, color: '#2d2d2d' }}>
                triệu VNĐ / tháng
              </span>
            </div>
            <span style={{ fontSize: '12.5px', color: '#595959' }}>
              Tương đương khoảng{' '}
              <strong>{(formData.targetSalaryMin * 12).toLocaleString()} triệu VNĐ / năm</strong>{' '}
              (chưa gồm thưởng &amp; lương tháng 13).
            </span>
          </div>
        </div>

        {/* Section 5: Kỹ năng cốt lõi */}
        <div className="ind-form-section">
          <h2 className="ind-form-section-title">Kỹ năng &amp; Công nghệ thế mạnh</h2>
          <p className="ind-form-section-sub">
            Thêm các ngôn ngữ, framework, công cụ bạn thành thạo để nhận gợi ý việc làm chính xác.
          </p>

          <div className="ind-tag-box mb-3">
            {formData.skills.map((skill) => (
              <span key={skill} className="ind-tag-pill">
                <span>{skill}</span>
                <button
                  type="button"
                  className="ind-tag-remove"
                  onClick={() => handleRemoveSkill(skill)}
                  aria-label={`Xóa ${skill}`}
                >
                  <LuX size={12} />
                </button>
              </span>
            ))}
            <input
              type="text"
              className="ind-tag-input"
              placeholder="Nhập kỹ năng rồi bấm Enter (VD: Docker, AWS...)"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={handleSkillKeyDown}
            />
          </div>

          <div className="ind-field-hint mb-2">Gợi ý kỹ năng phổ biến:</div>
          <div className="d-flex flex-wrap gap-2">
            {SUGGESTED_SKILLS.map((s) => (
              <button
                key={s}
                type="button"
                className="ind-quick-skill"
                onClick={() => handleAddSkill(s)}
              >
                + {s}
              </button>
            ))}
          </div>
        </div>

        {/* Section 6: Ngành nghề quan tâm */}
        <div className="ind-form-section">
          <h2 className="ind-form-section-title">Lĩnh vực doanh nghiệp quan tâm</h2>
          <p className="ind-form-section-sub">
            Chọn các ngành nghề bạn muốn làm việc hoặc phát triển chuyên môn.
          </p>

          <div className="ind-chip-group">
            {INDUSTRIES_LIST.map((ind) => (
              <button
                key={ind}
                type="button"
                className={`ind-chip ${formData.industries.includes(ind) ? 'is-active' : ''}`}
                onClick={() => toggleIndustry(ind)}
              >
                {ind}
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Form Footer */}
        <div className="ind-form-footer justify-content-between flex-wrap">
          <span style={{ fontSize: '12.5px', color: '#595959' }}>
            {savedSuccess ? (
              <span className="fw-semibold d-inline-flex align-items-center gap-1" style={{ color: '#15803d' }}>
                <LuCheck size={14} /> Đã lưu nguyện vọng thành công!
              </span>
            ) : (
              'Thay đổi sẽ được áp dụng ngay cho gợi ý việc làm của bạn.'
            )}
          </span>

          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              className="ind-btn ind-btn-outline"
              onClick={() => {
                setFormData(DEFAULT_PREFERENCES);
                showToast('info', 'Đã đặt lại về mặc định.');
              }}
            >
              Đặt lại mặc định
            </button>
            <button type="submit" className="ind-btn ind-btn-primary" disabled={saving}>
              {saving ? <Spinner size="sm" /> : <LuSave size={14} />}
              <span>Lưu nguyện vọng</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
