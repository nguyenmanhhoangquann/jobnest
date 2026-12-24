import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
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

  const canRoleAccessPath = (u, path) => {
    const role = u?.role;
    const isInterviewer = role === 'INTERVIEWER' || Boolean(u?.isInterviewer);
    if (!path || typeof path !== 'string') return false;
    if (path.startsWith('/login') || path.startsWith('/register')) return false;
    if (path.startsWith('/admin')) return role === 'ADMIN';
    if (path.startsWith('/employer/applications') || path.startsWith('/employer/interviews')) {
      return role === 'EMPLOYER';
    }
    if (path.startsWith('/employer')) return role === 'EMPLOYER' || role === 'ADMIN';
    if (path.startsWith('/interviewer')) return isInterviewer;
    if (path.startsWith('/candidate/resumes')) return role === 'CANDIDATE';
    if (path.startsWith('/candidate') || path.startsWith('/saved-jobs')) {
      return role === 'CANDIDATE' || role === 'ADMIN';
    }
    return true;
  };

  const redirectUser = (u) => {
    const fromPath = location.state?.from;
    if (canRoleAccessPath(u, fromPath)) {
      navigate(fromPath, { replace: true });
    } else if (u?.role === 'ADMIN') {
      navigate('/admin/dashboard', { replace: true });
    } else if (u?.role === 'EMPLOYER') {
      navigate('/employer/dashboard', { replace: true });
    } else if (u?.role === 'INTERVIEWER') {
      navigate('/interviewer/dashboard', { replace: true });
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
    <div className="ind-auth-page">
      <Link to="/" className="ind-auth-brand" aria-label="JobNest Trang chủ">
        <img src="/images/jobnest-logo.png" alt="JobNest" />
      </Link>

      <div className="ind-auth-card">
        <h1 className="ind-auth-title">
          {forgotStep === 'EMAIL'
            ? 'Quên mật khẩu'
            : forgotStep === 'RESET'
            ? 'Đặt lại mật khẩu mới'
            : 'Sẵn sàng cho bước tiến mới?'}
        </h1>
        <p className="ind-auth-desc">
          {forgotStep === 'EMAIL'
            ? 'Nhập Email hoặc Tên đăng nhập để nhận mã OTP 6 số qua Gmail.'
            : forgotStep === 'RESET'
            ? `Nhập mã OTP gửi tới ${demoOtpBanner?.maskedTarget || forgotEmail} và mật khẩu mới.`
            : 'Đăng nhập bằng Google hoặc tài khoản cá nhân để tiếp tục.'}
        </p>

        {forgotStep === 'NONE' && (
          <div className="ind-auth-role-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'CANDIDATE'}
              className={`ind-auth-role-tab ${roleTab === 'CANDIDATE' ? 'is-active' : ''}`}
              onClick={() => setRoleTab('CANDIDATE')}
            >
              <FaGraduationCap size={14} />
              <span>Ứng viên</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={roleTab === 'EMPLOYER'}
              className={`ind-auth-role-tab ${roleTab === 'EMPLOYER' ? 'is-active' : ''}`}
              onClick={() => setRoleTab('EMPLOYER')}
            >
              <FaBuilding size={13} />
              <span>Nhà tuyển dụng</span>
            </button>
          </div>
        )}

        {forgotStep === 'NONE' && resetSuccessMsg && (
          <div className="ind-auth-alert is-success">{resetSuccessMsg}</div>
        )}

        {errorMsg && <div className="ind-auth-alert is-error">{errorMsg}</div>}

        {forgotStep === 'NONE' ? (
          <>
            <button
              type="button"
              className="ind-auth-google-btn"
              onClick={handleGoogleLogin}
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

            <form onSubmit={handleIdentifierSubmit}>
              <div className="ind-auth-field">
                <label className="ind-auth-label">
                  Email hoặc Tên đăng nhập <span className="ind-auth-req">*</span>
                </label>
                <div className="ind-auth-input-wrap">
                  <input
                    type="text"
                    className="ind-auth-input"
                    placeholder={
                      roleTab === 'EMPLOYER'
                        ? 'name@company.com hoặc tuyendung'
                        : 'name@gmail.com hoặc ungvien'
                    }
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    disabled={loading}
                    autoFocus
                  />
                </div>
              </div>

              <div className="ind-auth-field">
                <div className="ind-auth-label-row">
                  <label className="ind-auth-label">
                    Mật khẩu <span className="ind-auth-req">*</span>
                  </label>
                  <button
                    type="button"
                    className="ind-auth-link"
                    style={{ fontSize: '12.5px' }}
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
                <div className="ind-auth-input-wrap">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="ind-auth-input has-eye"
                    placeholder="Nhập mật khẩu"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={loading}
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
              </div>

              <button type="submit" className="ind-auth-submit" disabled={loading}>
                {loading ? (
                  <>
                    <Spinner size="sm" />
                    <span>Đang kiểm tra...</span>
                  </>
                ) : (
                  <>
                    <span>Đăng nhập</span>
                    <FaArrowRight size={13} />
                  </>
                )}
              </button>
            </form>

            <div className="ind-auth-switch">
              Chưa có tài khoản JobNest?{' '}
              <Link to={`/register?role=${roleTab}`} className="ind-auth-link">
                Đăng ký tài khoản
              </Link>
            </div>

            <div className="ind-auth-quick">
              <span className="ind-auth-quick-label">Thử nhanh:</span>
              <div className="ind-auth-quick-row">
                <button
                  type="button"
                  className="ind-auth-chip"
                  onClick={() => handleQuickFill('ungvien', '123456', 'CANDIDATE')}
                  title="Đăng nhập tài khoản Ứng viên (ungvien / 123456)"
                >
                  Ứng viên
                </button>
                <button
                  type="button"
                  className="ind-auth-chip"
                  onClick={() => handleQuickFill('tuyendung', '123456', 'EMPLOYER')}
                  title="Đăng nhập tài khoản NTD FPT (tuyendung / 123456)"
                >
                  NTD FPT
                </button>
                <button
                  type="button"
                  className="ind-auth-chip is-admin"
                  onClick={() => handleQuickFill('admin', '123456', 'CANDIDATE')}
                  title="Đăng nhập tài khoản Quản trị Admin (admin / 123456)"
                >
                  Admin
                </button>
              </div>
            </div>
          </>
        ) : forgotStep === 'EMAIL' ? (
          <form onSubmit={handleForgotSendOtp}>
            <div className="ind-auth-field">
              <label className="ind-auth-label">
                Email hoặc Tên đăng nhập <span className="ind-auth-req">*</span>
              </label>
              <div className="ind-auth-input-wrap">
                <input
                  type="text"
                  className="ind-auth-input"
                  placeholder="you@gmail.com hoặc ungvien"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  disabled={loading}
                  required
                  autoFocus
                />
              </div>
            </div>

            <button type="submit" className="ind-auth-submit" disabled={loading}>
              {loading ? (
                <>
                  <Spinner size="sm" />
                  <span>Đang gửi mã OTP...</span>
                </>
              ) : (
                <>
                  <span>Gửi mã xác thực OTP</span>
                  <FaArrowRight size={13} />
                </>
              )}
            </button>

            <div className="text-center mt-3">
              <button
                type="button"
                className="ind-auth-link-muted"
                onClick={() => {
                  setErrorMsg('');
                  setDemoOtpBanner(null);
                  setForgotStep('NONE');
                }}
              >
                ← Quay lại đăng nhập
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleResetPasswordSubmit}>
            {demoOtpBanner?.emailSent ? (
              <div className="ind-auth-alert is-success">
                Mã OTP đã được gửi tới <strong>{demoOtpBanner.maskedTarget}</strong>. Vui lòng kiểm tra Hộp thư đến hoặc mục Spam.
              </div>
            ) : demoOtpBanner?.otp ? (
              <div className="ind-auth-alert is-warn d-flex align-items-center justify-content-between gap-2">
                <div>
                  <div className="fw-semibold" style={{ fontSize: '12px' }}>
                    Chế độ Demo (máy chủ chưa bật gửi email):
                  </div>
                  <div>
                    Mã OTP: <strong className="font-monospace">{demoOtpBanner.otp}</strong>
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

            <div className="ind-auth-field">
              <label className="ind-auth-label">
                Mã OTP (6 chữ số) <span className="ind-auth-req">*</span>
              </label>
              <div className="ind-auth-input-wrap">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  className="ind-auth-input ind-auth-otp-input"
                  placeholder="000000"
                  value={resetOtp}
                  onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  disabled={loading}
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="ind-auth-field">
              <label className="ind-auth-label">
                Mật khẩu mới <span className="ind-auth-req">*</span>
              </label>
              <div className="ind-auth-input-wrap">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  className="ind-auth-input has-eye"
                  placeholder="Tối thiểu 6 ký tự"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={loading}
                  required
                />
                <button
                  type="button"
                  className="ind-auth-eye-btn"
                  onClick={() => setShowNewPassword((v) => !v)}
                  tabIndex={-1}
                  aria-label={showNewPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showNewPassword ? <FaEyeSlash size={15} /> : <FaEye size={15} />}
                </button>
              </div>
            </div>

            <div className="ind-auth-field">
              <label className="ind-auth-label">
                Xác nhận mật khẩu mới <span className="ind-auth-req">*</span>
              </label>
              <div className="ind-auth-input-wrap">
                <input
                  type={showConfirmNewPassword ? 'text' : 'password'}
                  className="ind-auth-input has-eye"
                  placeholder="Nhập lại mật khẩu mới"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  disabled={loading}
                  required
                />
                <button
                  type="button"
                  className="ind-auth-eye-btn"
                  onClick={() => setShowConfirmNewPassword((v) => !v)}
                  tabIndex={-1}
                  aria-label={showConfirmNewPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showConfirmNewPassword ? <FaEyeSlash size={15} /> : <FaEye size={15} />}
                </button>
              </div>
            </div>

            <button type="submit" className="ind-auth-submit" disabled={loading}>
              {loading ? <Spinner size="sm" /> : <span>Xác nhận đặt lại mật khẩu</span>}
            </button>

            <div className="d-flex justify-content-between align-items-center mt-3">
              <button
                type="button"
                className="ind-auth-link-muted"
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
                className="ind-auth-link"
                disabled={countdown > 0 || loading}
                onClick={handleForgotSendOtp}
              >
                {countdown > 0 ? `Gửi lại (${countdown}s)` : 'Gửi lại OTP'}
              </button>
            </div>
          </form>
        )}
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
