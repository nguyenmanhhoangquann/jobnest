import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  LuUserPlus,
  LuSearch,
  LuMail,
  LuRefreshCw,
  LuHistory,
  LuCopy,
  LuCheck,
  LuTrash2,
  LuUsers,
  LuCalendarClock,
  LuX,
  LuKeyRound,
  LuEye,
  LuEyeOff,
} from 'react-icons/lu';
import employeeApi from '../../api/employeeApi.js';
import { showToast } from '../../components/common/ToastHost.jsx';
import { Spinner } from '../../components/common/Loading.jsx';
import { formatDateTimeVN } from '../../utils/textUtils.js';

const MEMBER_STATUS_META = {
  ACTIVE: { label: 'Đang hoạt động', dot: 'is-green' },
  DISABLED: { label: 'Tạm vô hiệu hóa', dot: 'is-amber' },
  REVOKED: { label: 'Đã thu hồi quyền', dot: 'is-red' },
};

const INVITE_STATUS_META = {
  PENDING: { label: 'Chờ xác nhận', dot: 'is-amber' },
  ACCEPTED: { label: 'Đã chấp nhận', dot: 'is-green' },
  DECLINED: { label: 'Đã từ chối', dot: 'is-red' },
  REVOKED: { label: 'Đã thu hồi', dot: 'is-gray' },
  EXPIRED: { label: 'Đã hết hạn', dot: 'is-gray' },
};

function StatusDotPill({ meta, fallback }) {
  const m = meta || { label: fallback, dot: 'is-gray' };
  return (
    <span className="ind-status-pill">
      <span className={`ind-dot ${m.dot}`} />
      <span>{m.label}</span>
    </span>
  );
}

function InterviewMiniTag({ iv }) {
  return (
    <div
      className="small text-muted"
      style={{ lineHeight: 1.4, fontSize: '12px' }}
    >
      <strong className="text-dark">#{iv.id}</strong> {iv.candidateName} ·{' '}
      {String(iv.startTime || '').slice(0, 5)} {iv.interviewDate}
    </div>
  );
}

