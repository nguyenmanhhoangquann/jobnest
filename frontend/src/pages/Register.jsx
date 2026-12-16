import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  FaEye,
  FaEyeSlash,
  FaLock,
  FaEnvelope,
  FaUser,
  FaBuilding,
  FaPhone,
  FaArrowRight,
  FaArrowLeft,
  FaGraduationCap,
} from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import { useAuth } from '../context/AuthContext.jsx';
import { showToast } from '../components/common/ToastHost.jsx';
import { Spinner } from '../components/common/Loading.jsx';
import { GOOGLE_CLIENT_ID } from '../constants.js';
import '../styles/split-auth.css';

export default function Register() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { register: registerApi, loginWithGoogle } = useAuth();

  const initialRole =
    searchParams.get('role')?.toUpperCase() === 'EMPLOYER' ? 'EMPLOYER' : 'CANDIDATE';

  const [roleTab, setRoleTab] = useState(initialRole);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();

  const onRegisterSubmit = async (data) => {
    setLoading(true);
    setErrorMsg('');

    try {
      await registerApi({
        role: roleTab,
        username: data.username.trim(),
        email: data.email.trim(),
        password: data.password,
        fullName: data.fullName.trim(),
        companyName: roleTab === 'EMPLOYER' ? data.companyName?.trim() : undefined,
        phone: data.phone?.trim() || undefined,
      });

      showToast(
        'success',
        roleTab === 'EMPLOYER'
          ? 'Tạo tài khoản Nhà tuyển dụng thành công! Hãy đăng nhập để hoàn thiện hồ sơ doanh nghiệp.'
          : 'Đăng ký tài khoản thành công! Vui lòng đăng nhập để bắt đầu ứng tuyển.'
      );
      navigate('/login', { replace: true });
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Đăng ký thất bại, tên đăng nhập hoặc email có thể đã tồn tại.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = () => {
    setErrorMsg('');
    if (typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
      try {
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: 'email profile openid',
          callback: async (tokenResponse) => {
            if (!tokenResponse?.access_token) {
              setErrorMsg('Không nhận được token xác thực từ Google.');
              return;
            }
            setLoading(true);
            try {
              const loggedUser = await loginWithGoogle(
                { accessToken: tokenResponse.access_token },
                roleTab
              );
              showToast('success', `Đăng ký Google thành công! Chào mừng ${loggedUser.fullName}`);
              navigate(loggedUser.role === 'EMPLOYER' ? '/employer/dashboard' : '/', { replace: true });
            } catch (err) {
              const msg = err?.message || 'Lỗi kết nối tài khoản Google.';
              setErrorMsg(msg);
              showToast('error', msg);
            } finally {
              setLoading(false);
            }
          },
          error_callback: () => {
            showToast('info', 'Bạn đã hủy đăng ký bằng Google.');
          },
        });
        client.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (err) {
        console.warn('Google register error:', err);
      }
    }
    setErrorMsg('Dịch vụ Google Identity chưa sẵn sàng. Vui lòng điền biểu mẫu bên dưới để đăng ký.');
  };

  return (
    <div className="split-auth-container">
      <aside className="split-auth-brand">
        <div className="split-auth-brand-bg-image" />
        <div className="split-auth-brand-overlay" />
        <div className="split-auth-brand-glow" />
        <div className="split-auth-brand-glow-2" />
        <div className="split-auth-brand-grid" />

        <div style={{ position: 'relative', zIndex: 2 }}>
          <Link to="/" className="d-inline-flex align-items-center text-decoration-none">
            <img
              src="/images/jobnest-logo-darkmode.png"
              alt="JobNest"
              style={{
                height: '44px',
                width: 'auto',
                objectFit: 'contain',
                filter: 'drop-shadow(0 2px 8px rgba(0, 0, 0, 0.4))',
              }}
            />
          </Link>
        </div>

        <div className="split-auth-brand-content">
          <div className="split-auth-kicker">
            {roleTab === 'EMPLOYER' ? 'DÀNH CHO NHÀ TUYỂN DỤNG' : 'DÀNH CHO ỨNG VIÊN'}
          </div>

          <h2 className="split-auth-headline">
            {roleTab === 'EMPLOYER' ? (
              <>
                Tuyển dụng thông minh. <br />
                <span>Nhân tài bứt phá.</span>
              </>
            ) : (
              <>
                Khởi đầu vững chắc. <br />
                <span>Sự nghiệp thăng hoa.</span>
              </>
            )}
          </h2>

          <p className="split-auth-subtext">
            {roleTab === 'EMPLOYER'
              ? 'Tạo tài khoản nhà tuyển dụng để đăng tin tuyển dụng, quản lý hồ sơ và kết nối ứng viên chất lượng cao.'
              : 'Tạo tài khoản ứng viên để lưu việc làm, quản lý kho CV và theo dõi trạng thái hồ sơ thời gian thực.'}
          </p>

          <ul className="split-auth-bullets">
            <li className="split-auth-bullet-item">
              <span className="split-auth-bullet-icon">✓</span>
              <span>Đăng ký nhanh chóng, bảo mật mật khẩu chuẩn BCrypt</span>
            </li>
            <li className="split-auth-bullet-item">
              <span className="split-auth-bullet-icon">✓</span>
              <span>Hoàn toàn miễn phí cho ứng viên</span>
            </li>
            <li className="split-auth-bullet-item">
              <span className="split-auth-bullet-icon">✓</span>
              <span>Đồng bộ hồ sơ &amp; thông báo trực tiếp trên máy chủ</span>
            </li>
          </ul>
        </div>

        <div className="split-auth-brand-footer">
          <span>© 2026 JobNest Platform</span>
          <span>•</span>
          <span>Hệ sinh thái Tuyển dụng Thông minh</span>
        </div>
      </aside>

      <main className="split-auth-form-panel">
        <div className="split-auth-top-bar">
          <span className="split-auth-step-pill">ĐĂNG KÝ</span>
          <Link to="/" className="split-auth-home-link">
            <FaArrowLeft size={12} />
            <span>Trang chủ</span>
          </Link>
        </div>

        <div className="split-auth-form-card">
          <div className="split-form-kicker">ĐĂNG KÝ TÀI KHOẢN</div>

          <h1 className="split-form-title">
            {roleTab === 'EMPLOYER' ? 'Tạo tài khoản Nhà tuyển dụng' : 'Tạo tài khoản Ứng viên'}
          </h1>

          <p className="split-form-desc">
            Điền thông tin bên dưới để bắt đầu trải nghiệm JobNest.
          </p>

          <div className="split-role-tabs">
            <button
              type="button"
              className={`split-role-tab ${roleTab === 'CANDIDATE' ? 'is-active' : ''}`}
              onClick={() => setRoleTab('CANDIDATE')}
            >
              <FaGraduationCap size={15} />
              <span>Ứng viên</span>
            </button>
            <button
              type="button"
              className={`split-role-tab ${roleTab === 'EMPLOYER' ? 'is-active' : ''}`}
              onClick={() => setRoleTab('EMPLOYER')}
            >
              <FaBuilding size={14} />
              <span>Nhà tuyển dụng</span>
            </button>
          </div>

          {errorMsg && (
            <div className="alert alert-danger py-2 px-3 rounded-3 small mb-3">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            className="btn-google-standard mb-3"
            onClick={handleGoogleAuth}
            disabled={loading}
          >
            <FcGoogle size={20} />
            <span>Đăng ký bằng Google</span>
          </button>

          <div className="split-divider">
            <span className="split-divider-line" />
            <span className="split-divider-text">hoặc điền thông tin</span>
            <span className="split-divider-line" />
          </div>

          <form onSubmit={handleSubmit(onRegisterSubmit)}>
            <div className="split-reg-grid">
              <div>
                <label className="split-input-label">Họ và tên</label>
                <div className="split-input-wrap">
                  <span className="split-input-icon">
                    <FaUser size={12} />
                  </span>
                  <input
                    type="text"
                    className="split-input"
                    placeholder="Nguyễn Văn A"
                    {...register('fullName', { required: 'Vui lòng nhập họ tên' })}
                  />
                </div>
                {errors.fullName && (
                  <span className="text-danger small mt-0.5 d-block" style={{ fontSize: '11px' }}>
                    {errors.fullName.message}
                  </span>
                )}
              </div>

              <div>
                <label className="split-input-label">Tên đăng nhập</label>
                <div className="split-input-wrap">
                  <span className="split-input-icon">
                    <FaUser size={12} />
                  </span>
                  <input
                    type="text"
                    className="split-input"
                    placeholder="VD: hoangquan"
                    {...register('username', {
                      required: 'Vui lòng nhập username',
                      minLength: { value: 3, message: 'Tối thiểu 3 ký tự' },
                    })}
                  />
                </div>
                {errors.username && (
                  <span className="text-danger small mt-0.5 d-block" style={{ fontSize: '11px' }}>
                    {errors.username.message}
                  </span>
                )}
              </div>
            </div>

            <div className="split-reg-grid">
              <div>
                <label className="split-input-label">
                  {roleTab === 'EMPLOYER' ? 'Email công ty' : 'Email'}
                </label>
                <div className="split-input-wrap">
                  <span className="split-input-icon">
                    <FaEnvelope size={12} />
                  </span>
                  <input
                    type="email"
                    className="split-input"
                    placeholder={roleTab === 'EMPLOYER' ? 'hr@company.com' : 'you@email.com'}
                    {...register('email', {
                      required: 'Vui lòng nhập email',
                      pattern: {
                        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                        message: 'Email không hợp lệ',
                      },
                    })}
                  />
                </div>
                {errors.email && (
                  <span className="text-danger small mt-0.5 d-block" style={{ fontSize: '11px' }}>
                    {errors.email.message}
                  </span>
                )}
              </div>

              <div>
                <label className="split-input-label">Mật khẩu</label>
                <div className="split-input-wrap">
                  <span className="split-input-icon">
                    <FaLock size={12} />
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="split-input pe-4"
                    placeholder="Tối thiểu 6 ký tự"
                    {...register('password', {
                      required: 'Vui lòng nhập mật khẩu',
                      minLength: { value: 6, message: 'Tối thiểu 6 ký tự' },
                    })}
                  />
                  <button
                    type="button"
                    className="split-eye-btn"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <FaEyeSlash size={13} /> : <FaEye size={13} />}
                  </button>
                </div>
                {errors.password && (
                  <span className="text-danger small mt-0.5 d-block" style={{ fontSize: '11px' }}>
                    {errors.password.message}
                  </span>
                )}
              </div>
            </div>

            <div className={`split-employer-fields ${roleTab === 'EMPLOYER' ? 'is-open' : ''}`}>
              <div className="split-employer-fields-inner">
                <div className="split-reg-grid">
                  <div>
                    <label className="split-input-label">Tên công ty / Doanh nghiệp</label>
                    <div className="split-input-wrap">
                      <span className="split-input-icon">
                        <FaBuilding size={12} />
                      </span>
                      <input
                        type="text"
                        className="split-input"
                        placeholder="FPT Software..."
                        {...register('companyName', {
                          required: roleTab === 'EMPLOYER' ? 'Vui lòng nhập tên công ty' : false,
                        })}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="split-input-label">Số điện thoại</label>
                    <div className="split-input-wrap">
                      <span className="split-input-icon">
                        <FaPhone size={12} />
                      </span>
                      <input
                        type="tel"
                        className="split-input"
                        placeholder="0912 345 678"
                        {...register('phone', {
                          required: roleTab === 'EMPLOYER' ? 'Vui lòng nhập số điện thoại' : false,
                        })}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <button type="submit" className="split-submit-btn" disabled={loading}>
              {loading ? (
                <>
                  <Spinner size="sm" />
                  <span>Đang tạo tài khoản...</span>
                </>
              ) : (
                <>
                  <span>Hoàn tất đăng ký</span>
                  <FaArrowRight size={12} />
                </>
              )}
            </button>
          </form>

          <div className="split-auth-switch-link">
            Đã có tài khoản JobNest?{' '}
            <Link
              to="/login"
              className="fw-bold text-decoration-none"
              style={{ color: '#ea580c' }}
            >
              Đăng nhập ngay <FaArrowRight size={9} />
            </Link>
          </div>
        </div>

        <div className="text-center text-muted small mt-4" style={{ fontSize: '12px' }}>
          Bằng việc đăng ký, bạn đồng ý với Điều khoản dịch vụ và Chính sách bảo mật của JobNest.
        </div>
      </main>
    </div>
  );
}
