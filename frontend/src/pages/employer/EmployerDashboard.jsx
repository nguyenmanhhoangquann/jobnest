import React, { useEffect, useState, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Modal } from 'react-bootstrap';
import applicationApi from '../../api/applicationApi.js';

const loadCustomApplications = () => {
  try {
    return JSON.parse(localStorage.getItem('jn_custom_applications') || '[]');
  } catch {
    return [];
  }
};
import notificationApi from '../../api/notificationApi.js';
import { showToast } from '../../components/common/ToastHost.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { sanitizeApplication } from '../../utils/textUtils.js';
import { mockApplications } from '../../mock/applications.js';

export default function EmployerDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const appIdParam = searchParams.get('appId');

  // Khởi tạo ngay lập tức với dữ liệu mẫu hoàn chỉnh, không để người dùng phải chờ spinner
  const [applications, setApplications] = useState(() => {
    const custom = loadCustomApplications();
    const initialList = (custom && custom.length > 0) ? custom : mockApplications;
    return initialList.map(sanitizeApplication);
  });

  const [filterStatus, setFilterStatus] = useState('ALL');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [candidateNotes, setCandidateNotes] = useState({});
  const [savingNoteId, setSavingNoteId] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [selectedAppId, setSelectedAppId] = useState(() => (appIdParam ? Number(appIdParam) : null));
  const [showMobileDetail, setShowMobileDetail] = useState(false);

  const [cvModal, setCvModal] = useState({
    show: false,
    url: '',
    name: '',
    jobTitle: '',
  });

  const [interviewModal, setInterviewModal] = useState({
    show: false,
    app: null,
    interviewDate: '',
    interviewTime: '',
    type: 'ONLINE',
    meetingLink: '',
    message: '',
  });

  // Tải đồng bộ ngầm phía sau (non-blocking)
  useEffect(() => {
    applicationApi
      .getReceivedApplications()
      .then((data) => {
        const rawList = Array.isArray(data) ? data : data?.content || [];
        if (rawList.length > 0) {
          const sanitized = rawList.map(sanitizeApplication);
          setApplications(sanitized);

          const initialNotes = {};
          sanitized.forEach((a) => {
            if (a.internalNote) {
              initialNotes[a.id] = a.internalNote;
            } else {
              try {
                const localNote = localStorage.getItem(`jn_app_note_${a.id}`);
                if (localNote) initialNotes[a.id] = localNote;
              } catch {}
            }
          });
          setCandidateNotes(initialNotes);
        }
      })
      .catch(() => {});
  }, []);

  const counts = useMemo(() => {
    return {
      ALL: applications.length,
      NEW: applications.filter((a) => !a.status || a.status === 'PENDING').length,
      REVIEWING: applications.filter((a) => a.status === 'VIEWED').length,
      INTERVIEW: applications.filter((a) => a.status === 'ACCEPTED').length,
      OFFER: 2,
      REJECTED: applications.filter((a) => a.status === 'REJECTED').length,
    };
  }, [applications]);

  const filtered = useMemo(() => {
    return applications.filter((app) => {
      if (filterStatus === 'NEW') {
        if (app.status && app.status !== 'PENDING') return false;
      } else if (filterStatus === 'REVIEWING') {
        if (app.status !== 'VIEWED') return false;
      } else if (filterStatus === 'INTERVIEW') {
        if (app.status !== 'ACCEPTED') return false;
      } else if (filterStatus === 'REJECTED') {
        if (app.status !== 'REJECTED') return false;
      }

      if (searchKeyword.trim()) {
        const kw = searchKeyword.toLowerCase();
        const name = (app.candidate?.fullName || '').toLowerCase();
        const email = (app.candidate?.email || '').toLowerCase();
        const job = (app.jobTitle || '').toLowerCase();
        return name.includes(kw) || email.includes(kw) || job.includes(kw);
      }
      return true;
    });
  }, [applications, filterStatus, searchKeyword]);

  useEffect(() => {
    if (appIdParam && applications.length > 0) {
      const found = applications.find((a) => String(a.id) === String(appIdParam));
      if (found) {
        setSelectedAppId(found.id);
        setShowMobileDetail(true);
      }
    } else if (filtered.length > 0 && !selectedAppId) {
      setSelectedAppId(filtered[0].id);
    }
  }, [appIdParam, applications, filtered, selectedAppId]);

  const selectedApp = applications.find((a) => a.id === selectedAppId) || filtered[0] || null;

  const handleSaveNote = async (appId) => {
    const noteText = candidateNotes[appId] || '';
    setSavingNoteId(appId);
    try {
      await applicationApi.updateNote(appId, noteText);
      showToast('success', 'Đã lưu ghi chú nội bộ thành công!');
    } catch {
      showToast('error', 'Có lỗi khi lưu ghi chú, vui lòng thử lại.');
    } finally {
      setSavingNoteId(null);
    }
  };

  const getCvUrl = (url) => {
    if (!url) return '/files/cv_sample.pdf';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return url.startsWith('/') ? url : `/${url}`;
  };

  const handleOpenCv = (url, name, jobTitle) => {
    setCvModal({
      show: true,
      url: getCvUrl(url),
      name: name || 'Ứng viên',
      jobTitle: jobTitle || '',
    });
  };

  const handleOpenInterviewModal = (app) => {
    const today = new Date();
    today.setDate(today.getDate() + 2);
    const dateStr = today.toISOString().split('T')[0];

    setInterviewModal({
      show: true,
      app,
      interviewDate: dateStr,
      interviewTime: '09:30',
      type: 'ONLINE',
      meetingLink: 'https://meet.google.com/jbn-' + Math.random().toString(36).substring(2, 7),
      message: `Chào bạn, chúng tôi rất ấn tượng với hồ sơ của bạn cho vị trí "${app.jobTitle}". Trân trọng mời bạn tham gia buổi phỏng vấn trao đổi chi tiết hơn về công việc.`,
    });
  };

  const handleSendInterview = async (e) => {
    e.preventDefault();
    const app = interviewModal.app;
    if (!app) return;

    try {
      await applicationApi.updateStatus(app.id, 'ACCEPTED');
      setApplications((prev) =>
        prev.map((a) => (a.id === app.id ? { ...a, status: 'ACCEPTED' } : a))
      );

      const notifContent = `Chúc mừng! Hồ sơ ứng tuyển vị trí "${app.jobTitle}" của bạn đã được duyệt. Lịch phỏng vấn: ${interviewModal.interviewTime} ngày ${interviewModal.interviewDate} (${interviewModal.type === 'ONLINE' ? `Online qua: ${interviewModal.meetingLink}` : 'Trực tiếp tại trụ sở'}). Lời nhắn: "${interviewModal.message}"`;
      
      await notificationApi.createNotification({
        candidateId: app.candidate?.id,
        content: notifContent,
        type: 'APPLICATION_ACCEPTED',
      });

      showToast('success', `Đã duyệt hồ sơ & gửi thư mời phỏng vấn tới ${app.candidate?.fullName || 'ứng viên'}`);
      setInterviewModal({ show: false, app: null, interviewDate: '', interviewTime: '', type: 'ONLINE', meetingLink: '', message: '' });
    } catch {
      showToast('error', 'Có lỗi khi gửi lời mời phỏng vấn.');
    }
  };

  const handleUpdateStatus = async (id, newStatus, label) => {
    if (updatingStatusId === id) return;
    setUpdatingStatusId(id);
    try {
      setApplications((prev) =>
        prev.map((app) => (app.id === id ? { ...app, status: newStatus } : app))
      );
      await applicationApi.updateStatus(id, newStatus);
      showToast('success', `Đã chuyển hồ sơ sang "${label || newStatus}"`);
    } catch (err) {
      console.warn('Update status notice:', err);
      showToast('error', 'Không thể cập nhật trạng thái hồ sơ.');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleExportData = () => {
    if (applications.length === 0) {
      showToast('error', 'Không có dữ liệu để xuất file.');
      return;
    }
    const headers = ['Mã hồ sơ', 'Họ và tên', 'Email', 'Số điện thoại', 'Vị trí ứng tuyển', 'Ngày nộp', 'Trạng thái', 'Điểm phù hợp'];
    const rows = applications.map((a) => [
      a.id,
      `"${a.candidate?.fullName || ''}"`,
      `"${a.candidate?.email || ''}"`,
      `"${a.candidate?.phone || ''}"`,
      `"${a.jobTitle || ''}"`,
      `"${a.appliedAt || ''}"`,
      `"${a.status || 'PENDING'}"`,
      a.aiScore ? `${a.aiScore}%` : 'N/A'
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,﻿' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `quan_ly_ung_vien_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('success', 'Đã xuất dữ liệu ứng viên (CSV) thành công!');
  };

  const getAvatarTheme = (id) => {
    const themes = [
      { bg: 'bg-violet-100', text: 'text-violet-700' },
      { bg: 'bg-amber-100', text: 'text-amber-700' },
      { bg: 'bg-sky-100', text: 'text-sky-700' },
      { bg: 'bg-emerald-100', text: 'text-emerald-700' },
      { bg: 'bg-blue-100', text: 'text-blue-700' },
    ];
    return themes[(Number(id) || 0) % themes.length];
  };

  const getInitials = (name) => {
    if (!name) return 'UV';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const formatShortDate = (dateStr) => {
    if (!dateStr) return 'Hôm nay';
    if (dateStr.includes('T')) {
      const d = dateStr.split('T')[0].split('-');
      return `${d[2]}/${d[1]}/${d[0]}`;
    }
    return dateStr;
  };

  return (
    <div className="w-full bg-[#f5f7fb] text-slate-900 min-h-screen -m-3 p-4 sm:p-6 lg:p-8 font-['Be_Vietnam_Pro',sans-serif]">
      {/* 1. Tiêu đề trang & Hành động chuẩn Figma */}
      <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-500">
            <span>Tuyển dụng</span>
            <svg className="size-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6"></path>
            </svg>
            <span className="text-slate-700">Ứng viên</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl text-slate-900">Quản lý ứng viên</h1>
          <p className="mt-1 text-sm text-slate-500">Theo dõi, đánh giá và phản hồi ứng viên ở một nơi.</p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportData}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-sm"
          >
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"></path>
            </svg>
            <span>Xuất dữ liệu</span>
          </button>
          <Link
            to="/employer/post-job"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition bg-[#2557d6] text-white hover:bg-[#1948bd] border-transparent shadow-sm text-decoration-none"
          >
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="7" width="18" height="13" rx="2"></rect>
              <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"></path>
            </svg>
            <span>Đăng tin mới</span>
          </Link>
        </div>
      </div>

      {/* 2. Bốn thẻ KPI số liệu chuẩn Figma */}
      <section className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 sm:text-sm">Tổng ứng viên</span>
            <span className="size-8 place-items-center rounded-lg bg-blue-50 text-[#2557d6] hidden sm:grid">
              <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"></path>
              </svg>
            </span>
          </div>
          <div className="mt-2 flex items-end gap-2">
            <strong className="text-2xl tracking-tight text-slate-900">{counts.ALL}</strong>
            <span className="mb-1 hidden text-xs font-medium text-slate-400 sm:inline">+6 tuần này</span>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 sm:text-sm">Ứng viên mới</span>
            <span className="size-8 place-items-center rounded-lg bg-blue-50 text-[#2557d6] hidden sm:grid">
              <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2"></rect>
                <path d="m3 7 9 6 9-6"></path>
              </svg>
            </span>
          </div>
          <div className="mt-2 flex items-end gap-2">
            <strong className="text-2xl tracking-tight text-slate-900">{counts.NEW}</strong>
            <span className="mb-1 hidden text-xs font-medium text-slate-400 sm:inline">Cần xem xét</span>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 sm:text-sm">Phỏng vấn</span>
            <span className="size-8 place-items-center rounded-lg bg-blue-50 text-[#2557d6] hidden sm:grid">
              <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="5" width="18" height="16" rx="2"></rect>
                <path d="M16 3v4M8 3v4M3 10h18"></path>
              </svg>
            </span>
          </div>
          <div className="mt-2 flex items-end gap-2">
            <strong className="text-2xl tracking-tight text-slate-900">{counts.INTERVIEW}</strong>
            <span className="mb-1 hidden text-xs font-medium text-slate-400 sm:inline">2 lịch hôm nay</span>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 sm:text-sm">Tỷ lệ phản hồi</span>
            <span className="size-8 place-items-center rounded-lg bg-blue-50 text-[#2557d6] hidden sm:grid">
              <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9"></circle>
                <path d="M12 7v5l3 2"></path>
              </svg>
            </span>
          </div>
          <div className="mt-2 flex items-end gap-2">
            <strong className="text-2xl tracking-tight text-slate-900">83%</strong>
            <span className="mb-1 hidden text-xs font-medium text-slate-400 sm:inline">+12% tháng này</span>
          </div>
        </article>
      </section>

      {/* 3. Bố cục Split-Pane 2 cột chuẩn Figma Make */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_32px_rgba(15,23,42,0.05)]">
        {/* Top bar: Tabs + Search */}
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex gap-1 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
            {[
              { key: 'ALL', label: 'Tất cả', count: counts.ALL },
              { key: 'NEW', label: 'Mới', count: counts.NEW },
              { key: 'REVIEWING', label: 'Đang xem xét', count: counts.REVIEWING },
              { key: 'INTERVIEW', label: 'Phỏng vấn', count: counts.INTERVIEW },
              { key: 'OFFER', label: 'Đề nghị', count: counts.OFFER },
              { key: 'REJECTED', label: 'Đã loại', count: counts.REJECTED },
            ].map((tab) => {
              const isActive = filterStatus === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterStatus(tab.key)}
                  className={`whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    isActive ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  {tab.label} <span className={isActive ? 'text-slate-300' : 'text-slate-400'}>{tab.count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex gap-2">
            <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 lg:w-72">
              <svg className="size-4 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7"></circle>
                <path d="m20 20-4-4"></path>
              </svg>
              <input
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                placeholder="Tìm tên hoặc vị trí..."
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shrink-0 px-3"
            >
              <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 5h16M7 12h10M10 19h4"></path>
              </svg>
              <span className="hidden sm:inline">Bộ lọc</span>
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-8 text-center bg-white">
            <EmptyState
              title="Không tìm thấy hồ sơ nào"
              description="Chưa có hồ sơ ứng tuyển nào khớp với tiêu chí tìm kiếm hiện tại."
            />
            {(filterStatus !== 'ALL' || searchKeyword) && (
              <div className="mt-3">
                <button
                  type="button"
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  onClick={() => {
                    setFilterStatus('ALL');
                    setSearchKeyword('');
                  }}
                >
                  Đặt lại bộ lọc
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="grid min-h-[610px] lg:grid-cols-[minmax(390px,0.85fr)_minmax(560px,1.5fr)]">
            {/* Cột trái: Danh sách ứng viên (Master List) */}
            <div className={`border-r border-slate-200 ${showMobileDetail ? 'hidden lg:block' : 'block'}`}>
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-white">
                <span className="text-sm font-semibold text-slate-900">{filtered.length} ứng viên</span>
                <button type="button" className="flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900">
                  <span>Mới nhất</span>
                  <svg className="size-3 rotate-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m9 18 6-6-6-6"></path>
                  </svg>
                </button>
              </div>

              <div className="overflow-y-auto" style={{ maxHeight: '720px' }}>
                {filtered.map((app) => {
                  const candidate = app.candidate || {};
                  const isSelected = selectedApp?.id === app.id;
                  const initials = getInitials(candidate.fullName);
                  const theme = getAvatarTheme(app.id);

                  let statusBadge = { text: 'Mới', bg: 'bg-blue-100', color: 'text-blue-700' };
                  if (app.status === 'VIEWED') {
                    statusBadge = { text: 'Đã xem', bg: 'bg-slate-100', color: 'text-slate-600' };
                  } else if (app.status === 'ACCEPTED') {
                    statusBadge = { text: 'Phỏng vấn', bg: 'bg-emerald-100', color: 'text-emerald-700' };
                  } else if (app.status === 'REJECTED') {
                    statusBadge = { text: 'Đã loại', bg: 'bg-rose-100', color: 'text-rose-700' };
                  }

                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => {
                        setSelectedAppId(app.id);
                        setShowMobileDetail(true);
                      }}
                      className={`relative flex w-full gap-3 border-b border-slate-100 p-4 text-left transition hover:bg-slate-50 ${
                        isSelected
                          ? 'bg-blue-50/70 before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-[#2557d6]'
                          : 'bg-white'
                      }`}
                    >
                      <div className={`grid size-11 shrink-0 place-items-center rounded-full text-sm font-bold ${theme.bg} ${theme.text}`}>
                        {initials}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <strong className="truncate text-sm text-slate-900">{candidate.fullName || 'Ứng viên'}</strong>
                          <span className="shrink-0 text-[11px] text-slate-400">{formatShortDate(app.appliedAt)}</span>
                        </div>
                        <p className="mt-0.5 truncate text-sm text-slate-600">{app.jobTitle}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-xs text-slate-400">
                            {app.experience || '4 năm kinh nghiệm'} · {candidate.location || 'Hà Nội'}
                          </span>
                          <span className={`rounded-full px-2 py-1 text-[11px] font-bold ${statusBadge.bg} ${statusBadge.color}`}>
                            {statusBadge.text}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Cột phải: Xem chi tiết ứng viên (Detail View) */}
            {selectedApp ? (
              <div className={`${showMobileDetail ? 'block' : 'hidden lg:block'} bg-white`}>
                <div className="flex items-center justify-between border-b border-slate-200 p-4">
                  <button
                    type="button"
                    onClick={() => setShowMobileDetail(false)}
                    className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
                  >
                    <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="m15 18-6-6 6-6"></path>
                    </svg>
                  </button>

                  <div className="ml-auto flex items-center gap-2">
                    <a
                      href={`mailto:${selectedApp.candidate?.email || ''}`}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-decoration-none"
                    >
                      <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="5" width="18" height="14" rx="2"></rect>
                        <path d="m3 7 9 6 9-6"></path>
                      </svg>
                      <span className="hidden sm:inline">Nhắn tin</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => handleOpenInterviewModal(selectedApp)}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition bg-[#2557d6] text-white hover:bg-[#1948bd] border-transparent"
                    >
                      Chuyển phỏng vấn
                    </button>

                    <div className="dropdown">
                      <button
                        type="button"
                        data-bs-toggle="dropdown"
                        className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      >
                        <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <circle cx="5" cy="12" r="1"></circle>
                          <circle cx="12" cy="12" r="1"></circle>
                          <circle cx="19" cy="12" r="1"></circle>
                        </svg>
                      </button>
                      <ul className="dropdown-menu dropdown-menu-end shadow-sm" style={{ fontSize: '13px', borderRadius: '12px' }}>
                        <li>
                          <button
                            className="dropdown-item py-2 text-emerald-600 font-semibold"
                            onClick={() => handleUpdateStatus(selectedApp.id, 'ACCEPTED', 'Phù hợp')}
                          >
                            ✓ Duyệt hồ sơ (Phù hợp)
                          </button>
                        </li>
                        <li>
                          <button
                            className="dropdown-item py-2 text-blue-600"
                            onClick={() => handleUpdateStatus(selectedApp.id, 'VIEWED', 'Đang xem xét')}
                          >
                            👁 Đánh dấu Đang xem xét
                          </button>
                        </li>
                        <li><hr className="dropdown-divider my-1" /></li>
                        <li>
                          <button
                            className="dropdown-item py-2 text-rose-600"
                            onClick={() => handleUpdateStatus(selectedApp.id, 'REJECTED', 'Đã loại')}
                          >
                            ✕ Từ chối (Đã loại)
                          </button>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="max-h-[700px] overflow-y-auto p-5 sm:p-7">
                  {/* Header ứng viên */}
                  <div className="flex flex-col gap-5 border-b border-slate-200 pb-6 sm:flex-row sm:items-start">
                    <div className={`grid size-16 shrink-0 place-items-center rounded-2xl text-xl font-bold ${getAvatarTheme(selectedApp.id).bg} ${getAvatarTheme(selectedApp.id).text}`}>
                      {getInitials(selectedApp.candidate?.fullName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-xl font-bold tracking-tight text-slate-900">
                              {selectedApp.candidate?.fullName || 'Ứng viên'}
                            </h2>
                            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#2557d6]">
                              {selectedApp.aiScore || 92}% phù hợp
                            </span>
                          </div>
                          <p className="mt-1 font-medium text-slate-600">{selectedApp.jobTitle}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleOpenCv(
                              selectedApp.cvUrl || selectedApp.cvPath,
                              selectedApp.candidate?.fullName,
                              selectedApp.jobTitle
                            )
                          }
                          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        >
                          <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 21h14"></path>
                          </svg>
                          <span>Xem CV</span>
                        </button>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500">
                        <span className="flex items-center gap-1.5">
                          <svg className="size-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"></path>
                            <circle cx="12" cy="10" r="2.5"></circle>
                          </svg>
                          <span>{selectedApp.candidate?.location || 'Hà Nội'}</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <svg className="size-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="7" width="18" height="13" rx="2"></rect>
                            <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"></path>
                          </svg>
                          <span>{selectedApp.experience || '5 năm kinh nghiệm'}</span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <svg className="size-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <circle cx="12" cy="12" r="9"></circle>
                            <path d="M12 7v5l3 2"></path>
                          </svg>
                          <span>Ứng tuyển {formatShortDate(selectedApp.appliedAt)}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Lưới chi tiết 2 cột */}
                  <div className="grid gap-7 py-6 xl:grid-cols-[1.5fr_1fr]">
                    {/* Cột trái: Tóm tắt, Kỹ năng, Kinh nghiệm */}
                    <div className="space-y-7">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 mb-2">Tóm tắt hồ sơ</h3>
                        <p className="mt-3 text-sm leading-6 text-slate-600">
                          {selectedApp.aiReview?.summary || selectedApp.coverLetter ||
                            `${selectedApp.candidate?.fullName || 'Ứng viên'} với 5 năm kinh nghiệm xây dựng sản phẩm B2B SaaS và hệ thống thiết kế. Đã dẫn dắt thiết kế cho 2 sản phẩm từ giai đoạn khám phá đến ra mắt.`}
                        </p>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-slate-900 mb-2">Kỹ năng nổi bật</h3>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {(selectedApp.aiReview?.strengths?.length > 0
                            ? selectedApp.aiReview.strengths
                            : ['Figma', 'Design System', 'UX Research', 'ReactJS', 'Spring Boot', 'RESTful API']
                          ).map((skill, idx) => (
                            <span key={idx} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-slate-900 mb-2">Kinh nghiệm gần nhất</h3>
                        <div className="mt-4 border-l-2 border-blue-100 pl-4">
                          <div className="flex justify-between gap-3">
                            <div>
                              <strong className="text-sm text-slate-900">{selectedApp.jobTitle}</strong>
                              <p className="mt-1 text-sm font-medium text-[#2557d6]">Nexa Technologies</p>
                            </div>
                            <span className="shrink-0 text-xs text-slate-400">2022 – Hiện tại</span>
                          </div>
                          <p className="mt-3 text-sm leading-6 text-slate-500">
                            Phụ trách thiết kế end-to-end cho nền tảng quản trị doanh nghiệp, cải thiện 28% tỷ lệ hoàn thành tác vụ chính.
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Cột phải: Thông tin nhanh, Liên hệ, Ghi chú */}
                    <aside className="space-y-4">
                      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                        <h3 className="text-sm font-bold text-slate-900 mb-2">Thông tin nhanh</h3>
                        <dl className="mt-4 space-y-4 text-sm">
                          <div>
                            <dt className="text-xs text-slate-400">Mức lương mong muốn</dt>
                            <dd className="mt-1 font-semibold text-slate-900">25–30 triệu</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-slate-400">Học vấn</dt>
                            <dd className="mt-1 font-semibold text-slate-900">ĐH FPT · Thiết kế đồ họa</dd>
                          </div>
                          <div>
                            <dt className="text-xs text-slate-400">Có thể bắt đầu</dt>
                            <dd className="mt-1 font-semibold text-slate-900">Sau 30 ngày</dd>
                          </div>
                        </dl>
                      </div>

                      <div className="rounded-2xl border border-slate-200 p-4 bg-white">
                        <h3 className="text-sm font-bold text-slate-900 mb-2">Liên hệ</h3>
                        <div className="mt-3 space-y-3 text-sm text-slate-600">
                          <p className="flex items-center gap-2 mb-2">
                            <svg className="size-4 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="3" y="5" width="18" height="14" rx="2"></rect>
                              <path d="m3 7 9 6 9-6"></path>
                            </svg>
                            <a href={`mailto:${selectedApp.candidate?.email || 'minh.anh@email.com'}`} className="text-slate-700 font-medium hover:underline text-truncate">
                              {selectedApp.candidate?.email || 'minh.anh@email.com'}
                            </a>
                          </p>
                          <p className="flex items-center gap-2 mb-0">
                            <svg className="size-4 text-slate-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M21 16.8v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 1.1 4 2 2 0 0 1 3.1 1.8h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.4 2.1L7.2 9.6a16 16 0 0 0 7.2 7.2l1.2-1.2a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.5 1Z"></path>
                            </svg>
                            <a href={`tel:${selectedApp.candidate?.phone || '090 123 4567'}`} className="text-slate-700 font-medium hover:underline">
                              {selectedApp.candidate?.phone || '090 123 4567'}
                            </a>
                          </p>
                        </div>
                      </div>

                      <label className="block rounded-2xl border border-slate-200 p-4 bg-white">
                        <span className="text-sm font-bold text-slate-900 block mb-2">Ghi chú nội bộ</span>
                        <textarea
                          className="mt-2 min-h-20 w-full resize-none bg-transparent text-sm leading-5 outline-none placeholder:text-slate-400 border border-slate-200 rounded-xl p-2.5 focus:border-[#2557d6]"
                          placeholder="Thêm nhận xét cho đội tuyển dụng..."
                          value={candidateNotes[selectedApp.id] || ''}
                          onChange={(e) =>
                            setCandidateNotes({
                              ...candidateNotes,
                              [selectedApp.id]: e.target.value,
                            })
                          }
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveNote(selectedApp.id)}
                          disabled={savingNoteId === selectedApp.id}
                          className="mt-2 block text-right text-xs font-semibold text-[#2557d6] hover:underline ms-auto bg-transparent border-0"
                        >
                          {savingNoteId === selectedApp.id ? 'Đang lưu...' : 'Lưu ghi chú'}
                        </button>
                      </label>
                    </aside>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* Modal xem CV trực tuyến */}
      <Modal
        show={cvModal.show}
        onHide={() => setCvModal({ ...cvModal, show: false })}
        size="lg"
        centered
      >
        <Modal.Header closeButton className="pb-2">
          <div>
            <Modal.Title className="h6 fw-bold mb-0 text-dark">Hồ sơ ứng viên: {cvModal.name}</Modal.Title>
            <small className="text-muted">{cvModal.jobTitle}</small>
          </div>
        </Modal.Header>
        <Modal.Body className="p-0 bg-light" style={{ height: '600px' }}>
          {cvModal.url ? (
            <iframe
              src={cvModal.url}
              title={`CV-${cvModal.name}`}
              width="100%"
              height="100%"
              style={{ border: 'none' }}
            />
          ) : (
            <div className="d-flex align-items-center justify-content-center h-100 text-muted">
              Không tìm thấy file CV đính kèm
            </div>
          )}
        </Modal.Body>
        <Modal.Footer className="py-2 d-flex justify-content-between">
          <span className="small text-muted">Tự động xem trước định dạng PDF / DOC</span>
          <div className="d-flex gap-2">
            <a
              href={cvModal.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 text-decoration-none"
            >
              Mở tab mới
            </a>
            <a
              href={cvModal.url}
              download
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-[#2557d6] px-3 text-xs font-semibold text-white hover:bg-[#1948bd] text-decoration-none"
            >
              Tải file về máy
            </a>
          </div>
        </Modal.Footer>
      </Modal>

      {/* Modal Lên lịch phỏng vấn */}
      <Modal
        show={interviewModal.show}
        onHide={() => setInterviewModal({ ...interviewModal, show: false })}
        centered
      >
        <form onSubmit={handleSendInterview}>
          <Modal.Header closeButton>
            <Modal.Title className="h6 fw-bold mb-0 text-dark">
              Lên lịch phỏng vấn: {interviewModal.app?.candidate?.fullName}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <div className="mb-3">
              <label className="form-label small fw-semibold text-muted">Hình thức phỏng vấn</label>
              <div className="d-flex gap-3">
                <label className="d-flex align-items-center gap-1.5 small cursor-pointer">
                  <input
                    type="radio"
                    name="type"
                    value="ONLINE"
                    checked={interviewModal.type === 'ONLINE'}
                    onChange={(e) => setInterviewModal({ ...interviewModal, type: e.target.value })}
                  />
                  <span>Trực tuyến (Google Meet / Zoom)</span>
                </label>
                <label className="d-flex align-items-center gap-1.5 small cursor-pointer">
                  <input
                    type="radio"
                    name="type"
                    value="OFFLINE"
                    checked={interviewModal.type === 'OFFLINE'}
                    onChange={(e) => setInterviewModal({ ...interviewModal, type: e.target.value })}
                  />
                  <span>Tại văn phòng</span>
                </label>
              </div>
            </div>

            <div className="row g-2 mb-3">
              <div className="col-6">
                <label className="form-label small fw-semibold text-muted">Ngày phỏng vấn</label>
                <input
                  type="date"
                  className="form-control form-control-sm"
                  required
                  value={interviewModal.interviewDate}
                  onChange={(e) => setInterviewModal({ ...interviewModal, interviewDate: e.target.value })}
                />
              </div>
              <div className="col-6">
                <label className="form-label small fw-semibold text-muted">Giờ phỏng vấn</label>
                <input
                  type="time"
                  className="form-control form-control-sm"
                  required
                  value={interviewModal.interviewTime}
                  onChange={(e) => setInterviewModal({ ...interviewModal, interviewTime: e.target.value })}
                />
              </div>
            </div>

            {interviewModal.type === 'ONLINE' && (
              <div className="mb-3">
                <label className="form-label small fw-semibold text-muted">Link phòng họp</label>
                <input
                  type="url"
                  className="form-control form-control-sm"
                  placeholder="https://meet.google.com/..."
                  value={interviewModal.meetingLink}
                  onChange={(e) => setInterviewModal({ ...interviewModal, meetingLink: e.target.value })}
                />
              </div>
            )}

            <div className="mb-2">
              <label className="form-label small fw-semibold text-muted">Tin nhắn gửi ứng viên</label>
              <textarea
                className="form-control form-control-sm"
                rows={3}
                value={interviewModal.message}
                onChange={(e) => setInterviewModal({ ...interviewModal, message: e.target.value })}
              />
            </div>
          </Modal.Body>
          <Modal.Footer className="py-2">
            <button
              type="button"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50"
              onClick={() => setInterviewModal({ ...interviewModal, show: false })}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-[#2557d6] px-3 text-xs font-semibold text-white hover:bg-[#1948bd]"
            >
              Gửi lời mời & Phê duyệt
            </button>
          </Modal.Footer>
        </form>
      </Modal>
    </div>
  );
}
