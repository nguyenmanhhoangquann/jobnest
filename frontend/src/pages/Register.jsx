import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  FaEye,
  FaEyeSlash,
  FaArrowRight,
  FaBuilding,
  FaGraduationCap,
} from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import { useAuth } from '../context/AuthContext.jsx';
import authApi from '../api/authApi.js';
import { showToast } from '../components/common/ToastHost.jsx';
import { Spinner } from '../components/common/Loading.jsx';
import { GOOGLE_CLIENT_ID } from '../constants.js';
import '../styles/indeed-auth.css';

export default function Register() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { register: registerApi, loginWithGoogle } = useAuth();

  const initialRole =
    searchParams.get('role')?.toUpperCase() === 'EMPLOYER' ? 'EMPLOYER' : 'CANDIDATE';

  const [roleTab, setRoleTab] = useState(initialRole);
  const roleTabRef = React.useRef(roleTab);
  roleTabRef.current = roleTab;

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
    clearErrors,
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
        phone: payload.phone,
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
    const normalizedPhone = String(data.phone || '').replace(/[\s.-]+/g, '').trim();
    const payload = {
      role: roleTab,
      username: data.username.trim(),
      email: data.email.trim().toLowerCase(),
      password: data.password,
      fullName: data.fullName.trim(),
      companyName: roleTab === 'EMPLOYER' ? data.companyName?.trim() : undefined,
      phone: normalizedPhone,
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
              const currentRole = roleTabRef.current;
              const loggedUser = await loginWithGoogle(
                { accessToken: tokenResponse.access_token },
                currentRole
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
    <div className="ind-auth-page">
      <Link to="/" className="ind-auth-brand" aria-label="JobNest Trang chủ">
        <img src="/images/jobnest-logo.png" alt="JobNest" />
      </Link>

      <div className="ind-auth-card is-register">
        <h1 className="ind-auth-title">
          {step === 'OTP'
            ? 'Xác nhận email của bạn'
            : roleTab === 'EMPLOYER'
            ? 'Tạo tài khoản Nhà tuyển dụng'
            : 'Tạo tài khoản JobNest'}
        </h1>
        <p className="ind-auth-desc">
          {step === 'OTP'
            ? `Nhập mã 6 số đã gửi tới ${otpDeliveryInfo?.maskedTarget || pendingPayload?.email} để kích hoạt và vào JobNest ngay.`
            : 'Đăng ký nhanh bằng Google hoặc xác thực qua email cá nhân.'}
        </p>

        {step === 'FORM' && (
          <div className="ind-auth-role-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'CANDIDATE'}
              className={`ind-auth-role-tab ${roleTab === 'CANDIDATE' ? 'is-active' : ''}`}
              onClick={() => {
                setRoleTab('CANDIDATE');
                clearErrors('companyName');
                setErrorMsg('');
              }}
            >
              <FaGraduationCap size={14} />
              <span>Ứng viên</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'EMPLOYER'}
              className={`ind-auth-role-tab ${roleTab === 'EMPLOYER' ? 'is-active' : ''}`}
              onClick={() => {
                setRoleTab('EMPLOYER');
                setErrorMsg('');
              }}
            >
              <FaBuilding size={13} />
              <span>Nhà tuyển dụng</span>
            </button>
          </div>
        )}

        {errorMsg && <div className="ind-auth-alert is-error">{errorMsg}</div>}

        {step === 'FORM' ? (
          <>
            <button
              type="button"
              className="ind-auth-google-btn"
              onClick={handleGoogleAuth}
              disabled={loading}
            >
              <span className="ind-auth-google-icon">
                <FcGoogle size={20} />
              </span>
              <span>Tiếp tục với Google</span>
            </button>

            <div className="ind-auth-divider">
              <span className="ind-auth-divider-line" />
              <span className="ind-auth-divider-text">hoặc</span>
              <span className="ind-auth-divider-line" />
            </div>

            <form onSubmit={handleSubmit(onFormSubmit)}>
              <div className="ind-auth-grid-2">
                <div className="ind-auth-field">
                  <label className="ind-auth-label">
                    Họ và tên <span className="ind-auth-req">*</span>
                  </label>
                  <input
                    type="text"
                    className="ind-auth-input"
                    placeholder="Nguyễn Văn A"
                    disabled={loading}
                    {...register('fullName', { required: 'Vui lòng nhập họ tên' })}
                  />
                  {errors.fullName && (
                    <span className="ind-auth-field-error">{errors.fullName.message}</span>
                  )}
                </div>

                <div className="ind-auth-field">
                  <label className="ind-auth-label">
                    Tên đăng nhập <span className="ind-auth-req">*</span>
                  </label>
                  <input
                    type="text"
                    className="ind-auth-input"
                    placeholder="VD: hoangquan"
                    disabled={loading}
                    {...register('username', {
                      required: 'Vui lòng nhập tên đăng nhập',
                      minLength: { value: 3, message: 'Tối thiểu 3 ký tự' },
                    })}
                  />
                  {errors.username && (
                    <span className="ind-auth-field-error">{errors.username.message}</span>
                  )}
                </div>
              </div>

              <div className="ind-auth-grid-2">
                <div className="ind-auth-field">
                  <label className="ind-auth-label">
                    {roleTab === 'EMPLOYER' ? 'Email công ty' : 'Email xác thực'}{' '}
                    <span className="ind-auth-req">*</span>
                  </label>
                  <input
                    type="email"
                    className="ind-auth-input"
                    placeholder={roleTab === 'EMPLOYER' ? 'hr@company.com' : 'you@gmail.com'}
                    disabled={loading}
                    {...register('email', {
                      required: 'Vui lòng nhập email',
                      pattern: {
                        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                        message: 'Email không đúng định dạng',
                      },
                    })}
                  />
                  {errors.email && (
                    <span className="ind-auth-field-error">{errors.email.message}</span>
                  )}
                </div>

                <div className="ind-auth-field">
                  <label className="ind-auth-label">
                    Số điện thoại <span className="ind-auth-req">*</span>
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    className="ind-auth-input"
                    placeholder="VD: 0978399177"
                    disabled={loading}
                    {...register('phone', {
                      required: 'Vui lòng nhập số điện thoại',
                      validate: (value) => {
                        const digits = String(value || '').replace(/[\s.-]+/g, '');
                        return (
                          /^0[0-9]{9}$/.test(digits) ||
                          'Số điện thoại phải gồm đúng 10 chữ số và bắt đầu bằng số 0 (VD: 0978399177)'
                        );
                      },
                    })}
                  />
                  {errors.phone && (
                    <span className="ind-auth-field-error">{errors.phone.message}</span>
                  )}
                </div>
              </div>

              <div className={roleTab === 'EMPLOYER' ? 'ind-auth-grid-2' : undefined}>
                <div className="ind-auth-field">
                  <label className="ind-auth-label">
                    Mật khẩu <span className="ind-auth-req">*</span>
                  </label>
                  <div className="ind-auth-input-wrap">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="ind-auth-input has-eye"
                      placeholder="Tối thiểu 6 ký tự"
                      disabled={loading}
                      {...register('password', {
                        required: 'Vui lòng nhập mật khẩu',
                        minLength: { value: 6, message: 'Tối thiểu 6 ký tự' },
                      })}
                    />
                    <button
                      type="button"
                      className="ind-auth-eye-btn"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showPassword ? <FaEyeSlash size={15} /> : <FaEye size={15} />}
                    </button>
                  </div>
                  {errors.password && (
                    <span className="ind-auth-field-error">{errors.password.message}</span>
                  )}
                </div>

                {roleTab === 'EMPLOYER' && (
                  <div className="ind-auth-field">
                    <label className="ind-auth-label">
                      Tên công ty <span className="ind-auth-req">*</span>
                    </label>
                    <input
                      type="text"
                      className="ind-auth-input"
                      placeholder="VD: Công ty TNHH..."
                      disabled={loading}
                      {...register('companyName', {
                        required: roleTab === 'EMPLOYER' ? 'Vui lòng nhập tên công ty' : false,
                      })}
                    />
                    {errors.companyName && (
                      <span className="ind-auth-field-error">{errors.companyName.message}</span>
                    )}
                  </div>
                )}
              </div>

              <button type="submit" className="ind-auth-submit" disabled={loading}>
                {loading ? (
                  <>
                    <Spinner size="sm" />
                    <span>Đang gửi mã OTP...</span>
                  </>
                ) : (
                  <>
                    <span>Tiếp tục · Nhận mã OTP</span>
                    <FaArrowRight size={13} />
                  </>
                )}
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={onVerifyOtpSubmit}>
            {otpDeliveryInfo?.emailSent ? (
              <div className="ind-auth-alert is-success">
                Mã OTP 6 số đã được gửi tới <strong>{otpDeliveryInfo.maskedTarget}</strong>. Vui lòng kiểm tra Hộp thư đến hoặc mục Spam.
              </div>
            ) : otpDeliveryInfo?.demoOtp ? (
              <div className="ind-auth-alert is-warn d-flex align-items-center justify-content-between gap-2">
                <div>
                  <div className="fw-semibold" style={{ fontSize: '12px' }}>
                    Chế độ Demo (máy chủ chưa bật gửi email):
                  </div>
                  <div>
                    Mã OTP: <strong className="font-monospace">{otpDeliveryInfo.demoOtp}</strong>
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

            <div className="ind-auth-field">
              <label className="ind-auth-label">
                Mã OTP xác thực (6 chữ số) <span className="ind-auth-req">*</span>
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                className="ind-auth-input ind-auth-otp-input"
                placeholder="000000"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={loading}
                required
                autoFocus
              />
            </div>

            <button type="submit" className="ind-auth-submit" disabled={loading}>
              {loading ? (
                <>
                  <Spinner size="sm" />
                  <span>Đang xác thực &amp; tạo tài khoản...</span>
                </>
              ) : (
                <>
                  <span>Xác thực OTP &amp; Vào JobNest</span>
                  <FaArrowRight size={13} />
                </>
              )}
            </button>

            <div className="d-flex justify-content-between align-items-center mt-3">
              <button
                type="button"
                className="ind-auth-link-muted"
                disabled={loading}
                onClick={() => {
                  setErrorMsg('');
                  setStep('FORM');
                }}
              >
                ← Sửa thông tin / đổi email
              </button>
              <button
                type="button"
                className="ind-auth-link"
                disabled={countdown > 0 || loading}
                onClick={() => pendingPayload && requestRegisterOtp(pendingPayload)}
              >
                {countdown > 0 ? `Gửi lại (${countdown}s)` : 'Gửi lại OTP'}
              </button>
            </div>
          </form>
        )}

        <div className="ind-auth-switch">
          Đã có tài khoản JobNest?{' '}
          <Link to="/login" className="ind-auth-link">
            Đăng nhập ngay
          </Link>
        </div>
      </div>

      <footer className="ind-auth-footer">
        <span>© 2026 JobNest</span>
        <Link to="/">Trang chủ</Link>
        <Link to="/jobs">Tìm việc làm</Link>
        <Link to="/support">Hỗ trợ</Link>
      </footer>
    </div>
  );
}
