import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FaEye,
  FaEyeSlash,
  FaLock,
  FaEnvelope,
  FaArrowRight,
  FaArrowLeft,
  FaBuilding,
  FaGraduationCap,
  FaBolt,
  FaKey,
} from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import { useAuth } from '../context/AuthContext.jsx';
import authApi from '../api/authApi.js';
import { showToast } from '../components/common/ToastHost.jsx';
import { Spinner } from '../components/common/Loading.jsx';
import { GOOGLE_CLIENT_ID } from '../constants.js';
import '../styles/split-auth.css';

export default function Login() {
  const [roleTab, setRoleTab] = useState('CANDIDATE'); // CANDIDATE | EMPLOYER
  const roleTabRef = React.useRef(roleTab);
  roleTabRef.current = roleTab;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Luồng Quên mật khẩu (Email hoặc Tên đăng nhập -> OTP 6 số -> Đặt mật khẩu mới)
  const [forgotStep, setForgotStep] = useState('NONE'); // NONE | EMAIL | RESET
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotAccountKey, setForgotAccountKey] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [demoOtpBanner, setDemoOtpBanner] = useState(null);
  const [resetSuccessMsg, setResetSuccessMsg] = useState('');
  const [countdown, setCountdown] = useState(0);

  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  const redirectUser = (u) => {
    if (location.state?.from) {
      navigate(location.state.from, { replace: true });
    } else if (u?.role === 'ADMIN') {
      navigate('/admin/dashboard', { replace: true });
    } else if (u?.role === 'EMPLOYER') {
      navigate('/employer/dashboard', { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  };

  const handleGoogleLogin = () => {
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
              showToast('success', `Đăng nhập Google thành công! Chào mừng ${loggedUser.fullName}`);
              redirectUser(loggedUser);
            } catch (err) {
              const msg = err?.message || 'Xác thực Google thất bại. Vui lòng thử lại.';
              setErrorMsg(msg);
              showToast('error', msg);
            } finally {
              setLoading(false);
            }
          },
          error_callback: () => {
            showToast('info', 'Bạn đã hủy đăng nhập Google hoặc trình duyệt đang chặn cửa sổ bật lên.');
          },
        });
        client.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (err) {
        console.warn('Google prompt error:', err);
      }
    }

    setErrorMsg('Dịch vụ Google Identity chưa sẵn sàng. Vui lòng tải lại trang hoặc đăng nhập bằng tài khoản/mật khẩu.');
    showToast('error', 'Không thể mở cửa sổ đăng nhập Google lúc này.');
  };

  const handleIdentifierSubmit = async (e) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setErrorMsg('Vui lòng nhập email / tên đăng nhập và mật khẩu.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    setResetSuccessMsg('');

    try {
      const loggedUser = await login(identifier.trim(), password);
      showToast('success', `Đăng nhập thành công! Chào mừng ${loggedUser.fullName || loggedUser.username}`);
      redirectUser(loggedUser);
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Email, tên đăng nhập hoặc mật khẩu không chính xác.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSendOtp = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const targetIdentifier = forgotEmail.trim();
    if (!targetIdentifier) {
      setErrorMsg('Vui lòng nhập Email hoặc Tên đăng nhập đã đăng ký.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await authApi.forgotPassword(targetIdentifier);
      setForgotAccountKey(res?.accountIdentifier || targetIdentifier);
      setDemoOtpBanner({
        otp: res?.demoOtp || '',
        emailSent: Boolean(res?.emailSent),
        maskedTarget: res?.maskedTarget || targetIdentifier,
      });
      setForgotStep('RESET');
      setCountdown(60);
      showToast('success', res?.message || 'Đã tạo mã OTP đặt lại mật khẩu.');
    } catch (err) {
      setErrorMsg(err?.message || 'Không tìm thấy tài khoản khớp với thông tin này.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (resetOtp.trim().length < 6) {
      setErrorMsg('Vui lòng nhập đủ 6 chữ số mã OTP.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorMsg('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('Xác nhận mật khẩu mới không khớp.');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    const targetKey = forgotAccountKey || forgotEmail.trim();
    try {
      const res = await authApi.resetPassword({
        identifier: targetKey,
        email: targetKey,
        otp: resetOtp.trim(),
        newPassword,
      });
      const okMsg = res?.message || 'Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.';
      showToast('success', okMsg);
      setResetSuccessMsg(okMsg);
      setIdentifier(res?.email || res?.username || targetKey);
      setPassword('');
      setResetOtp('');
      setNewPassword('');
      setConfirmNewPassword('');
      setDemoOtpBanner(null);
      setForgotAccountKey('');
      setForgotStep('NONE');
    } catch (err) {
      setErrorMsg(err?.message || 'Mã OTP không chính xác hoặc đã hết hạn.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (u, p, tab) => {
    setIdentifier(u);
    setPassword(p);
    setRoleTab(tab);
    setErrorMsg('');
    setForgotStep('NONE');

    setLoading(true);
    login(u, p)
      .then((loggedUser) => {
        showToast('success', `Đăng nhập thành công! Chào mừng ${loggedUser.fullName || loggedUser.username}`);
        redirectUser(loggedUser);
      })
      .catch((err) => {
        const msg = err?.response?.data?.message || err?.message || 'Lỗi đăng nhập.';
        setErrorMsg(msg);
      })
      .finally(() => {
        setLoading(false);
      });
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
              : 'Tiếp cận hàng trăm việc làm chất lượng cao với mức lương hấp dẫn từ các thương hiệu dẫn đầu.'}
          </p>

          <ul className="split-auth-bullets">
            <li className="split-auth-bullet-item">
              <span className="split-auth-bullet-icon">✓</span>
              <span>Đăng nhập an toàn &amp; xác thực JWT bảo mật</span>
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
          <span>Bảo mật SSL/JWT</span>
        </div>
      </aside>

      <main className="split-auth-form-panel">
        <div className="split-auth-top-bar">
          <span className="split-auth-step-pill">
            {forgotStep === 'NONE' ? 'ĐĂNG NHẬP' : 'KHÔI PHỤC MẬT KHẨU'}
          </span>
          <Link to="/" className="split-auth-home-link">
            <FaArrowLeft size={12} />
            <span>Trang chủ</span>
          </Link>
        </div>

        <div className="split-auth-form-card">
          <div className="split-form-kicker">
            {forgotStep !== 'NONE' ? 'BẢO MẬT TÀI KHOẢN' : 'XÁC THỰC TRUY CẬP'}
          </div>
          <h1 className="split-form-title">
            {forgotStep === 'EMAIL'
              ? 'Quên mật khẩu'
              : forgotStep === 'RESET'
              ? 'Đặt lại mật khẩu mới'
              : roleTab === 'EMPLOYER'
              ? 'Đăng nhập Nhà tuyển dụng'
              : 'Đăng nhập Ứng viên'}
          </h1>
          <p className="split-form-desc">
            {forgotStep === 'EMAIL'
              ? 'Nhập Email hoặc Tên đăng nhập đã đăng ký (hỗ trợ cả tài khoản từng đăng nhập bằng Google muốn đặt mật khẩu riêng).'
              : forgotStep === 'RESET'
              ? `Nhập mã OTP xác thực cho tài khoản ${demoOtpBanner?.maskedTarget || forgotEmail} và mật khẩu mới của bạn.`
              : 'Đăng nhập bằng Email hoặc Tên đăng nhập để tiếp tục.'}
          </p>

          {forgotStep === 'NONE' && (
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

          {forgotStep === 'NONE' && resetSuccessMsg && (
            <div className="alert alert-success py-2 px-3 rounded-3 small mb-3">
              {resetSuccessMsg}
            </div>
          )}

          {errorMsg && (
            <div className="alert alert-danger py-2 px-3 rounded-3 small mb-3">
              {errorMsg}
            </div>
          )}

          {forgotStep === 'NONE' ? (
            <>
              <form onSubmit={handleIdentifierSubmit}>
                <div className="mb-2">
                  <label className="split-input-label">Email hoặc Tên đăng nhập</label>
                  <div className="split-input-wrap">
                    <span className="split-input-icon">
                      <FaEnvelope size={13} />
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

                <div className="mb-2.5">
                  <div className="d-flex justify-content-between align-items-center mb-0.5">
                    <label className="split-input-label mb-0">Mật khẩu</label>
                    <button
                      type="button"
                      className="btn btn-link p-0 text-decoration-none"
                      style={{ color: '#ea580c', fontSize: '11.5px' }}
                      onClick={() => {
                        setErrorMsg('');
                        setResetSuccessMsg('');
                        setDemoOtpBanner(null);
                        setResetOtp('');
                        setForgotEmail(identifier.trim());
                        setForgotAccountKey('');
                        setForgotStep('EMAIL');
                      }}
                    >
                      Quên mật khẩu?
                    </button>
                  </div>
                  <div className="split-input-wrap">
                    <span className="split-input-icon">
                      <FaLock size={13} />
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
                      {showPassword ? <FaEyeSlash size={13} /> : <FaEye size={13} />}
                    </button>
                  </div>
                </div>

                <button type="submit" className="split-submit-btn" disabled={loading}>
                  {loading ? (
                    <>
                      <Spinner size="sm" />
                      <span>Đang kiểm tra...</span>
                    </>
                  ) : (
                    <>
                      <span>Đăng nhập hệ thống</span>
                      <FaArrowRight size={12} />
                    </>
                  )}
                </button>
              </form>

              <div className="split-divider">
                <span className="split-divider-line" />
                <span className="split-divider-text">hoặc đăng nhập bằng</span>
                <span className="split-divider-line" />
              </div>

              <button
                type="button"
                className="btn-google-standard"
                onClick={handleGoogleLogin}
                disabled={loading}
              >
                <FcGoogle size={18} />
                <span>Đăng nhập bằng Google</span>
              </button>

              <div className="split-quick-box">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <span className="small fw-bold text-dark d-flex align-items-center gap-1" style={{ fontSize: '11px' }}>
                    <FaBolt size={9} className="text-warning" /> Đăng nhập nhanh tài khoản mẫu (1-Chạm):
                  </span>
                </div>
                <div className="d-flex gap-1.5 flex-wrap">
                  <button
                    type="button"
                    className="split-quick-chip"
                    onClick={() => handleQuickFill('ungvien', '123456', 'CANDIDATE')}
                    title="Đăng nhập tài khoản Ứng viên (ungvien / 123456)"
                  >
                    Ứng viên
                  </button>
                  <button
                    type="button"
                    className="split-quick-chip"
                    onClick={() => handleQuickFill('tuyendung', '123456', 'EMPLOYER')}
                    title="Đăng nhập tài khoản NTD FPT (tuyendung / 123456)"
                  >
                    NTD FPT
                  </button>
                  <button
                    type="button"
                    className="split-quick-chip"
                    style={{ borderColor: '#ea580c', color: '#ea580c', background: '#fff7ed', fontWeight: 'bold' }}
                    onClick={() => handleQuickFill('admin', '123456', 'CANDIDATE')}
                    title="Đăng nhập tài khoản Quản trị Admin (admin / 123456)"
                  >
                    ⚡ Admin (Quản trị)
                  </button>
                </div>
              </div>

              <div className="split-auth-switch-link">
                Chưa có tài khoản JobNest?{' '}
                <Link
                  to={`/register?role=${roleTab}`}
                  className="fw-bold text-decoration-none"
                  style={{ color: '#ea580c' }}
                >
                  Đăng ký ngay <FaArrowRight size={9} />
                </Link>
              </div>
            </>
          ) : forgotStep === 'EMAIL' ? (
            <form onSubmit={handleForgotSendOtp}>
              <div className="mb-3">
                <label className="split-input-label">Email hoặc Tên đăng nhập</label>
                <div className="split-input-wrap">
                  <span className="split-input-icon">
                    <FaEnvelope size={13} />
                  </span>
                  <input
                    type="text"
                    className="split-input"
                    placeholder="VD: you@email.com hoặc ungvien"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    disabled={loading}
                    required
                    autoFocus
                  />
                </div>
              </div>

              <button type="submit" className="split-submit-btn mb-3" disabled={loading}>
                {loading ? <Spinner size="sm" /> : <><FaKey size={12} /> <span>Gửi mã xác thực OTP</span></>}
              </button>

              <button
                type="button"
                className="btn btn-link w-100 text-decoration-none small text-muted"
                onClick={() => {
                  setErrorMsg('');
                  setDemoOtpBanner(null);
                  setForgotStep('NONE');
                }}
              >
                ← Quay lại đăng nhập
              </button>
            </form>
          ) : (
            <form onSubmit={handleResetPasswordSubmit}>
              {demoOtpBanner?.emailSent ? (
                <div className="alert alert-success py-2 px-3 rounded-3 small mb-3">
                  Mã OTP đã được gửi tới <strong>{demoOtpBanner.maskedTarget}</strong>. Vui lòng kiểm tra Hộp thư đến hoặc mục Spam.
                </div>
              ) : demoOtpBanner?.otp ? (
                <div
                  className="py-2 px-3 rounded-3 small mb-3 d-flex align-items-center justify-content-between gap-2"
                  style={{ background: '#fff7ed', border: '1px solid #fdba74', color: '#9a3412' }}
                >
                  <div>
                    <div className="fw-semibold" style={{ fontSize: '12px' }}>
                      Chế độ Demo (máy chủ chưa bật SMTP gửi mail):
                    </div>
                    <div style={{ fontSize: '12.5px' }}>
                      Mã OTP của bạn là{' '}
                      <strong className="font-monospace" style={{ fontSize: '14px', letterSpacing: '1.5px', color: '#c2410c' }}>
                        {demoOtpBanner.otp}
                      </strong>{' '}
                      (hiệu lực 5 phút)
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm fw-semibold flex-shrink-0"
                    style={{ background: '#ea580c', color: '#ffffff', borderRadius: '6px', fontSize: '12px' }}
                    onClick={() => setResetOtp(demoOtpBanner.otp)}
                  >
                    Điền mã
                  </button>
                </div>
              ) : null}

              <div className="mb-2">
                <label className="split-input-label">Mã OTP (6 chữ số)</label>
                <div className="split-input-wrap">
                  <span className="split-input-icon">
                    <FaKey size={13} />
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    className="split-input"
                    placeholder="Nhập mã 6 số"
                    value={resetOtp}
                    onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    disabled={loading}
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className="mb-2">
                <label className="split-input-label">Mật khẩu mới</label>
                <div className="split-input-wrap">
                  <span className="split-input-icon">
                    <FaLock size={13} />
                  </span>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    className="split-input pe-5"
                    placeholder="Tối thiểu 6 ký tự"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={loading}
                    required
                  />
                  <button
                    type="button"
                    className="split-eye-btn"
                    onClick={() => setShowNewPassword((v) => !v)}
                    tabIndex={-1}
                  >
                    {showNewPassword ? <FaEyeSlash size={13} /> : <FaEye size={13} />}
                  </button>
                </div>
              </div>

              <div className="mb-3">
                <label className="split-input-label">Xác nhận mật khẩu mới</label>
                <div className="split-input-wrap">
                  <span className="split-input-icon">
                    <FaLock size={13} />
                  </span>
                  <input
                    type={showConfirmNewPassword ? 'text' : 'password'}
                    className="split-input pe-5"
                    placeholder="Nhập lại mật khẩu mới"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    disabled={loading}
                    required
                  />
                  <button
                    type="button"
                    className="split-eye-btn"
                    onClick={() => setShowConfirmNewPassword((v) => !v)}
                    tabIndex={-1}
                  >
                    {showConfirmNewPassword ? <FaEyeSlash size={13} /> : <FaEye size={13} />}
                  </button>
                </div>
              </div>

              <button type="submit" className="split-submit-btn mb-2" disabled={loading}>
                {loading ? <Spinner size="sm" /> : <span>Xác nhận đặt lại mật khẩu</span>}
              </button>

              <div className="d-flex justify-content-between align-items-center small mt-2">
                <button
                  type="button"
                  className="btn btn-link p-0 text-decoration-none small text-muted"
                  onClick={() => {
                    setErrorMsg('');
                    setDemoOtpBanner(null);
                    setForgotStep('NONE');
                  }}
                >
                  ← Quay lại đăng nhập
                </button>
                <button
                  type="button"
                  className="btn btn-link p-0 text-decoration-none small"
                  style={{ color: '#ea580c' }}
                  disabled={countdown > 0 || loading}
                  onClick={handleForgotSendOtp}
                >
                  {countdown > 0 ? `Gửi lại (${countdown}s)` : 'Gửi lại OTP'}
                </button>
              </div>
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