export default function EmployeeManagement() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [activeTab, setActiveTab] = useState('ACTIVE'); // ACTIVE | DISABLED_REVOKED | ALL_MEMBERS | INVITATIONS

  // Modal tạo trực tiếp tài khoản Người phỏng vấn (đuôi email công ty)
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: '',
    emailPrefix: '',
    phone: '',
    password: '',
    confirmPassword: '',
    interviewIds: [],
  });
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [createdAccountBanner, setCreatedAccountBanner] = useState(null);

  // Modal mời nhân viên qua link
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    fullName: '',
    email: '',
    role: 'INTERVIEWER',
    message: '',
    interviewIds: [],
  });
  const [inviting, setInviting] = useState(false);

  // Modal điều phối nhân viên đang hoạt động vào cuộc phỏng vấn hiện có
  const [assignMember, setAssignMember] = useState(null);
  const [assignSelectedIds, setAssignSelectedIds] = useState([]);
  const [assigning, setAssigning] = useState(false);

  // Banner link lời mời vừa tạo / gửi lại
  const [recentInviteLink, setRecentInviteLink] = useState(null);
  const [copied, setCopied] = useState(false);

  // Modal lịch sử phân công
  const [historyMember, setHistoryMember] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyItems, setHistoryItems] = useState([]);

  const fetchEmployees = useCallback(async (search = '') => {
    setLoading(true);
    try {
      const res = await employeeApi.getCompanyEmployees(search);
      setData(res);
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể tải danh sách nhân viên.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEmployees('');
  }, [fetchEmployees]);

  const members = data?.members || [];
  const invitations = data?.invitations || [];
  const currentInterviews = data?.currentInterviews || [];
  const companyEmailDomain = data?.companyEmailDomain || 'company.vn';

  const counts = useMemo(() => ({
    allMembers: members.length,
    active: members.filter((m) => m.status === 'ACTIVE').length,
    inactive: members.filter((m) => m.status !== 'ACTIVE').length,
    invitations: invitations.length,
    pendingInvites: invitations.filter((i) => i.status === 'PENDING').length,
  }), [members, invitations]);

  const displayedMembers = useMemo(() => {
    if (activeTab === 'ACTIVE') return members.filter((m) => m.status === 'ACTIVE');
    if (activeTab === 'DISABLED_REVOKED') return members.filter((m) => m.status !== 'ACTIVE');
    return members;
  }, [members, activeTab]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchEmployees(keyword.trim());
  };

  const toggleInviteInterview = (ivId) => {
    const numId = Number(ivId);
    setInviteForm((prev) => ({
      ...prev,
      interviewIds: prev.interviewIds.includes(numId)
        ? prev.interviewIds.filter((x) => x !== numId)
        : [...prev.interviewIds, numId],
    }));
  };

  const openCreateAccountModal = () => {
    setCreateForm({
      fullName: '',
      emailPrefix: '',
      phone: '',
      password: '',
      confirmPassword: '',
      interviewIds: [],
    });
    setShowCreatePassword(false);
    setShowCreateModal(true);
  };

  const toggleCreateInterview = (ivId) => {
    const numId = Number(ivId);
    setCreateForm((prev) => ({
      ...prev,
      interviewIds: prev.interviewIds.includes(numId)
        ? prev.interviewIds.filter((x) => x !== numId)
        : [...prev.interviewIds, numId],
    }));
  };

  const generateRandomPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#';
    let pwd = '';
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCreateForm((prev) => ({ ...prev, password: pwd, confirmPassword: pwd }));
    setShowCreatePassword(true);
  };

  const handleCreateAccountSubmit = async (e) => {
    e.preventDefault();
    if (!createForm.fullName.trim()) {
      showToast('error', 'Vui lòng nhập họ và tên nhân viên.');
      return;
    }
    const cleanPrefix = createForm.emailPrefix
      .trim()
      .toLowerCase()
      .replace(/@.*$/, '')
      .replace(/[^a-z0-9._-]/g, '');
    if (!cleanPrefix) {
      showToast('error', 'Vui lòng nhập tiền tố email công ty hợp lệ (chỉ chữ cái không dấu, số, dấu chấm).');
      return;
    }
    const cleanPhone = createForm.phone.replace(/[\s.-]+/g, '').trim();
    if (!/^0[0-9]{9}$/.test(cleanPhone)) {
      showToast('error', 'Số điện thoại phải gồm đúng 10 chữ số bắt đầu bằng số 0 (VD: 0978399177).');
      return;
    }
    if (createForm.password.length < 6) {
      showToast('error', 'Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (createForm.password !== createForm.confirmPassword) {
      showToast('error', 'Xác nhận mật khẩu chưa khớp.');
      return;
    }

    setCreatingAccount(true);
    try {
      const res = await employeeApi.createInterviewerAccount({
        fullName: createForm.fullName.trim(),
        emailPrefix: cleanPrefix,
        phone: cleanPhone,
        password: createForm.password,
        interviewIds: createForm.interviewIds,
      });
      showToast('success', res?.message || 'Đã tạo tài khoản Người phỏng vấn!');
      setCreatedAccountBanner({
        fullName: res?.fullName || createForm.fullName.trim(),
        email: res?.email || `${cleanPrefix}@${companyEmailDomain}`,
        username: res?.username || cleanPrefix,
        password: createForm.password,
        assignedCount: res?.assignedCount || 0,
      });
      setShowCreateModal(false);
      setActiveTab('ACTIVE');
      fetchEmployees(keyword.trim());
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Tạo tài khoản thất bại.');
    } finally {
      setCreatingAccount(false);
    }
  };

  const openInviteModal = () => {
    setInviteForm({
      fullName: '',
      email: '',
      role: 'INTERVIEWER',
      message: '',
      interviewIds: [],
    });
    setShowInviteModal(true);
  };

  const handleInviteSubmit = async (e) => {
    e.preventDefault();
    if (!inviteForm.email.trim()) {
      showToast('error', 'Vui lòng nhập email nhân viên.');
      return;
    }
    setInviting(true);
    try {
      const res = await employeeApi.inviteEmployee(inviteForm);
      showToast('success', res?.message || 'Đã gửi lời mời nhân viên!');
      setRecentInviteLink({
        email: inviteForm.email.trim(),
        link: res?.inviteLink,
        emailSent: res?.emailSent,
      });
      setShowInviteModal(false);
      setActiveTab('INVITATIONS');
      fetchEmployees(keyword.trim());
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Gửi lời mời thất bại.');
    } finally {
      setInviting(false);
    }
  };

  const openAssignModal = (member) => {
    const alreadyIds = new Set((member.assignedInterviews || []).map((iv) => Number(iv.id)));
    setAssignMember(member);
    setAssignSelectedIds(
      currentInterviews
        .filter((iv) => !alreadyIds.has(Number(iv.id)))
        .slice(0, 0)
        .map((iv) => Number(iv.id))
    );
  };

  const toggleAssignInterview = (ivId) => {
    const numId = Number(ivId);
    setAssignSelectedIds((prev) =>
      prev.includes(numId) ? prev.filter((x) => x !== numId) : [...prev, numId]
    );
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignMember) return;
    if (assignSelectedIds.length === 0) {
      showToast('error', 'Vui lòng chọn ít nhất 1 cuộc phỏng vấn hiện có.');
      return;
    }
    setAssigning(true);
    try {
      const res = await employeeApi.assignMemberToInterviews(assignMember.id, assignSelectedIds);
      showToast('success', res?.message || 'Đã phân công lịch phỏng vấn!');
      setAssignMember(null);
      fetchEmployees(keyword.trim());
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể phân công lịch phỏng vấn.');
    } finally {
      setAssigning(false);
    }
  };

  const handleResend = async (inv) => {
    try {
      const res = await employeeApi.resendInvitation(inv.id);
      showToast('success', res?.message || 'Đã gửi lại lời mời.');
      setRecentInviteLink({
        email: inv.email,
        link: res?.inviteLink,
        emailSent: res?.emailSent,
      });
      fetchEmployees(keyword.trim());
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể gửi lại lời mời.');
    }
  };

  const handleRevokeInvite = async (inv) => {
    if (!window.confirm(`Bạn chắc chắn muốn thu hồi lời mời gửi tới ${inv.email}?`)) return;
    try {
      const res = await employeeApi.revokeInvitation(inv.id);
      showToast('success', res?.message || 'Đã thu hồi lời mời.');
      fetchEmployees(keyword.trim());
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể thu hồi lời mời.');
    }
  };

  const handleToggleMemberStatus = async (member, nextStatus) => {
    const label =
      nextStatus === 'ACTIVE'
        ? 'kích hoạt lại'
        : nextStatus === 'DISABLED'
        ? 'tạm vô hiệu hóa'
        : 'thu hồi vĩnh viễn quyền Người phỏng vấn của';
    if (!window.confirm(`Xác nhận ${label} nhân viên ${member.fullName || member.email}?`)) return;
    try {
      const res = await employeeApi.updateMemberStatus(member.id, nextStatus);
      showToast('success', res?.message || 'Đã cập nhật trạng thái nhân viên.');
      fetchEmployees(keyword.trim());
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể cập nhật trạng thái.');
    }
  };

  const openAssignmentHistory = async (member) => {
    setHistoryMember(member);
    setHistoryLoading(true);
    setHistoryItems([]);
    try {
      const list = await employeeApi.getMemberAssignments(member.id);
      setHistoryItems(Array.isArray(list) ? list : []);
    } catch (err) {
      showToast('error', err?.response?.data?.message || 'Không thể tải lịch sử phân công.');
    } finally {
      setHistoryLoading(false);
    }
  };

  const copyInviteLink = async (link) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      showToast('success', 'Đã sao chép liên kết lời mời!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('info', 'Hãy bôi đen và sao chép đường dẫn trong ô.');
    }
  };

  return (
    <div className="employer-employees-page">
      {/* 1. Indeed-style Clean Page Head (Matching EmployerJobs.jsx — No bulky KPI squares) */}
      <div className="ind-page-head">
        <div>
          <h1 className="ind-page-title">Quản lý nhân viên &amp; điều phối phỏng vấn</h1>
          <div className="small text-muted mt-1">
            {data?.companyName ? `${data.companyName} · ` : ''}
            Đang có <strong className="text-dark">{currentInterviews.length}</strong> cuộc phỏng vấn hiện tại có thể phân công.
          </div>
        </div>
        <div className="d-flex align-items-center gap-2 flex-wrap">
          <Link to="/employer/interviews" className="ind-btn ind-btn-outline">
            <LuCalendarClock size={14} />
            <span>Quản lý phỏng vấn</span>
          </Link>
          <button
            type="button"
            className="ind-btn ind-btn-outline"
            onClick={openInviteModal}
          >
            <LuUserPlus size={14} />
            <span>Mời qua link</span>
          </button>
          <button
            type="button"
            className="ind-btn ind-btn-primary"
            onClick={openCreateAccountModal}
          >
            <LuKeyRound size={14} />
            <span>Tạo tài khoản nhân viên</span>
          </button>
        </div>
      </div>

      {/* 2. Underline Status Tabs with Inline Counts */}
      <div className="ind-status-tabs">
        {[
          { key: 'ALL_MEMBERS', label: 'Tất cả nhân viên', count: counts.allMembers },
          { key: 'ACTIVE', label: 'Đang hoạt động', count: counts.active },
          { key: 'DISABLED_REVOKED', label: 'Tạm khóa / Thu hồi', count: counts.inactive },
          { key: 'INVITATIONS', label: 'Lời mời đã gửi', count: counts.invitations },
        ].map((tab, idx) => (
          <React.Fragment key={tab.key}>
            {idx === 3 && <span className="ind-status-sep" aria-hidden="true" />}
            <button
              type="button"
              className={`ind-status-tab ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <span>{tab.label}</span>
              <span>· {tab.count}</span>
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Banner thông tin tài khoản vừa tạo trực tiếp */}
      {createdAccountBanner && (
        <div
          className="mb-3 p-3 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2"
          style={{
            background: '#ecfdf5',
            border: '1px solid #6ee7b7',
            borderRadius: 8,
            color: '#065f46',
          }}
        >
          <div className="small flex-grow-1">
            <div className="fw-bold mb-1">
              Đã tạo tài khoản Người phỏng vấn cho {createdAccountBanner.fullName}
              {createdAccountBanner.assignedCount > 0
                ? ` · Đã phân công ${createdAccountBanner.assignedCount} cuộc phỏng vấn`
                : ''}
            </div>
            <div className="d-flex flex-wrap gap-3 align-items-center">
              <span>
                Email đăng nhập: <strong className="font-monospace">{createdAccountBanner.email}</strong>
              </span>
              <span>
                Mật khẩu khởi tạo: <strong className="font-monospace">{createdAccountBanner.password}</strong>
              </span>
              <button
                type="button"
                className="ind-btn ind-btn-outline"
                style={{ height: 28, padding: '0 10px', fontSize: 12 }}
                onClick={() =>
                  copyInviteLink(
                    `Email: ${createdAccountBanner.email}\nMật khẩu: ${createdAccountBanner.password}`
                  )
                }
              >
                <LuCopy size={12} /> Sao chép thông tin
              </button>
            </div>
          </div>
          <button
            type="button"
            className="btn-close align-self-start"
            aria-label="Đóng"
            onClick={() => setCreatedAccountBanner(null)}
          />
        </div>
      )}

      {/* Banner hiển thị liên kết lời mời vừa tạo */}
      {recentInviteLink?.link && (
        <div
          className="mb-3 p-3 d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2"
          style={{
            background: '#fff7ed',
            border: '1px solid #fdba74',
            borderRadius: 8,
            color: '#9a3412',
          }}
        >
          <div className="small flex-grow-1">
            <div className="fw-semibold mb-1">
              Liên kết xác nhận cho {recentInviteLink.email}{' '}
              {recentInviteLink.emailSent ? '(Đã gửi qua Email)' : '(Chưa bật kênh mail — sao chép link gửi trực tiếp)'}
            </div>
            <div className="input-group input-group-sm">
              <input
                type="text"
                className="form-control bg-white font-monospace"
                value={recentInviteLink.link}
                readOnly
              />
              <button
                type="button"
                className="ind-btn ind-btn-primary"
                style={{ height: 31, borderRadius: '0 6px 6px 0' }}
                onClick={() => copyInviteLink(recentInviteLink.link)}
              >
                {copied ? <LuCheck size={13} /> : <LuCopy size={13} />}
                <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
              </button>
            </div>
          </div>
          <button
            type="button"
            className="btn-close align-self-start"
            aria-label="Đóng"
            onClick={() => setRecentInviteLink(null)}
          />
        </div>
      )}

      {/* 3. Borderless Pill Filter Bar */}
      <div className="ind-filter-bar">
        <form onSubmit={handleSearchSubmit} className="ind-filter-group">
          <div className="ind-search-pill" style={{ minWidth: 280 }}>
            <LuSearch size={14} className="text-muted flex-shrink-0" />
            <input
              type="text"
              placeholder="Tìm theo tên hoặc email..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
          <button type="submit" className="ind-btn ind-btn-outline" style={{ height: 38 }}>
            Tìm kiếm
          </button>
        </form>
        <span className="small text-muted">
          {activeTab === 'INVITATIONS' ? (
            <>
              <strong className="text-dark">{counts.pendingInvites}</strong> lời mời đang chờ xác nhận
            </>
          ) : (
            <>
              Hiển thị <strong className="text-dark">{displayedMembers.length}</strong> / {members.length} thành viên
            </>
          )}
        </span>
      </div>

      {/* 4. Clean Hairline Table (Exact JobNest Workspace Pattern) */}
      {loading ? (
        <div className="ind-empty-state">
          <Spinner size="lg" className="mb-3" />
          <p className="ind-empty-desc mb-0">Đang tải danh sách nhân viên...</p>
        </div>
      ) : activeTab === 'INVITATIONS' ? (
        invitations.length === 0 ? (
          <div className="ind-empty-state">
            <LuMail size={36} className="text-muted opacity-50 mb-2" />
            <div className="ind-empty-title">Chưa có lời mời nào được gửi</div>
            <p className="ind-empty-desc">
              Hãy mời nhân viên và chọn cuộc phỏng vấn hiện tại cần điều phối.
            </p>
            <button type="button" className="ind-btn ind-btn-primary" onClick={openInviteModal}>
              <LuUserPlus size={14} /> Mời nhân viên
            </button>
          </div>
        ) : (
          <div className="ind-fullbleed-table-wrap">
            <table className="ind-table">
              <thead>
                <tr>
                  <th>Người được mời</th>
                  <th>Cuộc phỏng vấn phân công</th>
                  <th>Ngày gửi / Hết hạn</th>
                  <th>Trạng thái</th>
                  <th className="text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {invitations.map((inv) => (
                  <tr key={inv.id}>
                    <td>
                      <div className="fw-semibold text-dark">{inv.fullName || inv.email}</div>
                      <div className="small text-muted">{inv.email} · {inv.role}</div>
                    </td>
                    <td>
                      {(inv.assignedInterviews || []).length > 0 ? (
                        <div className="d-flex flex-column gap-1">
                          {inv.assignedInterviews.map((iv) => (
                            <InterviewMiniTag key={iv.id} iv={iv} />
                          ))}
                        </div>
                      ) : (
                        <span className="small text-muted">Chưa gán lịch</span>
                      )}
                    </td>
                    <td className="small text-muted text-nowrap">
                      <div>Gửi: {formatDateTimeVN(inv.createdAt)}</div>
                      <div>Hạn: {formatDateTimeVN(inv.expiresAt)}</div>
                    </td>
                    <td className="text-nowrap">
                      <StatusDotPill meta={INVITE_STATUS_META[inv.status]} fallback={inv.status} />
                    </td>
                    <td className="text-end text-nowrap">
                      <div className="d-inline-flex gap-1">
                        {(inv.status === 'PENDING' || inv.status === 'EXPIRED' || inv.status === 'DECLINED') && (
                          <button
                            type="button"
                            className="ind-btn ind-btn-outline"
                            style={{ height: 32, padding: '0 10px', fontSize: 12.5 }}
                            onClick={() => handleResend(inv)}
                          >
                            <LuRefreshCw size={12} /> Gửi lại
                          </button>
                        )}
                        {(inv.status === 'PENDING' || inv.status === 'EXPIRED') && (
                          <button
                            type="button"
                            className="ind-btn ind-btn-outline text-danger"
                            style={{ height: 32, padding: '0 10px', fontSize: 12.5 }}
                            onClick={() => handleRevokeInvite(inv)}
                          >
                            <LuTrash2 size={12} /> Thu hồi
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : displayedMembers.length === 0 ? (
        <div className="ind-empty-state">
          <LuUsers size={38} className="text-muted opacity-50 mb-2" />
          <div className="ind-empty-title">Chưa có nhân viên nào ở mục này</div>
          <p className="ind-empty-desc">
            Mời nhân sự mới và chỉ định đúng cuộc phỏng vấn hiện có để phối hợp đánh giá ứng viên.
          </p>
          <button type="button" className="ind-btn ind-btn-primary" onClick={openInviteModal}>
            <LuUserPlus size={14} /> Mời nhân viên
          </button>
        </div>
      ) : (
        <div className="ind-fullbleed-table-wrap">
          <table className="ind-table">
            <thead>
              <tr>
                <th>Nhân viên</th>
                <th>Cuộc phỏng vấn đang phụ trách</th>
                <th>Trạng thái</th>
                <th>Ngày tham gia</th>
                <th className="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {displayedMembers.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div className="fw-semibold text-dark">{m.fullName || m.username}</div>
                    <div className="small text-muted">
                      {m.email}
                      {m.phone ? ` · ${m.phone}` : ''}
                    </div>
                    {m.accountRole === 'CANDIDATE' && (
                      <div className="small text-muted" style={{ fontSize: 11.5 }}>
                        Kiêm tài khoản Ứng viên
                      </div>
                    )}
                  </td>
                  <td>
                    {(m.assignedInterviews || []).length > 0 ? (
                      <div className="d-flex flex-column gap-1">
                        {m.assignedInterviews.map((iv) => (
                          <InterviewMiniTag key={iv.id} iv={iv} />
                        ))}
                      </div>
                    ) : (
                      <span className="small text-muted">
                        Chưa có lịch mở ({m.assignmentCount ?? 0} tổng lịch)
                      </span>
                    )}
                  </td>
                  <td className="text-nowrap">
                    <StatusDotPill meta={MEMBER_STATUS_META[m.status]} fallback={m.status} />
                  </td>
                  <td className="small text-muted text-nowrap">{formatDateTimeVN(m.joinedAt)}</td>
                  <td className="text-end text-nowrap">
                    <div className="d-inline-flex gap-1">
                      {m.status === 'ACTIVE' && (
                        <button
                          type="button"
                          className="ind-btn ind-btn-outline"
                          style={{ height: 32, padding: '0 10px', fontSize: 12.5, color: '#ea580c', borderColor: '#fdba74' }}
                          onClick={() => openAssignModal(m)}
                        >
                          <LuCalendarClock size={13} /> Điều phối lịch
                        </button>
                      )}
                      <button
                        type="button"
                        className="ind-btn ind-btn-outline"
                        style={{ height: 32, padding: '0 10px', fontSize: 12.5 }}
                        onClick={() => openAssignmentHistory(m)}
                        title="Lịch sử phân công"
                      >
                        <LuHistory size={13} />
                      </button>
                      {m.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          className="ind-btn ind-btn-outline"
                          style={{ height: 32, padding: '0 10px', fontSize: 12.5 }}
                          onClick={() => handleToggleMemberStatus(m, 'DISABLED')}
                        >
                          Tạm khóa
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="ind-btn ind-btn-outline"
                          style={{ height: 32, padding: '0 10px', fontSize: 12.5 }}
                          onClick={() => handleToggleMemberStatus(m, 'ACTIVE')}
                        >
                          Kích hoạt
                        </button>
                      )}
                      {m.status !== 'REVOKED' && (
                        <button
                          type="button"
                          className="ind-btn ind-btn-outline text-danger"
                          style={{ height: 32, padding: '0 10px', fontSize: 12.5 }}
                          onClick={() => handleToggleMemberStatus(m, 'REVOKED')}
                        >
                          Thu hồi
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL TẠO TRỰC TIẾP TÀI KHOẢN NGƯỜI PHỎNG VẤN (ĐUÔI EMAIL CÔNG TY) */}
      {showCreateModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: 'rgba(15, 23, 42, 0.5)' }}
          onClick={() => !creatingAccount && setShowCreateModal(false)}
        >
          <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow" style={{ borderRadius: 10 }}>
              <div className="modal-header border-bottom py-3">
                <h5 className="modal-title fw-bold mb-0" style={{ fontSize: 17 }}>
                  Tạo tài khoản nhân viên phỏng vấn (@{companyEmailDomain})
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => !creatingAccount && setShowCreateModal(false)}
                />
              </div>
              <form onSubmit={handleCreateAccountSubmit}>
                <div className="modal-body">
                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <label className="form-label fw-semibold small mb-1">Họ và tên nhân viên *</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="VD: Trần Minh Đức"
                        value={createForm.fullName}
                        onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold small mb-1">
                        Số điện thoại (10 số, bắt đầu 0) *
                      </label>
                      <input
                        type="tel"
                        className="form-control form-control-sm"
                        placeholder="0978399177"
                        maxLength={10}
                        value={createForm.phone}
                        onChange={(e) =>
                          setCreateForm({
                            ...createForm,
                            phone: e.target.value.replace(/[^0-9]/g, '').slice(0, 10),
                          })
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold small mb-1">
                      Email đăng nhập nội bộ (đuôi công ty cố định) *
                    </label>
                    <div className="input-group input-group-sm">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="vd: duc.tm"
                        value={createForm.emailPrefix}
                        onChange={(e) =>
                          setCreateForm({
                            ...createForm,
                            emailPrefix: e.target.value.replace(/@.*$/, '').replace(/\s+/g, '').toLowerCase(),
                          })
                        }
                        required
                      />
                      <span className="input-group-text bg-light fw-semibold text-dark">
                        @{companyEmailDomain}
                      </span>
                    </div>
                    <div className="form-text">
                      Tài khoản đăng nhập sẽ là:{' '}
                      <strong className="font-monospace text-dark">
                        {(createForm.emailPrefix || 'tennhanvien')}@{companyEmailDomain}
                      </strong>
                    </div>
                  </div>

                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <label className="form-label fw-semibold small mb-0">Mật khẩu *</label>
                        <button
                          type="button"
                          className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold"
                          style={{ color: '#ea580c', fontSize: 12 }}
                          onClick={generateRandomPassword}
                        >
                          Tạo ngẫu nhiên
                        </button>
                      </div>
                      <div className="input-group input-group-sm">
                        <input
                          type={showCreatePassword ? 'text' : 'password'}
                          className="form-control"
                          placeholder="Ít nhất 6 ký tự"
                          value={createForm.password}
                          onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                          required
                        />
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() => setShowCreatePassword((v) => !v)}
                        >
                          {showCreatePassword ? <LuEyeOff size={14} /> : <LuEye size={14} />}
                        </button>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold small mb-1">Nhập lại mật khẩu *</label>
                      <input
                        type={showCreatePassword ? 'text' : 'password'}
                        className="form-control form-control-sm"
                        placeholder="Xác nhận mật khẩu"
                        value={createForm.confirmPassword}
                        onChange={(e) => setCreateForm({ ...createForm, confirmPassword: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  {/* Chọn cuộc phỏng vấn đang có hiện tại (tùy chọn) */}
                  <div className="mb-1">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label className="form-label fw-semibold small mb-0">
                        Phân công vào cuộc phỏng vấn hiện có{' '}
                        <span className="text-muted fw-normal">(tùy chọn — có thể phân công sau)</span>
                      </label>
                      <Link
                        to="/employer/interviews"
                        className="small text-decoration-none fw-semibold"
                        style={{ color: '#ea580c' }}
                      >
                        + Tạo cuộc phỏng vấn mới
                      </Link>
                    </div>
                    {currentInterviews.length === 0 ? (
                      <div
                        className="p-3 small"
                        style={{
                          background: '#fffbeb',
                          border: '1px solid #fde68a',
                          borderRadius: 8,
                          color: '#92400e',
                        }}
                      >
                        Hiện chưa có cuộc phỏng vấn đang mở. Bạn có thể tạo tài khoản trước rồi vào{' '}
                        <Link to="/employer/interviews" className="fw-bold text-dark">
                          Quản lý phỏng vấn
                        </Link>{' '}
                        để phân công sau.
                      </div>
                    ) : (
                      <div
                        className="d-flex flex-column gap-2 p-2"
                        style={{
                          maxHeight: 190,
                          overflowY: 'auto',
                          border: '1px solid #d4d2d0',
                          borderRadius: 8,
                          background: '#faf9f8',
                        }}
                      >
                        {currentInterviews.map((iv) => {
                          const checked = createForm.interviewIds.includes(Number(iv.id));
                          return (
                            <label
                              key={iv.id}
                              className="d-flex align-items-start gap-2 p-2 bg-white"
                              style={{
                                border: checked ? '1px solid #ea580c' : '1px solid #e4e2e0',
                                borderRadius: 6,
                                cursor: 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                className="form-check-input mt-1"
                                checked={checked}
                                onChange={() => toggleCreateInterview(iv.id)}
                              />
                              <div className="small flex-grow-1">
                                <div className="fw-semibold text-dark">
                                  #{iv.id} · {iv.candidateName} — {iv.jobTitle}
                                </div>
                                <div className="text-muted">
                                  Vòng {iv.roundNumber || 1} · {iv.interviewDate} (
                                  {String(iv.startTime || '').slice(0, 5)}–{String(iv.endTime || '').slice(0, 5)}) ·{' '}
                                  {iv.interviewType} · {iv.status}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                    <div className="form-text">
                      Tài khoản được kích hoạt <strong>ACTIVE</strong> ngay lập tức và mã hóa mật khẩu bằng BCrypt.
                    </div>
                  </div>
                </div>
                <div className="modal-footer border-top py-2">
                  <button
                    type="button"
                    className="ind-btn ind-btn-outline"
                    onClick={() => setShowCreateModal(false)}
                    disabled={creatingAccount}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="ind-btn ind-btn-primary" disabled={creatingAccount}>
                    {creatingAccount
                      ? 'Đang tạo tài khoản...'
                      : createForm.interviewIds.length > 0
                      ? 'Tạo tài khoản & phân công'
                      : 'Tạo tài khoản'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL MỜI NHÂN VIÊN — BẮT BUỘC CHỌN TỪ CUỘC PHỎNG VẤN ĐANG CÓ HIỆN TẠI */}
      {showInviteModal && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: 'rgba(15, 23, 42, 0.5)' }}
          onClick={() => !inviting && setShowInviteModal(false)}
        >
          <div className="modal-dialog modal-dialog-centered modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow" style={{ borderRadius: 10 }}>
              <div className="modal-header border-bottom py-3">
                <h5 className="modal-title fw-bold mb-0" style={{ fontSize: 17 }}>
                  Mời nhân viên &amp; phân công cuộc phỏng vấn hiện tại
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => !inviting && setShowInviteModal(false)}
                />
              </div>
              <form onSubmit={handleInviteSubmit}>
                <div className="modal-body">
                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <label className="form-label fw-semibold small mb-1">Họ và tên nhân viên</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="VD: Trần Minh Đức"
                        value={inviteForm.fullName}
                        onChange={(e) => setInviteForm({ ...inviteForm, fullName: e.target.value })}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold small mb-1">Email nhân viên *</label>
                      <input
                        type="email"
                        className="form-control form-control-sm"
                        placeholder="nhanvien@congty.vn"
                        value={inviteForm.email}
                        onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  {/* Chọn cuộc phỏng vấn đang có hiện tại (tùy chọn) */}
                  <div className="mb-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <label className="form-label fw-semibold small mb-0">
                        Chọn cuộc phỏng vấn đang có hiện tại{' '}
                        <span className="text-muted fw-normal">(tùy chọn — có thể phân công sau)</span>
                      </label>
                      <Link
                        to="/employer/interviews"
                        className="small text-decoration-none fw-semibold"
                        style={{ color: '#ea580c' }}
                      >
                        + Tạo cuộc phỏng vấn mới
                      </Link>
                    </div>

                    {currentInterviews.length === 0 ? (
                      <div
                        className="p-3 small"
                        style={{
                          background: '#fffbeb',
                          border: '1px solid #fde68a',
                          borderRadius: 8,
                          color: '#92400e',
                        }}
                      >
                        Hiện doanh nghiệp chưa có cuộc phỏng vấn nào đang mở. Bạn nên tạo lịch phỏng vấn tại mục{' '}
                        <Link to="/employer/interviews" className="fw-bold text-dark">
                          Quản lý phỏng vấn
                        </Link>{' '}
                        trước, hoặc vẫn gửi lời mời rồi điều phối lịch sau.
                      </div>
                    ) : (
                      <div
                        className="d-flex flex-column gap-2 p-2"
                        style={{
                          maxHeight: 210,
                          overflowY: 'auto',
                          border: '1px solid #d4d2d0',
                          borderRadius: 8,
                          background: '#faf9f8',
                        }}
                      >
                        {currentInterviews.map((iv) => {
                          const checked = inviteForm.interviewIds.includes(Number(iv.id));
                          return (
                            <label
                              key={iv.id}
                              className="d-flex align-items-start gap-2 p-2 bg-white"
                              style={{
                                border: checked ? '1px solid #ea580c' : '1px solid #e4e2e0',
                                borderRadius: 6,
                                cursor: 'pointer',
                              }}
                            >
                              <input
                                type="checkbox"
                                className="form-check-input mt-1"
                                checked={checked}
                                onChange={() => toggleInviteInterview(iv.id)}
                              />
                              <div className="small flex-grow-1">
                                <div className="fw-semibold text-dark">
                                  #{iv.id} · {iv.candidateName} — {iv.jobTitle}
                                </div>
                                <div className="text-muted">
                                  Vòng {iv.roundNumber || 1} · {iv.interviewDate} ({String(iv.startTime || '').slice(0, 5)}–{String(iv.endTime || '').slice(0, 5)}) · {iv.interviewType} · Trạng thái: {iv.status}
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                    <div className="form-text">
                      Khi nhân viên chấp nhận lời mời và tạo/xác minh tài khoản, hệ thống tự động phân công đúng vào các cuộc phỏng vấn đã chọn ở trên.
                    </div>
                  </div>

                  <div className="mb-1">
                    <label className="form-label fw-semibold small mb-1">Lời nhắn (không bắt buộc)</label>
                    <textarea
                      className="form-control form-control-sm"
                      rows={2}
                      placeholder="Mời bạn tham gia phỏng vấn ứng viên theo lịch đã chọn..."
                      value={inviteForm.message}
                      onChange={(e) => setInviteForm({ ...inviteForm, message: e.target.value })}
                    />
                  </div>
                </div>
                <div className="modal-footer border-top py-2">
                  <button
                    type="button"
                    className="ind-btn ind-btn-outline"
                    onClick={() => setShowInviteModal(false)}
                    disabled={inviting}
                  >
                    Hủy
                  </button>
                  <button type="submit" className="ind-btn ind-btn-primary" disabled={inviting}>
                    {inviting
                      ? 'Đang gửi...'
                      : inviteForm.interviewIds.length > 0
                      ? 'Gửi lời mời & phân công'
                      : 'Gửi lời mời'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ĐIỀU PHỐI LỊCH PHỎNG VẤN HIỆN CÓ CHO NHÂN VIÊN ĐANG HOẠT ĐỘNG */}
      {assignMember && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: 'rgba(15, 23, 42, 0.5)' }}
          onClick={() => !assigning && setAssignMember(null)}
        >
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow" style={{ borderRadius: 10 }}>
              <div className="modal-header border-bottom py-3">
                <h5 className="modal-title fw-bold mb-0" style={{ fontSize: 16 }}>
                  Điều phối lịch hiện có — {assignMember.fullName || assignMember.email}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => !assigning && setAssignMember(null)}
                />
              </div>
              <form onSubmit={handleAssignSubmit}>
                <div className="modal-body">
                  {currentInterviews.length === 0 ? (
                    <div className="small text-muted py-3 text-center">
                      Hiện chưa có cuộc phỏng vấn nào đang mở. Hãy tạo tại mục{' '}
                      <Link to="/employer/interviews" className="fw-semibold" style={{ color: '#ea580c' }}>
                        Quản lý phỏng vấn
                      </Link>
                      .
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-2" style={{ maxHeight: 280, overflowY: 'auto' }}>
                      {currentInterviews.map((iv) => {
                        const already = (assignMember.assignedInterviews || []).some(
                          (x) => Number(x.id) === Number(iv.id)
                        );
                        const checked = assignSelectedIds.includes(Number(iv.id));
                        return (
                          <label
                            key={iv.id}
                            className="d-flex align-items-start gap-2 p-2"
                            style={{
                              border: checked ? '1px solid #ea580c' : '1px solid #e4e2e0',
                              borderRadius: 6,
                              background: already ? '#f8f7f6' : '#ffffff',
                              cursor: already ? 'not-allowed' : 'pointer',
                              opacity: already ? 0.7 : 1,
                            }}
                          >
                            <input
                              type="checkbox"
                              className="form-check-input mt-1"
                              disabled={already}
                              checked={already || checked}
                              onChange={() => !already && toggleAssignInterview(iv.id)}
                            />
                            <div className="small">
                              <div className="fw-semibold text-dark">
                                #{iv.id} · {iv.candidateName} — {iv.jobTitle}
                              </div>
                              <div className="text-muted">
                                {iv.interviewDate} ({String(iv.startTime || '').slice(0, 5)}–{String(iv.endTime || '').slice(0, 5)}) · {iv.interviewType}
                                {already && ' · (Đã phân công)'}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="modal-footer border-top py-2">
                  <button
                    type="button"
                    className="ind-btn ind-btn-outline"
                    onClick={() => setAssignMember(null)}
                    disabled={assigning}
                  >
                    Đóng
                  </button>
                  <button
                    type="submit"
                    className="ind-btn ind-btn-primary"
                    disabled={assigning || currentInterviews.length === 0}
                  >
                    {assigning ? 'Đang điều phối...' : 'Xác nhận phân công'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MODAL LỊCH SỬ PHÂN CÔNG */}
      {historyMember && (
        <div
          className="modal d-block"
          tabIndex="-1"
          style={{ background: 'rgba(15, 23, 42, 0.5)' }}
          onClick={() => setHistoryMember(null)}
        >
          <div className="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow" style={{ borderRadius: 10 }}>
              <div className="modal-header border-bottom py-3">
                <h5 className="modal-title fw-bold mb-0" style={{ fontSize: 16 }}>
                  Lịch sử phân công — {historyMember.fullName || historyMember.email}
                </h5>
                <button type="button" className="btn-close" onClick={() => setHistoryMember(null)} />
              </div>
              <div className="modal-body p-0">
                {historyLoading ? (
                  <div className="text-center py-4">
                    <Spinner />
                  </div>
                ) : historyItems.length === 0 ? (
                  <div className="text-center py-4 text-muted small">
                    Nhân viên này chưa được phân công buổi phỏng vấn nào.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="ind-table">
                      <thead>
                        <tr>
                          <th>Ứng viên / Vị trí</th>
                          <th>Ngày giờ</th>
                          <th>Hình thức</th>
                          <th>Phản hồi</th>
                          <th>Trạng thái lịch</th>
                        </tr>
                      </thead>
                      <tbody>
                        {historyItems.map((h) => (
                          <tr key={h.assignmentId}>
                            <td>
                              <div className="fw-semibold">{h.candidateName}</div>
                              <div className="small text-muted">{h.jobTitle}</div>
                            </td>
                            <td className="small">
                              <div>{h.interviewDate}</div>
                              <div className="text-muted">
                                {String(h.startTime || '').slice(0, 5)} – {String(h.endTime || '').slice(0, 5)}
                              </div>
                            </td>
                            <td className="small">{h.interviewType}</td>
                            <td className="small">
                              <span className="fw-semibold">{h.assignmentStatus}</span>
                              {h.declineReason && <div className="text-danger">{h.declineReason}</div>}
                            </td>
                            <td className="small fw-semibold">{h.interviewStatus}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="modal-footer border-top py-2">
                <button type="button" className="ind-btn ind-btn-outline" onClick={() => setHistoryMember(null)}>
                  <LuX size={13} /> Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
