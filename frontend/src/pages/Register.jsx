import React, { useState, useEffect } from 'react';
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
  FaKey,
} from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import { useAuth } from '../context/AuthContext.jsx';
import authApi from '../api/authApi.js';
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

  // Quy trình 2 bước: FORM -> Xác thực OTP Email -> Tự động đăng nhập vào hệ thống
  const [step, setStep] = useState('FORM'); // FORM | OTP
  const [pendingPayload, setPendingPayload] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpDeliveryInfo, setOtpDeliveryInfo] = useState(null);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm();

  const requestRegisterOtp = async (payload) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await authApi.sendRegisterOtp({
        email: payload.email,
        username: payload.username,
        role: payload.role,
        companyName: payload.companyName,
      });
      setOtpDeliveryInfo({
        emailSent: Boolean(res?.emailSent),
        maskedTarget: res?.maskedTarget || payload.email,
        demoOtp: res?.demoOtp || '',
      });
      setStep('OTP');
      setCountdown(60);
      showToast('success', res?.message || 'Đã gửi mã OTP xác thực về email của bạn.');
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Không thể gửi mã OTP. Vui lòng kiểm tra lại email hoặc thông tin đăng ký.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const onFormSubmit = async (data) => {
    const payload = {
      role: roleTab,
      username: data.username.trim(),
      email: data.email.trim().toLowerCase(),
      password: data.password,
      fullName: data.fullName.trim(),
      companyName: roleTab === 'EMPLOYER' ? data.companyName?.trim() : undefined,
      phone: data.phone?.trim() || undefined,
    };
    setPendingPayload(payload);
    setOtpCode('');
    await requestRegisterOtp(payload);
  };

  const onVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    if (!pendingPayload) {
      setStep('FORM');
      return;
    }
    if (otpCode.trim().length < 6) {
      setErrorMsg('Vui lòng nhập đủ 6 chữ số mã OTP đã gửi về email.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await registerApi({
        ...pendingPayload,
        otp: otpCode.trim(),
      });
      const loggedUser = res?.user;
      showToast(
        'success',
        pendingPayload.role === 'EMPLOYER'
          ? `Xác thực thành công! Chào mừng ${loggedUser?.displayName || pendingPayload.companyName} gia nhập JobNest.`
          : `Xác thực thành công! Chào mừng ${loggedUser?.fullName || pendingPayload.fullName} đến với JobNest.`
      );
      if (loggedUser?.role === 'EMPLOYER' || pendingPayload.role === 'EMPLOYER') {
        navigate('/employer/dashboard', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Mã OTP không chính xác hoặc đã hết hạn.';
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
          <span className="split-auth-step-pill">
            {step === 'OTP' ? 'XÁC THỰC EMAIL (BƯỚC 2/2)' : 'ĐĂNG KÝ'}
          </span>
          <Link to="/" className="split-auth-home-link">
            <FaArrowLeft size={12} />
            <span>Trang chủ</span>
          </Link>
        </div>

        <div className="split-auth-form-card">
          <div className="split-form-kicker">
            {step === 'OTP' ? 'BẢO MẬT EMAIL' : 'ĐĂNG KÝ TÀI KHOẢN'}
          </div>

          <h1 className="split-form-title">
            {step === 'OTP'
              ? 'Xác nhận mã OTP'
              : roleTab === 'EMPLOYER'
              ? 'Tạo tài khoản Nhà tuyển dụng'
              : 'Tạo tài khoản Ứng viên'}
          </h1>

          <p className="split-form-desc">
            {step === 'OTP'
              ? `Nhập mã 6 số đã gửi tới ${otpDeliveryInfo?.maskedTarget || pendingPayload?.email} để kích hoạt và vào JobNest ngay.`
              : 'Điền thông tin chính xác và xác thực email qua mã OTP để kích hoạt tài khoản.'}
          </p>

          {step === 'FORM' && (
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
          )}

          {errorMsg && (
            <div className="alert alert-danger py-2 px-3 rounded-3 small mb-3">
              {errorMsg}
            </div>
          )}

          {step === 'FORM' ? (
            <>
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

              <form onSubmit={handleSubmit(onFormSubmit)}>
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
                      <span>Đang gửi mã OTP...</span>
                    </>
                  ) : (
                    <>
                      <span>Nhận mã OTP xác thực email</span>
                      <FaArrowRight size={12} />
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            <form onSubmit={onVerifyOtpSubmit}>
              {otpDeliveryInfo?.emailSent ? (
                <div className="alert alert-success py-2 px-3 rounded-3 small mb-3">
                  Mã OTP 6 số đã được gửi tới <strong>{otpDeliveryInfo.maskedTarget}</strong>. Vui lòng kiểm tra Hộp thư đến hoặc mục Spam.
                </div>
              ) : otpDeliveryInfo?.demoOtp ? (
                <div
                  className="py-2 px-3 rounded-3 small mb-3 d-flex align-items-center justify-content-between gap-2"
                  style={{ background: '#fff7ed', border: '1px solid #fdba74', color: '#9a3412' }}
                >
                  <div>
                    <div className="fw-semibold" style={{ fontSize: '12px' }}>
                      Chế độ Demo (máy chủ chưa bật gửi email):
                    </div>
                    <div style={{ fontSize: '12.5px' }}>
                      Mã OTP xác thực là{' '}
                      <strong className="font-monospace" style={{ fontSize: '14px', letterSpacing: '1.5px', color: '#c2410c' }}>
                        {otpDeliveryInfo.demoOtp}
                      </strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm fw-semibold flex-shrink-0"
                    style={{ background: '#ea580c', color: '#ffffff', borderRadius: '6px', fontSize: '12px' }}
                    onClick={() => setOtpCode(otpDeliveryInfo.demoOtp)}
                  >
                    Điền mã
                  </button>
                </div>
              ) : null}

              <div className="mb-3">
                <label className="split-input-label">Mã OTP xác thực Email (6 chữ số)</label>
                <div className="split-input-wrap">
                  <span className="split-input-icon">
                    <FaKey size={13} />
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="split-input"
                    placeholder="Nhập 6 số OTP nhận được trong email"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    disabled={loading}
                    required
                    autoFocus
                  />
                </div>
              </div>

              <button type="submit" className="split-submit-btn mb-2" disabled={loading}>
                {loading ? (
                  <>
                    <Spinner size="sm" />
                    <span>Đang xác thực &amp; tạo tài khoản...</span>
                  </>
                ) : (
                  <>
                    <span>Xác thực OTP &amp; Vào JobNest</span>
                    <FaArrowRight size={12} />
                  </>
                )}
              </button>

              <div className="d-flex justify-content-between align-items-center small mt-2">
                <button
                  type="button"
                  className="btn btn-link p-0 text-decoration-none small text-muted"
                  disabled={loading}
                  onClick={() => {
                    setErrorMsg('');
                    setStep('FORM');
                  }}
                >
                  ← Sửa lại thông tin / đổi email
                </button>
                <button
                  type="button"
                  className="btn btn-link p-0 text-decoration-none small"
                  style={{ color: '#ea580c' }}
                  disabled={countdown > 0 || loading}
                  onClick={() => pendingPayload && requestRegisterOtp(pendingPayload)}
                >
                  {countdown > 0 ? `Gửi lại OTP (${countdown}s)` : 'Gửi lại mã OTP'}
                </button>
              </div>
            </form>
          )}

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
