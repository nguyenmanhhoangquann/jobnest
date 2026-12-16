import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaUser, FaLock, FaSave, FaSlidersH, FaFilePdf, FaCheckCircle } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext.jsx';
import userApi from '../../api/userApi.js';
import { showToast } from '../../components/common/ToastHost.jsx';
import { Spinner } from '../../components/common/Loading.jsx';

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
    setSaving(true);
    try {
      const res = await userApi.updateMe(profileForm);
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

  return (
    <div className="container py-4" style={{ maxWidth: '880px' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h1 className="fs-4 fw-bold text-dark mb-1">Tài khoản &amp; Thông tin cá nhân</h1>
          <p className="text-muted small mb-0">
            Cập nhật thông tin liên hệ và bảo mật tài khoản JobNest của bạn (đồng bộ trực tiếp cơ sở dữ liệu).
          </p>
        </div>
        {user?.role === 'CANDIDATE' && (
          <div className="d-flex gap-2">
            <Link to="/profile/job-preferences" className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-1">
              <FaSlidersH size={12} /> Nguyện vọng tìm việc
            </Link>
            <Link to="/candidate/resumes" className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1">
              <FaFilePdf size={12} /> Kho CV của tôi
            </Link>
          </div>
        )}
      </div>

      <div className="card border shadow-sm" style={{ borderRadius: '12px', overflow: 'hidden' }}>
        <div className="card-header bg-white border-bottom px-4 pt-3 pb-0">
          <ul className="nav nav-tabs border-0">
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link border-0 fw-semibold d-inline-flex align-items-center gap-2 ${
                  activeTab === 'profile' ? 'active text-dark border-bottom border-3' : 'text-muted'
                }`}
                style={activeTab === 'profile' ? { borderBottomColor: '#ea580c' } : undefined}
                onClick={() => setActiveTab('profile')}
              >
                <FaUser size={13} /> Thông tin cá nhân
              </button>
            </li>
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link border-0 fw-semibold d-inline-flex align-items-center gap-2 ${
                  activeTab === 'password' ? 'active text-dark border-bottom border-3' : 'text-muted'
                }`}
                style={activeTab === 'password' ? { borderBottomColor: '#ea580c' } : undefined}
                onClick={() => setActiveTab('password')}
              >
                <FaLock size={13} /> Đổi mật khẩu
              </button>
            </li>
          </ul>
        </div>

        <div className="card-body p-4">
          {loading ? (
            <div className="text-center py-5">
              <Spinner size="md" />
              <p className="text-muted small mt-2 mb-0">Đang tải thông tin tài khoản...</p>
            </div>
          ) : activeTab === 'profile' ? (
            <form onSubmit={handleSaveProfile}>
              <div className="d-flex align-items-center gap-3 p-3 bg-light rounded-3 mb-4">
                <div
                  className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white flex-shrink-0 overflow-hidden"
                  style={{ width: '56px', height: '56px', background: '#ea580c', fontSize: '20px' }}
                >
                  {profileForm.avatarUrl ? (
                    <img
                      src={profileForm.avatarUrl}
                      alt={profileForm.fullName}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  ) : (
                    (profileForm.fullName || user?.username || 'U').charAt(0).toUpperCase()
                  )}
                </div>
                <div>
                  <div className="fw-bold text-dark">{profileForm.fullName || user?.username}</div>
                  <div className="small text-muted">
                    Tên đăng nhập: <strong>@{user?.username}</strong> · Vai trò:{' '}
                    <span className="badge bg-secondary-subtle text-dark">{user?.role}</span>
                  </div>
                </div>
              </div>

              <div className="row g-3">
                <div className="col-12 col-md-6">
                  <label className="form-label small fw-semibold">Họ và tên *</label>
                  <input
                    type="text"
                    className="form-control"
                    required
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                  />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label small fw-semibold">Tên hiển thị</label>
                  <input
                    type="text"
                    className="form-control"
                    value={profileForm.displayName}
                    onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                  />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label small fw-semibold">Email liên hệ</label>
                  <input
                    type="email"
                    className="form-control"
                    value={profileForm.email}
                    onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                  />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label small fw-semibold">Số điện thoại</label>
                  <input
                    type="tel"
                    className="form-control"
                    placeholder="VD: 0912345678"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Đường dẫn ảnh đại diện (Avatar URL)</label>
                  <input
                    type="url"
                    className="form-control"
                    placeholder="https://example.com/avatar.jpg"
                    value={profileForm.avatarUrl}
                    onChange={(e) => setProfileForm({ ...profileForm, avatarUrl: e.target.value })}
                  />
                </div>
              </div>

              <div className="d-flex justify-content-end mt-4 pt-3 border-top">
                <button
                  type="submit"
                  className="btn text-white fw-semibold d-inline-flex align-items-center gap-2 px-4"
                  style={{ background: '#ea580c', borderColor: '#ea580c' }}
                  disabled={saving}
                >
                  {saving ? <Spinner size="sm" /> : <FaSave size={13} />}
                  <span>Lưu thay đổi</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleChangePassword} style={{ maxWidth: '480px' }}>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Mật khẩu hiện tại *</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Mật khẩu mới (tối thiểu 6 ký tự) *</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  minLength={6}
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                />
              </div>
              <div className="mb-4">
                <label className="form-label small fw-semibold">Nhập lại mật khẩu mới *</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  minLength={6}
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                />
              </div>
              <button
                type="submit"
                className="btn text-white fw-semibold d-inline-flex align-items-center gap-2 px-4"
                style={{ background: '#ea580c', borderColor: '#ea580c' }}
                disabled={saving}
              >
                {saving ? <Spinner size="sm" /> : <FaCheckCircle size={13} />}
                <span>Cập nhật mật khẩu</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
