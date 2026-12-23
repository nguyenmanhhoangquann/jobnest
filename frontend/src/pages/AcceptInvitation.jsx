import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  LuBuilding2,
  LuCircleCheck,
  LuCircleX,
  LuClock,
  LuShieldCheck,
  LuUserPlus,
  LuLogIn,
} from 'react-icons/lu';
import employeeApi from '../api/employeeApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { showToast } from '../components/common/ToastHost.jsx';
import { Spinner } from '../components/common/Loading.jsx';
import { formatDateTimeVN } from '../utils/textUtils.js';
import '../styles/indeed-auth.css';

export default function AcceptInvitation() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();
  const { user, isAuthenticated, login, applyAuthSession } = useAuth();

  const [loading, setLoading] = useState(true);
  const [inviteInfo, setInviteInfo] = useState(null);
  const [verifyError, setVerifyError] = useState('');

  // Form cho tài khoản mới
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Form đăng nhập nhanh nếu email đã có tài khoản
  const [loginPassword, setLoginPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [showDeclineBox, setShowDeclineBox] = useState(false);
  const [formError, setFormError] = useState('');
  const [doneState, setDoneState] = useState(null); // 'DECLINED' | null

  useEffect(() => {
    if (!token) {
      setVerifyError('Liên kết lời mời thiếu mã xác thực (token).');
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    employeeApi
      .verifyInvitation(token)
      .then((res) => {
        if (!mounted) return;
        setInviteInfo(res);
        if (res?.inviteeFullName) {
          setFullName(res.inviteeFullName);
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setVerifyError(
          err?.response?.data?.message || 'Liên kết lời mời không hợp lệ hoặc đã hết hạn.'
        );
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [token]);

  const isMatchingLoggedInUser =
    isAuthenticated &&
    user?.email &&
    inviteInfo?.email &&
    user.email.toLowerCase() === inviteInfo.email.toLowerCase();

  const handleNewAccountAccept = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!fullName.trim()) {
      setFormError('Vui lòng nhập họ và tên.');
      return;
    }
    const cleanPhone = phone.replace(/[\s.-]+/g, '').trim();
    if (!/^0[0-9]{9}$/.test(cleanPhone)) {
      setFormError('Số điện thoại phải gồm đúng 10 chữ số bắt đầu bằng số 0 (VD: 0978399177).');
      return;
    }
    if (password.length < 6) {
      setFormError('Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('Xác nhận mật khẩu chưa khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await employeeApi.acceptInvitation({
        token,
        fullName: fullName.trim(),
        phone: cleanPhone,
        password,
      });
      if (res?.token && res?.user) {
        applyAuthSession(res.token, res.user);
      }
      showToast('success', res?.message || 'Tham gia doanh nghiệp thành công!');
      navigate('/interviewer/dashboard', { replace: true });
    } catch (err) {
      setFormError(err?.response?.data?.message || 'Không thể chấp nhận lời mời.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExistingAccountLoginAndAccept = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (!isMatchingLoggedInUser) {
        if (!loginPassword) {
          setFormError('Vui lòng nhập mật khẩu tài khoản JobNest của bạn để xác minh.');
          setSubmitting(false);
          return;
        }
        await login(inviteInfo.email, loginPassword);
      }
      const res = await employeeApi.acceptInvitation({ token });
      if (res?.token && res?.user) {
        applyAuthSession(res.token, res.user);
      }
      showToast('success', res?.message || 'Đã kích hoạt quyền Người phỏng vấn!');
      navigate('/interviewer/dashboard', { replace: true });
    } catch (err) {
      setFormError(
        err?.response?.data?.message ||
          err?.message ||
          'Đăng nhập hoặc xác nhận lời mời thất bại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecline = async () => {
    setDeclining(true);
    setFormError('');
    try {
      const res = await employeeApi.declineInvitation({ token, reason: declineReason.trim() });
      showToast('info', res?.message || 'Bạn đã từ chối lời mời.');
      setDoneState('DECLINED');
    } catch (err) {
      setFormError(err?.response?.data?.message || 'Không thể từ chối lời mời.');
    } finally {
      setDeclining(false);
    }
  };

  return (
    <div className="ind-auth-page" style={{ padding: '32px 16px' }}>
      <Link to="/" className="ind-auth-brand" aria-label="JobNest Trang chủ">
        <img src="/images/jobnest-logo.png" alt="JobNest" />
      </Link>

      <div className="ind-auth-card" style={{ maxWidth: 540 }}>
        {loading ? (
          <div className="text-center py-5">
            <Spinner />
            <p className="text-muted mt-3 mb-0">Đang xác minh liên kết lời mời...</p>
          </div>
        ) : verifyError ? (
          <div className="text-center py-3">
            <div className="mb-3" style={{ color: '#dc2626' }}>
              <LuCircleX size={48} />
            </div>
            <h2 className="h5 fw-bold mb-2">Lời mời không hợp lệ</h2>
            <p className="text-muted mb-4">{verifyError}</p>
            <Link to="/" className="btn btn-brand">
              Về trang chủ JobNest
            </Link>
          </div>
        ) : doneState === 'DECLINED' ? (
          <div className="text-center py-3">
            <div className="mb-3" style={{ color: '#64748b' }}>
              <LuCircleCheck size={48} />
            </div>
            <h2 className="h5 fw-bold mb-2">Đã gửi phản hồi từ chối</h2>
            <p className="text-muted mb-4">
              Nhà tuyển dụng tại <strong>{inviteInfo?.companyName}</strong> đã được thông báo về phản hồi của bạn.
            </p>
            <Link to="/" className="btn btn-brand">
              Về trang chủ JobNest
            </Link>
          </div>
        ) : !inviteInfo?.valid ? (
          <div className="text-center py-3">
            <div className="mb-3" style={{ color: '#d97706' }}>
              <LuClock size={48} />
            </div>
            <h2 className="h5 fw-bold mb-2">
              {inviteInfo?.status === 'ACCEPTED'
                ? 'Lời mời này đã được sử dụng'
                : inviteInfo?.status === 'EXPIRED'
                ? 'Lời mời đã hết hạn'
                : inviteInfo?.status === 'REVOKED'
                ? 'Lời mời đã bị thu hồi'
                : 'Lời mời không còn hiệu lực'}
            </h2>
            <p className="text-muted mb-4">
              Vui lòng liên hệ Nhà tuyển dụng tại <strong>{inviteInfo?.companyName}</strong> để được gửi lại lời mời mới hoặc đăng nhập nếu bạn đã tham gia.
            </p>
            <div className="d-flex gap-2 justify-content-center">
              <Link to="/login" className="btn btn-brand">
                Đăng nhập JobNest
              </Link>
              <Link to="/" className="btn btn-outline-secondary">
                Trang chủ
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="d-flex align-items-center gap-2 mb-2">
              <span
                className="badge rounded-pill px-3 py-2"
                style={{ background: '#fff7ed', color: '#ea580c', border: '1px solid #fed7aa' }}
              >
                <LuShieldCheck size={14} className="me-1" />
                Lời mời Người phỏng vấn (INTERVIEWER)
              </span>
            </div>

            <h1 className="ind-auth-title text-start" style={{ fontSize: 22 }}>
              Tham gia đội ngũ tuyển dụng của {inviteInfo.companyName}
            </h1>
            <p className="ind-auth-desc text-start mb-3">
              <strong>{inviteInfo.invitedByName}</strong> đã mời email{' '}
              <strong>{inviteInfo.email}</strong> tham gia với vai trò{' '}
              <strong>Người phỏng vấn</strong>.
            </p>

            <div
              className="p-3 rounded-3 mb-3"
              style={{ background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 13.5 }}
            >
              <div className="d-flex align-items-center gap-2 mb-1">
                <LuBuilding2 size={15} className="text-muted" />
                <span>
                  Doanh nghiệp: <strong>{inviteInfo.companyName}</strong>
                </span>
              </div>
              <div className="d-flex align-items-center gap-2 text-muted">
                <LuClock size={15} />
                <span>Hết hạn vào: {formatDateTimeVN(inviteInfo.expiresAt)}</span>
              </div>
              {inviteInfo.message && (
                <div
                  className="mt-2 pt-2 border-top"
                  style={{ color: '#334155', fontStyle: 'italic' }}
                >
                  "{inviteInfo.message}"
                </div>
              )}
              {(inviteInfo.assignedInterviews || []).length > 0 && (
                <div className="mt-2 pt-2 border-top">
                  <div className="fw-semibold text-dark mb-1">
                    Cuộc phỏng vấn được phân công ({inviteInfo.assignedInterviews.length}):
                  </div>
                  {inviteInfo.assignedInterviews.map((iv) => (
                    <div key={iv.id} className="text-dark" style={{ fontSize: 12.5 }}>
                      • <strong>#{iv.id}</strong> {iv.candidateName} ({iv.jobTitle}) — {iv.interviewDate}{' '}
                      {String(iv.startTime || '').slice(0, 5)}–{String(iv.endTime || '').slice(0, 5)} ({iv.interviewType})
                    </div>
                  ))}
                </div>
              )}
            </div>

            {formError && (
              <div className="alert alert-danger py-2 px-3 small mb-3">{formError}</div>
            )}

            {inviteInfo.accountExists ? (
              <form onSubmit={handleExistingAccountLoginAndAccept}>
                <div
                  className="alert py-2 px-3 small mb-3"
                  style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e3a8a' }}
                >
                  Email <strong>{inviteInfo.email}</strong> đã có tài khoản JobNest (
                  <strong>{inviteInfo.existingAccountRole}</strong>). Quyền hiện tại của bạn vẫn được giữ nguyên và sẽ được bổ sung thêm vai trò <strong>Người phỏng vấn</strong>.
                </div>

                {!isMatchingLoggedInUser && (
                  <div className="mb-3">
                    <label className="form-label fw-semibold small">
                      Nhập mật khẩu tài khoản {inviteInfo.email} để xác minh *
                    </label>
                    <input
                      type="password"
                      className="form-control"
                      placeholder="Nhập mật khẩu hiện tại của bạn"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                    />
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-brand w-100 py-2 fw-bold d-flex align-items-center justify-content-center gap-2"
                  disabled={submitting}
                >
                  <LuLogIn size={16} />
                  {submitting
                    ? 'Đang xác nhận...'
                    : isMatchingLoggedInUser
                    ? 'Xác nhận tham gia doanh nghiệp'
                    : 'Đăng nhập & Chấp nhận lời mời'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleNewAccountAccept}>
                <div className="mb-3">
                  <label className="form-label fw-semibold small">Email đăng nhập</label>
                  <input type="email" className="form-control" value={inviteInfo.email} disabled />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold small">Họ và tên *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Nguyễn Văn A"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label fw-semibold small">
                    Số điện thoại (10 chữ số, bắt đầu bằng 0) *
                  </label>
                  <input
                    type="tel"
                    className="form-control"
                    placeholder="0978399177"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                    required
                  />
                </div>
                <div className="row g-2 mb-3">
                  <div className="col-sm-6">
                    <label className="form-label fw-semibold small">Thiết lập mật khẩu *</label>
                    <input
                      type="password"
                      className="form-control"
                      placeholder="Ít nhất 6 ký tự"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-sm-6">
                    <label className="form-label fw-semibold small">Nhập lại mật khẩu *</label>
                    <input
                      type="password"
                      className="form-control"
                      placeholder="Xác nhận mật khẩu"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn btn-brand w-100 py-2 fw-bold d-flex align-items-center justify-content-center gap-2"
                  disabled={submitting}
                >
                  <LuUserPlus size={16} />
                  {submitting ? 'Đang kích hoạt tài khoản...' : 'Tạo tài khoản & Tham gia phỏng vấn'}
                </button>
              </form>
            )}

            <div className="mt-3 pt-3 border-top">
              {!showDeclineBox ? (
                <button
                  type="button"
                  className="btn btn-link btn-sm text-muted p-0 text-decoration-none"
                  onClick={() => setShowDeclineBox(true)}
                >
                  Từ chối lời mời này
                </button>
              ) : (
                <div className="p-3 rounded-3" style={{ background: '#fef2f2', border: '1px solid #fecaca' }}>
                  <label className="form-label small fw-semibold text-danger mb-1">
                    Lý do từ chối (không bắt buộc)
                  </label>
                  <input
                    type="text"
                    className="form-control form-control-sm mb-2"
                    placeholder="VD: Không thuộc bộ phận tuyển dụng này..."
                    value={declineReason}
                    onChange={(e) => setDeclineReason(e.target.value)}
                  />
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={handleDecline}
                      disabled={declining}
                    >
                      {declining ? 'Đang gửi...' : 'Xác nhận từ chối'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => setShowDeclineBox(false)}
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
