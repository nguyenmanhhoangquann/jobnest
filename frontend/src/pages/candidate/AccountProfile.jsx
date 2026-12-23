import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LuUser,
  LuLock,
  LuSave,
  LuFileText,
  LuSlidersHorizontal,
  LuCheck,
} from 'react-icons/lu';
import { useAuth } from '../../context/AuthContext.jsx';
import userApi from '../../api/userApi.js';
import { showToast } from '../../components/common/ToastHost.jsx';
import { Spinner } from '../../components/common/Loading.jsx';

const ROLE_LABELS = {
  ADMIN: 'Quản trị viên',
  EMPLOYER: 'Nhà tuyển dụng',
  CANDIDATE: 'Người tìm việc',
};

export default function AccountProfile() {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState('profile'); // profile | password
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    displayName: user?.displayName || '',
    email: user?.email || '',
    phone: user?.phone || '',
    avatarUrl: user?.avatarUrl || '',
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    userApi
      .getMe()
      .then((me) => {
        if (!active || !me) return;
        setProfileForm({
          fullName: me.fullName || '',
          displayName: me.displayName || '',
          email: me.email || '',
          phone: me.phone || '',
          avatarUrl: me.avatarUrl || '',
        });
        updateUser(me);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.fullName.trim()) {
      showToast('error', 'Họ và tên không được để trống.');
      return;
    }
    const cleanPhone = String(profileForm.phone || '').replace(/[\s.-]+/g, '').trim();
    if (cleanPhone && !/^0[0-9]{9}$/.test(cleanPhone)) {
      showToast('error', 'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0 (VD: 0978399177).');
      return;
    }
    setSaving(true);
    try {
      const res = await userApi.updateMe({ ...profileForm, phone: cleanPhone });
      if (res?.user) {
        updateUser(res.user);
      }
      showToast('success', res?.message || 'Cập nhật thông tin cá nhân thành công!');
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Không thể cập nhật thông tin.';
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!passwordForm.currentPassword) {
      showToast('error', 'Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      showToast('error', 'Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showToast('error', 'Xác nhận mật khẩu mới không khớp.');
      return;
    }
    setSaving(true);
    try {
      const res = await userApi.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      showToast('success', res?.message || 'Đổi mật khẩu thành công!');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Không thể đổi mật khẩu.';
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const roleText = ROLE_LABELS[user?.role] || 'Thành viên JobNest';

  return (
    <div className="ind-form-shell">
      <div className="ind-page-head">
        <div>
          <h1 className="ind-page-title">Tài khoản &amp; Thông tin cá nhân</h1>
          <p className="ind-panel-sub">
            Cập nhật thông tin liên hệ và bảo mật tài khoản JobNest của bạn.
          </p>
        </div>

        {user?.role === 'CANDIDATE' && (
          <div className="d-flex align-items-center gap-2">
            <Link to="/profile/job-preferences" className="ind-text-link ind-text-link--muted">
              <LuSlidersHorizontal size={14} />
              <span>Nguyện vọng</span>
            </Link>
            <Link to="/candidate/resumes" className="ind-action-link">
              <LuFileText size={14} />
              <span>Kho CV của tôi</span>
            </Link>
          </div>
        )}
      </div>

      {/* Indeed Flat Hairline Tabs */}
      <div className="ind-status-tabs">
        <button
          type="button"
          className={`ind-status-tab ${activeTab === 'profile' ? 'active' : ''}`}
          onClick={() => setActiveTab('profile')}
        >
          <LuUser size={14} />
          <span>Thông tin cá nhân</span>
        </button>
        <span className="ind-status-sep" aria-hidden="true" />
        <button
          type="button"
          className={`ind-status-tab ${activeTab === 'password' ? 'active' : ''}`}
          onClick={() => setActiveTab('password')}
        >
          <LuLock size={14} />
          <span>Đổi mật khẩu</span>
        </button>
      </div>

      {loading ? (
        <div className="ind-form-section text-center py-5">
          <Spinner size="md" />
          <p className="ind-panel-sub mt-2">Đang tải thông tin tài khoản...</p>
        </div>
      ) : activeTab === 'profile' ? (
        <form onSubmit={handleSaveProfile}>
          <div className="ind-form-section">
            <div
              className="d-flex align-items-center gap-3 pb-3 mb-3"
              style={{ borderBottom: '1px solid #efeeec' }}
            >
              <div
                className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0 overflow-hidden"
                style={{ width: '52px', height: '52px', background: '#2d2d2d', fontSize: '18px' }}
              >
                {profileForm.avatarUrl ? (
                  <img
                    src={profileForm.avatarUrl}
                    alt={profileForm.fullName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : (
                  (profileForm.fullName || user?.username || 'U').charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <div className="fw-bold text-dark" style={{ fontSize: '15px' }}>
                  {profileForm.fullName || user?.username}
                </div>
                <div className="text-muted" style={{ fontSize: '12.5px' }}>
                  @{user?.username} · {roleText}
                </div>
              </div>
            </div>

            <div className="row g-3">
              <div className="col-12 col-md-6">
                <label className="ind-label">Họ và tên *</label>
                <input
                  type="text"
                  className="ind-input"
                  required
                  value={profileForm.fullName}
                  onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                />
              </div>
              <div className="col-12 col-md-6">
                <label className="ind-label">Tên hiển thị</label>
                <input
                  type="text"
                  className="ind-input"
                  value={profileForm.displayName}
                  onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                />
              </div>
              <div className="col-12 col-md-6">
                <label className="ind-label">Email liên hệ</label>
                <input
                  type="email"
                  className="ind-input"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                />
              </div>
              <div className="col-12 col-md-6">
                <label className="ind-label">Số điện thoại</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  className="ind-input"
                  placeholder="VD: 0978399177"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                />
              </div>
              <div className="col-12">
                <label className="ind-label">Đường dẫn ảnh đại diện (Avatar URL)</label>
                <input
                  type="url"
                  className="ind-input"
                  placeholder="https://example.com/avatar.jpg"
                  value={profileForm.avatarUrl}
                  onChange={(e) => setProfileForm({ ...profileForm, avatarUrl: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="ind-form-footer">
            <button type="submit" className="ind-btn ind-btn-primary" disabled={saving}>
              {saving ? <Spinner size="sm" /> : <LuSave size={14} />}
              <span>Lưu thay đổi</span>
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleChangePassword}>
          <div className="ind-form-section">
            <h2 className="ind-form-section-title">Thay đổi mật khẩu đăng nhập</h2>
            <p className="ind-form-section-sub">
              Sử dụng mật khẩu tối thiểu 6 ký tự và không chia sẻ với người khác.
            </p>

            <div className="d-flex flex-column gap-3" style={{ maxWidth: '440px' }}>
              <div>
                <label className="ind-label">Mật khẩu hiện tại *</label>
                <input
                  type="password"
                  className="ind-input"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="ind-label">Mật khẩu mới (tối thiểu 6 ký tự) *</label>
                <input
                  type="password"
                  className="ind-input"
                  required
                  minLength={6}
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="ind-label">Nhập lại mật khẩu mới *</label>
                <input
                  type="password"
                  className="ind-input"
                  required
                  minLength={6}
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                  }
                />
              </div>
            </div>
          </div>

          <div className="ind-form-footer">
            <button type="submit" className="ind-btn ind-btn-primary" disabled={saving}>
              {saving ? <Spinner size="sm" /> : <LuCheck size={14} />}
              <span>Cập nhật mật khẩu</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
