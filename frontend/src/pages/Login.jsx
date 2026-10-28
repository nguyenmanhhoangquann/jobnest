import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { FaArrowLeft } from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import { useAuth } from '../context/AuthContext.jsx';
import { showToast } from '../components/common/ToastHost.jsx';
import { Spinner } from '../components/common/Loading.jsx';
import { GOOGLE_CLIENT_ID } from '../constants.js';
import '../styles/builtin-auth.css';

export default function Login() {
  const [roleTab, setRoleTab] = useState('CANDIDATE'); // CANDIDATE | EMPLOYER
  const [emailInput, setEmailInput] = useState('');
  const [loading, setLoading] = useState(false);

  const { loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectUser = (u) => {
    if (location.state?.from) {
      navigate(location.state.from, { replace: true });
    } else if (u?.role === 'ADMIN') {
      navigate('/admin/dashboard', { replace: true });
    } else if (u?.role === 'EMPLOYER' || roleTab === 'EMPLOYER') {
      navigate('/employer/dashboard', { replace: true });
    } else {
      navigate('/', { replace: true });
    }
  };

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

  const onGoogleSuccess = async (response) => {
    if (!response?.credential) {
      showToast('error', 'Không nhận được thông tin xác thực từ Google');
      return;
    }
    const profile = decodeGoogleCredential(response.credential);
    if (!profile) {
      showToast('error', 'Lỗi giải mã tài khoản Google');
      return;
    }

    try {
      const loggedUser = await loginWithGoogle(profile, roleTab);
      showToast('success', `Đăng nhập Google thành công! Chào mừng ${loggedUser.fullName}`);
      redirectUser(loggedUser);
    } catch (err) {
      showToast('error', 'Lỗi đăng nhập Google: ' + (err.message || 'Vui lòng thử lại'));
    }
  };

  useEffect(() => {
    const initGoogle = () => {
      if (typeof window !== 'undefined' && window.google?.accounts?.id) {
        try {
          window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: onGoogleSuccess,
            auto_select: false,
          });

          const mount = document.getElementById('builtin-google-mount');
          if (mount) {
            mount.innerHTML = '';
            window.google.accounts.id.renderButton(mount, {
              theme: 'outline',
              size: 'large',
              type: 'standard',
              shape: 'pill',
              text: 'continue_with',
              logo_alignment: 'left',
              width: 380,
            });
          }
        } catch (e) {
          console.warn('Google SDK init error:', e);
        }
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

  const handleGooglePopupClick = () => {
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
                const loggedUser = loginWithGoogle(profile, roleTab);
                showToast('success', `Đăng nhập thành công! Chào mừng ${loggedUser.fullName}`);
                redirectUser(loggedUser);
              } catch {
                showToast('error', 'Lỗi kết nối tài khoản Google');
              }
            }
          },
        });
        client.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch (e) {
        console.warn('Google popup error:', e);
      }
    }
  };

  const handleMagicEmailSubmit = async (e) => {
    e.preventDefault();
    const email = emailInput.trim();
    if (!email || !email.includes('@')) {
      showToast('error', 'Vui lòng nhập email hợp lệ!');
      return;
    }

    setLoading(true);
    try {
      await new Promise((r) => setTimeout(r, 500));
      const profileName = email.split('@')[0];
      const profile = {
        email,
        name: profileName,
        fullName: profileName,
        picture: `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(profileName)}`,
      };
      const loggedUser = loginWithGoogle(profile, roleTab);
      showToast('success', `Đăng nhập thành công với ${email}!`);
      redirectUser(loggedUser);
    } catch {
      showToast('error', 'Không thể hoàn tất đăng nhập vào lúc này.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="builtin-auth-page">
      <div className="builtin-auth-bg-layer" />
      <div className="builtin-auth-bg-ambient" />

      <Link to="/" className="builtin-auth-back-link">
        <FaArrowLeft size={12} />
        <span>Trang chủ</span>
      </Link>

      <div className="builtin-auth-wrapper">
        <div className="builtin-form-card">
          <div className="builtin-brand-logo-wrap">
            <Link to="/" className="d-inline-block">
              <img
                src="/images/jobnest-logo.png"
                alt="JobNest"
                className="builtin-brand-logo"
              />
            </Link>
          </div>

          <h1 className="builtin-form-title">
            {roleTab === 'EMPLOYER' ? 'Đăng nhập Nhà tuyển dụng' : 'Đăng nhập Ứng viên'}
          </h1>

          <div className="builtin-form-switch-prompt">
            Chưa có tài khoản?{' '}
            <Link to={`/register?role=${roleTab}`}>
              Đăng ký ngay
            </Link>
          </div>

          <div className="builtin-role-toggle">
            <button
              type="button"
              className={`builtin-role-btn ${roleTab === 'CANDIDATE' ? 'is-active builtin-role-btn--orange' : ''}`}
              onClick={() => setRoleTab('CANDIDATE')}
            >
              CANDIDATE (Ứng viên)
            </button>
            <button
              type="button"
              className={`builtin-role-btn ${roleTab === 'EMPLOYER' ? 'is-active builtin-role-btn--orange' : ''}`}
              onClick={() => setRoleTab('EMPLOYER')}
            >
              EMPLOYER (Nhà tuyển dụng)
            </button>
          </div>

          <div className="builtin-google-btn-wrap">
            <div id="builtin-google-mount" />
          </div>

          <button
            type="button"
            className="builtin-google-fallback-btn"
            onClick={handleGooglePopupClick}
          >
            <FcGoogle size={20} />
            <span>Tiếp tục với Google</span>
          </button>

          <div className="builtin-divider">
            <span className="builtin-divider-line" />
            <span className="builtin-divider-text">HOẶC DÙNG EMAIL</span>
            <span className="builtin-divider-line" />
          </div>

          <form onSubmit={handleMagicEmailSubmit}>
            <div className="builtin-input-group">
              <label className="builtin-input-label">
                {roleTab === 'EMPLOYER' ? 'Email công việc (Company Email)' : 'Email cá nhân'}
              </label>
              <input
                type="email"
                className="builtin-input"
                placeholder="name@company.com"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                required
                disabled={loading}
              />
              <p className="builtin-input-hint">
                Nhập email của bạn để tiếp tục hoặc đăng nhập tức thì.
              </p>
            </div>

            <button type="submit" className="builtin-submit-btn" disabled={loading}>
              {loading ? (
                <>
                  <Spinner size="sm" />
                  <span>ĐANG XỬ LÝ...</span>
                </>
              ) : (
                <span>ĐĂNG NHẬP / TIẾP TỤC</span>
              )}
            </button>
          </form>

          <p className="builtin-terms-note">
            Bằng việc tiếp tục, bạn đồng ý với <Link to="/about">Chính sách bảo mật</Link> và{' '}
            <Link to="/about">Điều khoản sử dụng</Link> của JobNest.
          </p>
        </div>

        <div className="builtin-proof-section">
          <div className="builtin-proof-badge-wrap">
            <div className="builtin-proof-badge">
              <span className="builtin-proof-badge-dot" />
              <span>Các Đội Ngũ Tuyển Dụng Hàng Đầu Tin Chọn JobNest</span>
            </div>
          </div>

          <div className="builtin-logo-grid">
            <div className="builtin-logo-tile">
              <img src="/images/companies/fpt.png" alt="FPT Software" onError={(e) => { e.target.style.display = 'none'; e.target.parentElement.innerHTML = '<span class="builtin-logo-tile-text">FPT Software</span>'; }} />
            </div>

            <div className="builtin-logo-tile">
              <img src="/images/companies/viettel.svg" alt="Viettel Group" onError={(e) => { e.target.style.display = 'none'; e.target.parentElement.innerHTML = '<span class="builtin-logo-tile-text">Viettel</span>'; }} />
            </div>

            <div className="builtin-logo-tile">
              <img src="/images/companies/vinhomes.svg" alt="Vinhomes" onError={(e) => { e.target.style.display = 'none'; e.target.parentElement.innerHTML = '<span class="builtin-logo-tile-text">Vinhomes</span>'; }} />
            </div>

            <div className="builtin-logo-tile">
              <img src="/images/companies/vinamilk.svg" alt="Vinamilk" onError={(e) => { e.target.style.display = 'none'; e.target.parentElement.innerHTML = '<span class="builtin-logo-tile-text">Vinamilk</span>'; }} />
            </div>

            <div className="builtin-logo-tile">
              <img src="/images/companies/vib.svg" alt="VIB Bank" onError={(e) => { e.target.style.display = 'none'; e.target.parentElement.innerHTML = '<span class="builtin-logo-tile-text">VIB Bank</span>'; }} />
            </div>

            <div className="builtin-logo-tile">
              <img src="/images/companies/toshiba.svg" alt="Toshiba" onError={(e) => { e.target.style.display = 'none'; e.target.parentElement.innerHTML = '<span class="builtin-logo-tile-text">Toshiba</span>'; }} />
            </div>

            <div className="builtin-logo-tile">
              <img src="/images/companies/sunhouse.svg" alt="Sunhouse" onError={(e) => { e.target.style.display = 'none'; e.target.parentElement.innerHTML = '<span class="builtin-logo-tile-text">Sunhouse</span>'; }} />
            </div>

            <div className="builtin-logo-tile">
              <span className="builtin-logo-tile-text" style={{ color: '#0f172a' }}>MB Bank</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
