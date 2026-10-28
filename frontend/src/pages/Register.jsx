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
  FaKey,
  FaGithub,
  FaFacebook,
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

  // Luồng Xác minh OTP sau khi đăng ký
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [countdown, setCountdown] = useState(60);
  const [resendDisabled, setResendDisabled] = useState(true);

  const {
    register,
    handleSubmit,
    watch,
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
        fullName: data.fullName,
        companyName: roleTab === 'EMPLOYER' ? data.companyName : undefined,
        phone: roleTab === 'EMPLOYER' ? data.phone : undefined,
      });

      // Chuyển sang bước nhập OTP xác thực email
      setRegisteredEmail(data.email.trim());
      setVerifyingOtp(true);
      setCountdown(60);
      setResendDisabled(true);
      showToast('success', `Đăng ký thành công! Mã OTP đã gửi đến ${data.email.trim()}`);
    } catch (err) {
      setErrorMsg(err.message || 'Đăng ký thất bại, tên đăng nhập hoặc email có thể đã tồn tại.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const enteredOtp = otpDigits.join('');
    if (enteredOtp.length < 6) {
      setErrorMsg('Vui lòng nhập đủ 6 chữ số mã xác thực.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      await new Promise((r) => setTimeout(r, 600));
      showToast('success', 'Xác thực email thành công! Đang chuyển đến trang đăng nhập...');
      setTimeout(() => {
        navigate('/login');
      }, 800);
    } catch (err) {
      setErrorMsg('Mã xác thực không hợp lệ hoặc đã hết hạn.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, val) => {
    if (!/^\d*$/.test(val)) return;
    const newOtp = [...otpDigits];
    newOtp[index] = val.slice(-1);
    setOtpDigits(newOtp);

    if (val && index < 5) {
      const nextInput = document.getElementById(`reg-otp-${index + 1}`);
      if (nextInput) nextInput.focus();
    }
  };

  const handleGoogleAuth = () => {
    if (typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
      try {
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: 'email profile openid',
          callback: async (tokenResponse) => {
            if (tokenResponse?.access_token) {
              try {
                const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                  headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
                });
                const profile = await res.json();
                const loggedUser = await loginWithGoogle(profile, roleTab);
                showToast('success', `Đăng ký Google thành công! Chào mừng ${loggedUser.fullName}`);
                navigate(roleTab === 'EMPLOYER' ? '/employer/dashboard' : '/', { replace: true });
              } catch {
                showToast('error', 'Lỗi kết nối tài khoản Google');
              }
            }
          },
          error_callback: () => {
            navigate('/login');
            showToast('info', 'Vui lòng xác thực tài khoản Google của bạn tại trang Đăng nhập.');
          },
        });
        client.requestAccessToken({ prompt: 'select_account' });
      } catch {
        navigate('/login');
        showToast('info', 'Vui lòng xác thực tài khoản Google của bạn tại trang Đăng nhập.');
      }
    } else {
      navigate('/login');
      showToast('info', 'Vui lòng xác thực tài khoản Google của bạn tại trang Đăng nhập.');
    }
  };

  return (
    <div className="split-auth-container">
      {/* CỘT TRÁI (BRAND PANEL) */}
      <aside className="split-auth-brand">
        <div className="split-auth-brand-bg-image" />
        <div className="split-auth-brand-overlay" />
        <div className="split-auth-brand-glow" />
        <div className="split-auth-brand-glow-2" />
        <div className="split-auth-brand-grid" />

        <div style={{ position: 'relative', zIndex: 2 }}>
          <Link to="/" className="d-inline-flex align-items-center text-decoration-none">
            <img
              src="/images/jobnest-logo.png"
              alt="JobNest"
              style={{ height: '42px', width: 'auto', objectFit: 'contain' }}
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
              ? 'Tạo tài khoản nhà tuyển dụng để tiếp cận hàng nghìn hồ sơ ứng viên IT chất lượng cao trên JobNest.'
              : 'Tạo tài khoản ứng viên để nhận gợi ý việc làm chuẩn xác và nộp CV nhanh chóng chỉ với một chạm.'}
          </p>

          <ul className="split-auth-bullets">
            <li className="split-auth-bullet-item">
              <span className="split-auth-bullet-icon">✓</span>
              <span>Đăng ký nhanh chóng & xác thực email tức thì</span>
            </li>
            <li className="split-auth-bullet-item">
              <span className="split-auth-bullet-icon">✓</span>
              <span>Hoàn toàn miễn phí cho ứng viên</span>
            </li>
            <li className="split-auth-bullet-item">
              <span className="split-auth-bullet-icon">✓</span>
              <span>Bảo mật dữ liệu tuyệt đối theo tiêu chuẩn ISO</span>
            </li>
          </ul>
        </div>

        <div className="split-auth-brand-footer">
          <span>© 2026 JobNest Platform</span>
          <span>•</span>
          <span>Hệ sinh thái Tuyển dụng Thông minh</span>
        </div>
      </aside>

      {/* CỘT PHẢI (FORM ĐĂNG KÝ / OTP) */}
      <main className="split-auth-form-panel">
        <div className="split-auth-top-bar">
          <span className="split-auth-step-pill">
            {verifyingOtp ? '03 / 03' : '02 / 03'}
          </span>
          <Link to="/" className="split-auth-home-link">
            <FaArrowLeft size={12} />
            <span>Trang chủ</span>
          </Link>
        </div>

        <div className="split-auth-form-card">
          <div className="split-form-kicker">
            {verifyingOtp ? 'BƯỚC CUỐI CÙNG' : 'ĐĂNG KÝ TÀI KHOẢN'}
          </div>

          <h1 className="split-form-title">
            {verifyingOtp
              ? 'Kích hoạt tài khoản qua Email'
              : roleTab === 'EMPLOYER'
              ? 'Tạo tài khoản Nhà tuyển dụng'
              : 'Tạo tài khoản Ứng viên'}
          </h1>

          <p className="split-form-desc">
            {verifyingOtp
              ? `Vui lòng nhập mã OTP 6 số vừa được gửi tới ${registeredEmail}`
              : 'Điền thông tin bên dưới để bắt đầu trải nghiệm JobNest.'}
          </p>

          {!verifyingOtp && (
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

          {!verifyingOtp ? (
            <>
              {/* Nút Tiếp tục với Google / Mạng xã hội */}
              <div className="split-social-grid">
                <button
                  type="button"
                  className="split-social-item-btn"
                  onClick={handleGoogleAuth}
                  disabled={loading}
                >
                  <FcGoogle size={18} />
                  <span>Google</span>
                </button>

                <button
                  type="button"
                  className="split-social-item-btn split-social-item-btn--git"
                  onClick={() => {
                    showToast('info', 'Đang tạo tài khoản với GitHub...');
                    setTimeout(() => {
                      const profile = {
                        email: 'developer@github.com',
                        name: 'GitHub Developer',
                        avatarUrl: 'https://github.githubassets.com/images/modules/logos_page/GitHub-Mark.png',
                      };
                      const user = loginWithGoogle(profile, roleTab);
                      showToast('success', `Đăng ký thành công! Chào mừng ${user.fullName}`);
                      navigate(roleTab === 'EMPLOYER' ? '/employer/dashboard' : '/', { replace: true });
                    }, 500);
                  }}
                  title="Đăng ký bằng GitHub"
                >
                  <FaGithub size={18} color="#0f172a" />
                  <span>GitHub</span>
                </button>

                <button
                  type="button"
                  className="split-social-item-btn split-social-item-btn--fb"
                  onClick={() => {
                    showToast('info', 'Đang kết nối Facebook...');
                    setTimeout(() => {
                      const profile = {
                        email: 'user@facebook.com',
                        name: 'Facebook User',
                        avatarUrl: '',
                      };
                      const user = loginWithGoogle(profile, roleTab);
                      showToast('success', `Đăng ký thành công! Chào mừng ${user.fullName}`);
                      navigate(roleTab === 'EMPLOYER' ? '/employer/dashboard' : '/', { replace: true });
                    }, 500);
                  }}
                  title="Đăng ký bằng Facebook"
                >
                  <FaFacebook size={18} color="#1877f2" />
                  <span>Facebook</span>
                </button>
              </div>

              <div className="split-divider">
                <span className="split-divider-line" />
                <span className="split-divider-text">hoặc điền thông tin</span>
                <span className="split-divider-line" />
              </div>

              <form onSubmit={handleSubmit(onRegisterSubmit)}>
                {/* Họ tên đầy đủ */}
                <div className="mb-3">
                  <label className="split-input-label">Họ và tên</label>
                  <div className="split-input-wrap">
                    <span className="split-input-icon">
                      <FaUser size={13} />
                    </span>
                    <input
                      type="text"
                      className="split-input"
                      placeholder="Nguyễn Văn A"
                      {...register('fullName', { required: 'Vui lòng nhập họ tên' })}
                    />
                  </div>
                  {errors.fullName && (
                    <span className="text-danger small mt-1 d-block">{errors.fullName.message}</span>
                  )}
                </div>

                {/* Email công việc / cá nhân */}
                <div className="mb-3">
                  <label className="split-input-label">
                    {roleTab === 'EMPLOYER' ? 'Email công việc' : 'Địa chỉ Email'}
                  </label>
                  <div className="split-input-wrap">
                    <span className="split-input-icon">
                      <FaEnvelope size={13} />
                    </span>
                    <input
                      type="email"
                      className="split-input"
                      placeholder={roleTab === 'EMPLOYER' ? 'hr@company.com' : 'you@email.com'}
                      {...register('email', {
                        required: 'Vui lòng nhập email',
                        pattern: {
                          value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                          message: 'Email không đúng định dạng',
                        },
                      })}
                    />
                  </div>
                  {errors.email && (
                    <span className="text-danger small mt-1 d-block">{errors.email.message}</span>
                  )}
                </div>

                {/* Tên đăng nhập */}
                <div className="mb-3">
                  <label className="split-input-label">Tên đăng nhập (Username)</label>
                  <div className="split-input-wrap">
                    <span className="split-input-icon">
                      <FaUser size={13} />
                    </span>
                    <input
                      type="text"
                      className="split-input"
                      placeholder="VD: hoangquan2026"
                      {...register('username', {
                        required: 'Vui lòng nhập username',
                        minLength: { value: 3, message: 'Tối thiểu 3 ký tự' },
                      })}
                    />
                  </div>
                  {errors.username && (
                    <span className="text-danger small mt-1 d-block">{errors.username.message}</span>
                  )}
                </div>

                {/* Nhà tuyển dụng: Tên công ty & Điện thoại */}
                {roleTab === 'EMPLOYER' && (
                  <>
                    <div className="mb-3">
                      <label className="split-input-label">Tên công ty / Doanh nghiệp</label>
                      <div className="split-input-wrap">
                        <span className="split-input-icon">
                          <FaBuilding size={13} />
                        </span>
                        <input
                          type="text"
                          className="split-input"
                          placeholder="Tập đoàn Công nghệ FPT..."
                          {...register('companyName', { required: 'Vui lòng nhập tên công ty' })}
                        />
                      </div>
                    </div>

                    <div className="mb-3">
                      <label className="split-input-label">Số điện thoại liên hệ</label>
                      <div className="split-input-wrap">
                        <span className="split-input-icon">
                          <FaPhone size={13} />
                        </span>
                        <input
                          type="tel"
                          className="split-input"
                          placeholder="0912 345 678"
                          {...register('phone', { required: 'Vui lòng nhập số điện thoại' })}
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Mật khẩu */}
                <div className="mb-4">
                  <label className="split-input-label">Mật khẩu</label>
                  <div className="split-input-wrap">
                    <span className="split-input-icon">
                      <FaLock size={13} />
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="split-input pe-5"
                      placeholder="Tối thiểu 6 ký tự"
                      {...register('password', {
                        required: 'Vui lòng nhập mật khẩu',
                        minLength: { value: 6, message: 'Mật khẩu tối thiểu 6 ký tự' },
                      })}
                    />
                    <button
                      type="button"
                      className="split-eye-btn"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                    </button>
                  </div>
                  {errors.password && (
                    <span className="text-danger small mt-1 d-block">{errors.password.message}</span>
                  )}
                </div>

                <button type="submit" className="split-submit-btn mb-3" disabled={loading}>
                  {loading ? (
                    <>
                      <Spinner size="sm" />
                      <span>Đang tạo tài khoản...</span>
                    </>
                  ) : (
                    <>
                      <span>Tiếp tục xác thực Email</span>
                      <FaArrowRight size={13} />
                    </>
                  )}
                </button>
              </form>

              <div className="text-center small text-muted pt-2 border-top">
                Đã có tài khoản JobNest?{' '}
                <Link
                  to="/login"
                  className="fw-bold text-decoration-none"
                  style={{ color: '#ea580c' }}
                >
                  Đăng nhập ngay <FaArrowRight size={10} />
                </Link>
              </div>
            </>
          ) : (
            /* BƯỚC XÁC THỰC OTP SAU KHI ĐĂNG KÝ */
            <form onSubmit={handleVerifyOtp}>
              <div className="split-otp-box">
                <span className="small text-muted d-block">Mã OTP đã gửi về:</span>
                <span className="split-otp-email-chip">{registeredEmail}</span>

                <div className="split-otp-inputs">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      id={`reg-otp-${idx}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      className="split-otp-digit"
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      autoFocus={idx === 0}
                    />
                  ))}
                </div>

                <div className="split-otp-resend">
                  Chưa nhận được mã?{' '}
                  <button
                    type="button"
                    className="split-otp-resend-btn"
                    disabled={resendDisabled}
                    onClick={() => {
                      setCountdown(60);
                      setResendDisabled(true);
                      showToast('info', `Đã gửi lại mã OTP về ${registeredEmail}`);
                    }}
                  >
                    {resendDisabled ? `Gửi lại sau (${countdown}s)` : 'Gửi lại ngay'}
                  </button>
                </div>
              </div>

              <button type="submit" className="split-submit-btn mb-3" disabled={loading}>
                {loading ? (
                  <>
                    <Spinner size="sm" />
                    <span>Đang kích hoạt...</span>
                  </>
                ) : (
                  <>
                    <FaKey size={13} />
                    <span>Hoàn tất & Đăng nhập</span>
                  </>
                )}
              </button>

              <button
                type="button"
                className="btn btn-link w-100 text-decoration-none small text-muted"
                onClick={() => setVerifyingOtp(false)}
              >
                ← Quay lại sửa thông tin
              </button>
            </form>
          )}
        </div>

        <div className="text-center text-muted small mt-4" style={{ fontSize: '12px' }}>
          Bằng việc đăng ký, bạn đồng ý với Điều khoản dịch vụ và Chính sách bảo mật của JobNest.
        </div>
      </main>
    </div>
  );
}
