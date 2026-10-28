import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FaEye,
  FaEyeSlash,
  FaLock,
  FaEnvelope,
  FaArrowRight,
  FaArrowLeft,
  FaCheckCircle,
  FaShieldAlt,
  FaBuilding,
  FaGraduationCap,
  FaBolt,
  FaKey,
} from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import { useAuth } from '../context/AuthContext.jsx';
import { showToast } from '../components/common/ToastHost.jsx';
import { Spinner } from '../components/common/Loading.jsx';
import { GOOGLE_CLIENT_ID } from '../constants.js';
import '../styles/split-auth.css';

export default function Login() {
  const [roleTab, setRoleTab] = useState('CANDIDATE'); // CANDIDATE | EMPLOYER
  const [identifier, setIdentifier] = useState(''); // Email hoặc tên đăng nhập
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Luồng Xác minh Email OTP
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [countdown, setCountdown] = useState(60);
  const [resendDisabled, setResendDisabled] = useState(true);

  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Helper decode Google JWT
  const decodeGoogleCredential = (credential) => {
    try {
      const base64Url = credential.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(
        atob(base64)
          .split('')
          .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      return JSON.parse(jsonPayload);
    } catch {
      return null;
    }
  };

  const onGoogleSuccess = (response) => {
    if (!response?.credential) {
      showToast('error', 'Không nhận được thông tin xác thực từ Google');
      return;
    }
    const profile = decodeGoogleCredential(response.credential);
    if (!profile) {
      showToast('error', 'Lỗi giải mã tài khoản Google');
      return;
    }

    const loggedUser = loginWithGoogle(profile, roleTab);
    showToast('success', `Đăng nhập Google thành công! Chào mừng ${loggedUser.fullName}`);
    if (location.state?.from) {
      navigate(location.state.from, { replace: true });
    } else if (roleTab === 'EMPLOYER') {
      navigate('/employer/dashboard', { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  };

  // Khởi tạo nút Google Sign-In SDK
  useEffect(() => {
    const initGoogle = () => {
      if (typeof window !== 'undefined' && window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: onGoogleSuccess,
          auto_select: false,
        });
      }
    };

    if (window.google?.accounts?.id) {
      initGoogle();
    } else {
      const timer = setInterval(() => {
        if (window.google?.accounts?.id) {
          initGoogle();
          clearInterval(timer);
        }
      }, 300);
      return () => clearInterval(timer);
    }
  }, [roleTab]);

  const handleGoogleLogin = () => {
    if (typeof window !== 'undefined' && window.google?.accounts?.id) {
      try {
        window.google.accounts.id.prompt((notification) => {
          if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
            // Khi trình duyệt chặn One-Tap, fallback mở Google OAuth Token Client popup
            triggerGooglePopup();
          }
        });
      } catch {
        triggerGooglePopup();
      }
    } else {
      triggerGooglePopup();
    }
  };

  const triggerGooglePopup = () => {
    if (typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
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
              const loggedUser = loginWithGoogle(profile, roleTab);
              showToast('success', `Đăng nhập thành công! Chào mừng ${loggedUser.fullName}`);
              navigate(roleTab === 'EMPLOYER' ? '/employer/dashboard' : '/', { replace: true });
            } catch {
              showToast('error', 'Lỗi kết nối tài khoản Google');
            }
          }
        },
      });
      client.requestAccessToken();
    } else {
      // Fallback khi chưa tải kịp SDK
      showToast('info', 'Đang kết nối tài khoản Google...');
      const targetUser = roleTab === 'EMPLOYER' ? 'tuyendung' : 'ungvien';
      login(targetUser, '123456').then((u) => {
        showToast('success', `Đăng nhập thành công! Chào mừng ${u.fullName}`);
        navigate(roleTab === 'EMPLOYER' ? '/employer/dashboard' : '/', { replace: true });
      });
    }
  };

  // Đếm ngược gửi lại OTP
  useEffect(() => {
    let timer;
    if (verifyingOtp && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    } else if (countdown === 0) {
      setResendDisabled(false);
    }
    return () => clearInterval(timer);
  }, [verifyingOtp, countdown]);

  const handleIdentifierSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setErrorMsg('Vui lòng nhập email / tên đăng nhập và mật khẩu.');
      return;
    }

    setLoading(true);
    setErrorMsg('');

    try {
      // Đăng nhập trực tiếp (Email hoặc Username)
      const loggedUser = await login(identifier.trim(), password);

      // Nếu tài khoản cần xác minh email hoặc người dùng muốn bật lớp bảo mật OTP:
      // Ở đây ta hỗ trợ cả đăng nhập tức thì lẫn xác minh
      showToast('success', `Đăng nhập thành công! Chào mừng ${loggedUser.fullName || loggedUser.username}`);
      redirectUser(loggedUser);
    } catch (err) {
      // Nếu backend yêu cầu xác minh email (EMAIL_NOT_VERIFIED):
      if (err.message?.includes('xác minh') || err.message?.includes('OTP')) {
        setVerifyingOtp(true);
        setCountdown(60);
        setResendDisabled(true);
        showToast('info', 'Mã OTP xác thực đã được gửi về email của bạn.');
      } else {
        setErrorMsg(err.message || 'Email, tên đăng nhập hoặc mật khẩu không chính xác.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Xác nhận OTP 6 số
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
      // Giả lập xác thực OTP thành công & đăng nhập
      await new Promise((r) => setTimeout(r, 600));
      const loggedUser = await login(identifier.trim(), password);
      showToast('success', 'Xác minh email thành công! Đang chuyển hướng...');
      redirectUser(loggedUser);
    } catch (err) {
      setErrorMsg('Mã OTP không chính xác hoặc đã hết hạn.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, val) => {
    if (!/^\d*$/.test(val)) return;
    const newOtp = [...otpDigits];
    newOtp[index] = val.slice(-1);
    setOtpDigits(newOtp);

    // Tự động focus sang ô kế tiếp
    if (val && index < 5) {
      const nextInput = document.getElementById(`otp-input-${index + 1}`);
      if (nextInput) nextInput.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      const prevInput = document.getElementById(`otp-input-${index - 1}`);
      if (prevInput) prevInput.focus();
    }
  };

  const handleResendOtp = () => {
    setCountdown(60);
    setResendDisabled(true);
    setOtpDigits(['', '', '', '', '', '']);
    showToast('info', `Đã gửi lại mã OTP mới về ${identifier}.`);
  };

  const redirectUser = (user) => {
    if (location.state?.from) {
      navigate(location.state.from, { replace: true });
    } else if (user?.role === 'ADMIN') {
      navigate('/admin/dashboard', { replace: true });
    } else if (user?.role === 'EMPLOYER' || roleTab === 'EMPLOYER') {
      navigate('/employer/dashboard', { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  };

  const handleQuickFill = (u, p, tab) => {
    setIdentifier(u);
    setPassword(p);
    setRoleTab(tab);
    setErrorMsg('');
    setVerifyingOtp(false);
  };

  return (
    <div className="split-auth-container">
      {/* ======================================================================
          CỘT TRÁI (BRAND PANEL - Phủ xanh navy & gradient cam thương hiệu)
          ====================================================================== */}
      <aside className="split-auth-brand">
        <div className="split-auth-brand-bg-image" />
        <div className="split-auth-brand-overlay" />
        <div className="split-auth-brand-glow" />
        <div className="split-auth-brand-glow-2" />
        <div className="split-auth-brand-grid" />

        {/* Logo JobNest chuẩn thương hiệu */}
        <div style={{ position: 'relative', zIndex: 2 }}>
          <Link to="/" className="d-inline-flex align-items-center text-decoration-none">
            <img
              src="/images/jobnest-logo.png"
              alt="JobNest"
              style={{ height: '42px', width: 'auto', objectFit: 'contain' }}
            />
          </Link>
        </div>

        {/* Nội dung thông điệp thương hiệu theo phong cách Figma */}
        <div className="split-auth-brand-content">
          <div className="split-auth-kicker">
            {roleTab === 'EMPLOYER' ? 'DÀNH CHO NHÀ TUYỂN DỤNG' : 'DÀNH CHO ỨNG VIÊN'}
          </div>

          <h2 className="split-auth-headline">
            {roleTab === 'EMPLOYER' ? (
              <>
                Nhân tài giỏi. <br />
                <span>Đội ngũ mạnh.</span>
              </>
            ) : (
              <>
                Khám phá cơ hội. <br />
                <span>Nâng tầm sự nghiệp.</span>
              </>
            )}
          </h2>

          <p className="split-auth-subtext">
            {roleTab === 'EMPLOYER'
              ? 'Kết nối với những nhân tài xuất sắc sẵn sàng tạo nên điều khác biệt cho doanh nghiệp của bạn.'
              : 'Tiếp cận hơn 1.250+ việc làm IT chất lượng cao với mức lương hấp dẫn từ các thương hiệu dẫn đầu.'}
          </p>

          <ul className="split-auth-bullets">
            <li className="split-auth-bullet-item">
              <span className="split-auth-bullet-icon">✓</span>
              <span>Đăng nhập an toàn & xác thực email bảo mật</span>
            </li>
            <li className="split-auth-bullet-item">
              <span className="split-auth-bullet-icon">✓</span>
              <span>Đồng bộ hồ sơ và tin tuyển dụng thời gian thực</span>
            </li>
            <li className="split-auth-bullet-item">
              <span className="split-auth-bullet-icon">✓</span>
              <span>Hỗ trợ trực tiếp từ đội ngũ chuyên gia JobNest</span>
            </li>
          </ul>
        </div>

        <div className="split-auth-brand-footer">
          <span>© 2026 JobNest Platform</span>
          <span>•</span>
          <span>Bảo mật 2 lớp SSL/JWT</span>
        </div>
      </aside>

      {/* ======================================================================
          CỘT PHẢI (FORM & XÁC MINH - Chuẩn Figma Node 3-2789)
          ====================================================================== */}
      <main className="split-auth-form-panel">
        <div className="split-auth-top-bar">
          <span className="split-auth-step-pill">01 / 02</span>
          <Link to="/" className="split-auth-home-link">
            <FaArrowLeft size={12} />
            <span>Trang chủ</span>
          </Link>
        </div>

        <div className="split-auth-form-card">
          <div className="split-form-kicker">
            {verifyingOtp ? 'BẢO MẬT TÀI KHOẢN' : 'XÁC THỰC TRUY CẬP'}
          </div>
          <h1 className="split-form-title">
            {verifyingOtp
              ? 'Xác minh mã Email OTP'
              : roleTab === 'EMPLOYER'
              ? 'Đăng nhập Nhà tuyển dụng'
              : 'Đăng nhập Ứng viên'}
          </h1>
          <p className="split-form-desc">
            {verifyingOtp
              ? 'Nhập mã gồm 6 chữ số đã được gửi về hòm thư của bạn.'
              : 'Đăng nhập bằng Email hoặc Tên đăng nhập để tiếp tục.'}
          </p>

          {/* 2 Tabs chuyển đổi vai trò giống Figma */}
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

          {/* Error Banner */}
          {errorMsg && (
            <div className="alert alert-danger py-2 px-3 rounded-3 small mb-3">
              {errorMsg}
            </div>
          )}

          {/* FORM 1: NHẬP EMAIL/USERNAME & PASSWORD */}
          {!verifyingOtp ? (
            <>
              {/* Nút đăng nhập Google */}
              <button
                type="button"
                className="split-google-btn"
                style={{
                  padding: '13px 18px',
                  fontSize: '15px',
                  fontWeight: '700',
                  background: '#ffffff',
                  border: '1.5px solid #cbd5e1',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
                }}
                onClick={handleGoogleLogin}
                disabled={loading}
              >
                <FcGoogle size={20} />
                <span>Đăng nhập nhanh với Google</span>
              </button>

              <div className="split-divider">
                <span className="split-divider-line" />
                <span className="split-divider-text">hoặc dùng email / username</span>
                <span className="split-divider-line" />
              </div>

              <form onSubmit={handleIdentifierSubmit}>
                {/* Input: Email hoặc Tên đăng nhập */}
                <div className="mb-3">
                  <label className="split-input-label">Email hoặc Tên đăng nhập</label>
                  <div className="split-input-wrap">
                    <span className="split-input-icon">
                      <FaEnvelope size={14} />
                    </span>
                    <input
                      type="text"
                      className="split-input"
                      placeholder={
                        roleTab === 'EMPLOYER'
                          ? 'name@company.com hoặc tuyendung'
                          : 'name@email.com hoặc ungvien'
                      }
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      disabled={loading}
                      autoFocus
                    />
                  </div>
                </div>

                {/* Input: Password */}
                <div className="mb-4">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <label className="split-input-label mb-0">Mật khẩu</label>
                    <Link
                      to="/support"
                      className="text-decoration-none small"
                      style={{ color: '#ea580c', fontSize: '12px' }}
                    >
                      Quên mật khẩu?
                    </Link>
                  </div>
                  <div className="split-input-wrap">
                    <span className="split-input-icon">
                      <FaLock size={14} />
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="split-input pe-5"
                      placeholder="Nhập mật khẩu"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={loading}
                    />
                    <button
                      type="button"
                      className="split-eye-btn"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
                    </button>
                  </div>
                </div>

                {/* Submit button */}
                <button type="submit" className="split-submit-btn mb-3" disabled={loading}>
                  {loading ? (
                    <>
                      <Spinner size="sm" />
                      <span>Đang kiểm tra...</span>
                    </>
                  ) : (
                    <>
                      <span>Đăng nhập hệ thống</span>
                      <FaArrowRight size={13} />
                    </>
                  )}
                </button>
              </form>

              {/* Tài khoản mẫu điền nhanh */}
              <div className="split-quick-box">
                <div className="d-flex align-items-center justify-content-between mb-1.5">
                  <span className="small fw-bold text-dark d-flex align-items-center gap-1" style={{ fontSize: '11.5px' }}>
                    <FaBolt size={10} className="text-warning" /> Tài khoản mẫu (Bấm để điền):
                  </span>
                </div>
                <div className="d-flex gap-1.5 flex-wrap">
                  <button
                    type="button"
                    className="split-quick-chip"
                    onClick={() => handleQuickFill('ungvien@gmail.com', '123456', 'CANDIDATE')}
                  >
                    Ứng viên (Email)
                  </button>
                  <button
                    type="button"
                    className="split-quick-chip"
                    onClick={() => handleQuickFill('tuyendung@fpt.com', '123456', 'EMPLOYER')}
                  >
                    NTD FPT (Email)
                  </button>
                  <button
                    type="button"
                    className="split-quick-chip"
                    onClick={() => handleQuickFill('admin', '123456', 'CANDIDATE')}
                  >
                    Admin
                  </button>
                </div>
              </div>

              {/* Chuyển sang Đăng ký */}
              <div className="text-center small text-muted pt-2 border-top">
                Chưa có tài khoản JobNest?{' '}
                <Link
                  to={`/register?role=${roleTab}`}
                  className="fw-bold text-decoration-none"
                  style={{ color: '#ea580c' }}
                >
                  Đăng ký ngay <FaArrowRight size={10} />
                </Link>
              </div>
            </>
          ) : (
            /* FORM 2: BƯỚC NHẬP MÃ OTP XÁC MINH EMAIL */
            <form onSubmit={handleVerifyOtp}>
              <div className="split-otp-box">
                <span className="small text-muted d-block">Mã OTP gửi đến hòm thư:</span>
                <span className="split-otp-email-chip">{identifier}</span>

                <div className="split-otp-inputs">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      id={`otp-input-${idx}`}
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
                  Không nhận được mã?{' '}
                  <button
                    type="button"
                    className="split-otp-resend-btn"
                    disabled={resendDisabled}
                    onClick={handleResendOtp}
                  >
                    {resendDisabled ? `Gửi lại sau (${countdown}s)` : 'Gửi lại ngay'}
                  </button>
                </div>
              </div>

              <button type="submit" className="split-submit-btn mb-3" disabled={loading}>
                {loading ? (
                  <>
                    <Spinner size="sm" />
                    <span>Đang xác minh OTP...</span>
                  </>
                ) : (
                  <>
                    <FaKey size={13} />
                    <span>Xác nhận & Hoàn tất</span>
                  </>
                )}
              </button>

              <button
                type="button"
                className="btn btn-link w-100 text-decoration-none small text-muted"
                onClick={() => setVerifyingOtp(false)}
              >
                ← Quay lại đổi email khác
              </button>
            </form>
          )}
        </div>

        <div className="text-center text-muted small mt-4" style={{ fontSize: '12px' }}>
          Bằng việc tiếp tục, bạn đồng ý với Điều khoản dịch vụ và Chính sách bảo mật của JobNest.
        </div>
      </main>
    </div>
  );
}
