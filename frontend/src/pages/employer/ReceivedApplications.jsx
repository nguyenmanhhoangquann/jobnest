import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  FaFilePdf,
  FaCheck,
  FaCalendarAlt,
  FaPhone,
  FaEnvelope,
  FaSearch,
  FaCheckCircle,
  FaDownload,
  FaExternalLinkAlt,
  FaPlus,
  FaMapMarkerAlt,
  FaBriefcase,
  FaClock,
  FaChevronDown,
  FaChevronUp,
  FaTrashAlt,
} from 'react-icons/fa';
import applicationApi from '../../api/applicationApi.js';
import aiApi from '../../api/aiApi.js';
import EmptyState from '../../components/common/EmptyState.jsx';
import { Spinner } from '../../components/common/Loading.jsx';
import { showToast } from '../../components/common/ToastHost.jsx';
import AiReviewModal from '../../components/common/AiReviewModal.jsx';
import { Modal } from 'react-bootstrap';
import { sanitizeApplication, formatInterviewTime, toLocalDateInput, formatDateTimeVN } from '../../utils/textUtils.js';
import { useAuth } from '../../context/AuthContext.jsx';
import '../../styles/figma-applications.css';

export default function ReceivedApplications() {
  const [searchParams] = useSearchParams();
  const appIdParam = searchParams.get('appId');
  const statusParam = searchParams.get('status');
  const jobParam = searchParams.get('job');
  const companyParam = searchParams.get('company');
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [selectedCompany, setSelectedCompany] = useState(() => companyParam || 'ALL');
  const [applications, setApplications] = useState([]);
  const [filterStatus, setFilterStatus] = useState(() => statusParam || 'ALL');
  const [selectedJob, setSelectedJob] = useState(() => jobParam || 'ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const [reviewingId, setReviewingId] = useState(null);
  const [selectedReview, setSelectedReview] = useState(null);
  const [expandedIds, setExpandedIds] = useState(() => (appIdParam ? [Number(appIdParam)] : []));
  const [candidateNotes, setCandidateNotes] = useState({});
  const [savingNoteId, setSavingNoteId] = useState(null);
  const [updatingStatusId, setUpdatingStatusId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deletingIds, setDeletingIds] = useState(false);
  const initialLoadDoneRef = useRef(false);

  const handleToggleSelectApp = (appId) => {
    setSelectedIds((prev) => (prev.includes(appId) ? prev.filter((id) => id !== appId) : [...prev, appId]));
  };

  const handleDeleteSingleApp = async (app) => {
    const candidateName = app?.candidate?.fullName || 'ứng viên';
    if (
      !window.confirm(
        `Chuyển hồ sơ #${app.id} của "${candidateName}" (${app.jobTitle}) vào Thùng rác?\n• Nơi lưu: Nhà tuyển dụng → Thùng rác (lưu 30 ngày).\n• Không bị xóa mất ngay và có thể khôi phục lại bất kỳ lúc nào.`
      )
    ) {
      return;
    }
    setDeletingIds(true);
    try {
      await applicationApi.deleteApplication(app.id);
      setApplications((prev) => prev.filter((a) => a.id !== app.id));
      setSelectedIds((prev) => prev.filter((id) => id !== app.id));
      setExpandedIds((prev) => prev.filter((id) => id !== app.id));
      showToast(
        'success',
        `Đã chuyển hồ sơ ứng tuyển #${app.id} vào Thùng rác NTD (lưu 30 ngày, có thể khôi phục).`,
        'Đã chuyển vào Thùng rác',
        6000,
        { label: 'Mở Thùng rác →', to: '/employer/trash' }
      );
    } catch (err) {
      showToast('error', err?.response?.data?.message || err?.message || 'Không thể xóa hồ sơ lúc này.');
    } finally {
      setDeletingIds(false);
    }
  };

  const handleBulkDeleteApps = async () => {
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        `Chuyển ${selectedIds.length} hồ sơ ứng tuyển đã chọn vào Thùng rác?\n• Nơi lưu: Nhà tuyển dụng → Thùng rác (lưu 30 ngày).\n• Bạn có thể khôi phục lại nếu xóa nhầm.`
      )
    ) {
      return;
    }
    setDeletingIds(true);
    try {
      const res = await applicationApi.bulkDeleteApplications(selectedIds);
      const skipped = new Set((res?.skippedIds || []).map(String));
      setApplications((prev) => prev.filter((a) => !selectedIds.includes(a.id) || skipped.has(String(a.id))));
      setExpandedIds((prev) => prev.filter((id) => !selectedIds.includes(id) || skipped.has(String(id))));
      setSelectedIds([]);
      showToast(
        'success',
        `Đã chuyển ${res?.deletedCount || 0} hồ sơ vào Thùng rác NTD (lưu 30 ngày, có thể khôi phục).`,
        'Đã chuyển vào Thùng rác',
        6000,
        { label: 'Mở Thùng rác →', to: '/employer/trash' }
      );
    } catch (err) {
      showToast('error', err?.response?.data?.message || err?.message || 'Không thể xóa hàng loạt hồ sơ lúc này.');
    } finally {
      setDeletingIds(false);
    }
  };

  const handleSaveNote = async (appId) => {
    const noteText = candidateNotes[appId] || '';
    setSavingNoteId(appId);
    try {
      await applicationApi.updateNote(appId, noteText);
      showToast('success', 'Đã lưu ghi chú nội bộ lên máy chủ thành công!');
    } catch {
      showToast('error', 'Có lỗi khi lưu ghi chú, vui lòng thử lại.');
    } finally {
      setSavingNoteId(null);
    }
  };

  const toggleExpand = (appId) => {
    setExpandedIds((prev) =>
      prev.includes(appId) ? prev.filter((id) => id !== appId) : [...prev, appId]
    );
  };
  const [cvModal, setCvModal] = useState({
    show: false,
    url: '',
    blobUrl: '',
    loading: false,
    error: '',
    isPdfOrImage: true,
    name: '',
    jobTitle: '',
  });

  // Modal Mời phỏng vấn / Gửi phản hồi
  const [interviewModal, setInterviewModal] = useState({
    show: false,
    app: null,
    interviewDate: '',
    interviewTime: '',
    type: 'ONLINE',
    meetingLink: '',
    address: '',
    message: '',
  });
  const [sendingInterview, setSendingInterview] = useState(false);

  const BACKEND_ORIGIN = (
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
    (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
      ? 'https://jobnest-backend-8n3w.onrender.com/api'
      : 'http://localhost:8080/api')
  ).replace(/\/api\/?$/, '');

  const STATIC_SAMPLE_CVS = new Set([
    '/files/cv_sample.pdf',
    '/files/cv_hung_nguyen.pdf',
    '/files/cv_bao_pham.pdf',
    '/files/cv_linh_do.pdf',
    '/files/cv_mai_tran.pdf',
    '/files/cv_tuan_le.pdf',
  ]);

  const getCvUrl = (url) => {
    if (!url) return '/files/cv_sample.pdf';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) {
      return url;
    }
    const normalized = url.startsWith('/') ? url : `/${url}`;
    if (STATIC_SAMPLE_CVS.has(normalized)) return normalized;
    if (normalized.startsWith('/files/') || normalized.startsWith('/uploads/') || normalized.startsWith('/api/')) {
      return `${BACKEND_ORIGIN}${normalized}`;
    }
    return normalized;
  };

  const closeCvModal = () => {
    setCvModal((prev) => {
      if (prev.blobUrl) {
        try { URL.revokeObjectURL(prev.blobUrl); } catch {}
      }
      return { show: false, url: '', blobUrl: '', loading: false, error: '', isPdfOrImage: true, name: '', jobTitle: '' };
    });
  };

  const repairSimplePdfIfNeeded = (buffer) => {
    try {
      const bytes = new Uint8Array(buffer);
      if (bytes.length < 20 || bytes.length > 500000) return buffer;
      const decoder = new TextDecoder('latin1');
      const text = decoder.decode(bytes);
      if (!text.startsWith('%PDF-')) return buffer;

      const startxrefMatch = text.match(/startxref\s+(\d+)\s+%%EOF/);
      if (startxrefMatch) {
        const declaredXref = parseInt(startxrefMatch[1], 10);
        if (declaredXref > 0 && declaredXref < text.length && text.slice(declaredXref, declaredXref + 4) === 'xref') {
          return buffer; // Valid xref offset already
        }
      }

      const xrefIdx = text.lastIndexOf('\nxref');
      const actualXrefIdx = xrefIdx >= 0 ? xrefIdx + 1 : text.lastIndexOf('xref');
      if (actualXrefIdx < 0) return buffer;

      const bodyPart = text.slice(0, actualXrefIdx);
      const objRegex = /(^|\r?\n)(\d+)\s+0\s+obj\b/g;
      const objOffsets = new Map();
      let maxObjNum = 0;
      let m;
      while ((m = objRegex.exec(bodyPart)) !== null) {
        const objNum = parseInt(m[2], 10);
        const offset = m.index + m[1].length;
        objOffsets.set(objNum, offset);
        if (objNum > maxObjNum) maxObjNum = objNum;
      }
      if (maxObjNum === 0) return buffer;

      const rootMatch = text.match(/\/Root\s+(\d+\s+\d+\s+R)/);
      const rootRef = rootMatch ? rootMatch[1] : '1 0 R';

      let newXref = `xref\n0 ${maxObjNum + 1}\n0000000000 65535 f \n`;
      for (let i = 1; i <= maxObjNum; i++) {
        const off = objOffsets.get(i);
        if (off !== undefined) {
          newXref += `${String(off).padStart(10, '0')} 00000 n \n`;
        } else {
          newXref += `0000000000 65535 f \n`;
        }
      }
      const repairedText = `${bodyPart}${newXref}trailer\n<< /Size ${maxObjNum + 1} /Root ${rootRef} >>\nstartxref\n${bodyPart.length}\n%%EOF\n`;
      const out = new Uint8Array(repairedText.length);
      for (let i = 0; i < repairedText.length; i++) {
        out[i] = repairedText.charCodeAt(i) & 0xff;
      }
      return out.buffer;
    } catch {
      return buffer;
    }
  };

  const loadCvIntoModal = async (resolvedUrl, name, jobTitle) => {
    setCvModal((prev) => {
      if (prev.blobUrl) {
        try { URL.revokeObjectURL(prev.blobUrl); } catch {}
      }
      return {
        show: true,
        url: resolvedUrl,
        blobUrl: '',
        loading: true,
        error: '',
        isPdfOrImage: true,
        isImage: false,
        name: name || 'Ứng viên',
        jobTitle: jobTitle || '',
      };
    });

    try {
      const token = (() => {
        try { return localStorage.getItem('jn_token'); } catch { return null; }
      })();
      const fetchHeaders =
        token && resolvedUrl.startsWith(BACKEND_ORIGIN)
          ? { Authorization: `Bearer ${token}` }
          : {};
      const resp = await fetch(resolvedUrl, { headers: fetchHeaders });
      if (resp.status === 401 || resp.status === 403) {
        setCvModal((prev) => ({
          ...prev,
          loading: false,
          error: 'Bạn không có quyền truy cập file CV này hoặc phiên đăng nhập đã hết hạn.',
        }));
        return;
      }
      if (!resp.ok) {
        setCvModal((prev) => ({
          ...prev,
          loading: false,
          error: 'File CV gốc của hồ sơ này không còn trên máy chủ (hồ sơ nộp trước khi nâng cấp lưu trữ DB).',
        }));
        return;
      }
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        setCvModal((prev) => ({
          ...prev,
          loading: false,
          error: 'Không tìm thấy file CV đính kèm trên máy chủ.',
        }));
        return;
      }
      const rawBuffer = await resp.arrayBuffer();
      const head = new Uint8Array(rawBuffer.slice(0, 8));
      const isPdfMagic = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46; // %PDF
      const isPngMagic = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
      const isJpgMagic = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      const isImage = contentType.startsWith('image/') || isPngMagic || isJpgMagic;
      const isPdf = isPdfMagic;

      const finalBuffer = isPdf ? repairSimplePdfIfNeeded(rawBuffer) : rawBuffer;
      const mimeType = isPdf
        ? 'application/pdf'
        : isImage
          ? (contentType.startsWith('image/') ? contentType.split(';')[0] : isPngMagic ? 'image/png' : 'image/jpeg')
          : (contentType ? contentType.split(';')[0] : 'application/octet-stream');

      const typedBlob = new Blob([finalBuffer], { type: mimeType });
      const objectUrl = URL.createObjectURL(typedBlob);
      setCvModal((prev) => ({
        ...prev,
        blobUrl: objectUrl,
        loading: false,
        error: '',
        isPdfOrImage: isPdf || isImage,
        isImage,
      }));
    } catch {
      setCvModal((prev) => ({
        ...prev,
        loading: false,
        error: 'Không thể tải trước file CV. Bạn có thể bấm "Mở tab mới" hoặc "Tải file về máy".',
      }));
    }
  };

  const handleOpenCv = (url, name, jobTitle) => {
    const resolvedUrl = getCvUrl(url);
    loadCvIntoModal(resolvedUrl, name, jobTitle);
  };

  useEffect(() => {
    setFilterStatus(statusParam || 'ALL');
  }, [statusParam]);

  useEffect(() => {
    setSelectedJob(jobParam || 'ALL');
  }, [jobParam]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    applicationApi
      .getReceivedApplications({ size: 200 })
      .then((data) => {
        if (!active) return;
        const rawList = Array.isArray(data) ? data : data?.content || [];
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
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setApplications([]);
        setLoadError(
          err?.response?.data?.message ||
            err?.message ||
            'Không thể tải danh sách hồ sơ ứng viên lúc này. Vui lòng thử lại.'
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retryKey]);

  const handleOpenInterviewModal = (app) => {
    if (app.status === 'ACCEPTED' || app.status === 'REJECTED') {
      showToast('error', 'Hồ sơ đã có kết quả, không thể mời phỏng vấn lại.');
      return;
    }
    const pad = (n) => String(n).padStart(2, '0');
    const existing = app.interviewAt ? new Date(app.interviewAt) : null;
    const hasExisting = existing && !Number.isNaN(existing.getTime());
    const defaultDay = new Date();
    defaultDay.setDate(defaultDay.getDate() + 2);
    const isOffline = app.interviewType === 'OFFLINE';

    setInterviewModal({
      show: true,
      app,
      interviewDate: hasExisting ? toLocalDateInput(existing) : toLocalDateInput(defaultDay),
      interviewTime: hasExisting ? `${pad(existing.getHours())}:${pad(existing.getMinutes())}` : '09:30',
      type: isOffline ? 'OFFLINE' : 'ONLINE',
      meetingLink:
        !isOffline && app.interviewLocation
          ? app.interviewLocation
          : 'https://meet.google.com/jbn-' + Math.random().toString(36).substring(2, 7),
      address: isOffline ? app.interviewLocation || '' : '',
      message:
        app.interviewMessage ||
        `Chào bạn, chúng tôi rất ấn tượng với hồ sơ của bạn cho vị trí "${app.jobTitle}". Trân trọng mời bạn tham gia buổi phỏng vấn trao đổi chi tiết hơn về công việc.`,
    });
  };

  const handleSendInterview = async (e) => {
    e.preventDefault();
    const app = interviewModal.app;
    if (!app || sendingInterview) return;

    const when = new Date(`${interviewModal.interviewDate}T${interviewModal.interviewTime}`);
    if (Number.isNaN(when.getTime()) || when <= new Date()) {
      showToast('error', 'Thời gian phỏng vấn phải ở tương lai.');
      return;
    }
    const location =
      interviewModal.type === 'ONLINE' ? interviewModal.meetingLink.trim() : interviewModal.address.trim();
    if (interviewModal.type === 'OFFLINE' && location.length < 5) {
      showToast('error', 'Vui lòng nhập địa chỉ phỏng vấn trực tiếp.');
      return;
    }

    const isReschedule = app.status === 'INTERVIEW' && !!app.interviewAt;
    setSendingInterview(true);
    try {
      const updated = await applicationApi.scheduleInterview(app.id, {
        interviewDate: interviewModal.interviewDate,
        interviewTime: interviewModal.interviewTime,
        type: interviewModal.type,
        location,
        message: interviewModal.message,
      });
      setApplications((prev) =>
        prev.map((a) =>
          a.id === app.id
            ? {
                ...a,
                status: 'INTERVIEW',
                interviewAt: updated?.interviewAt || `${interviewModal.interviewDate}T${interviewModal.interviewTime}:00`,
                interviewType: updated?.interviewType || interviewModal.type,
                interviewLocation: updated?.interviewLocation || location,
                interviewMessage: updated?.interviewMessage ?? interviewModal.message,
              }
            : a
        )
      );

      showToast(
        'success',
        isReschedule
          ? `Đã cập nhật lịch phỏng vấn và báo cho ứng viên ${app.candidate?.fullName || ''}`
          : `Đã chuyển sang Phỏng vấn & gửi thư mời tới ứng viên ${app.candidate?.fullName || ''}`
      );
      setInterviewModal({ show: false, app: null, interviewDate: '', interviewTime: '', type: 'ONLINE', meetingLink: '', address: '', message: '' });
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Có lỗi khi gửi lời mời phỏng vấn.';
      showToast('error', msg);
    } finally {
      setSendingInterview(false);
    }
  };

  const handleUpdateStatus = async (id, newStatus, label) => {
    if (updatingStatusId === id) return;
    setUpdatingStatusId(id);
    const prevApp = applications.find((a) => a.id === id);
    const prevStatus = prevApp?.status;
    try {
      await applicationApi.updateStatus(id, newStatus);
      setApplications((prev) =>
        prev.map((app) => (app.id === id ? { ...app, status: newStatus } : app))
      );
      showToast('success', `Đã chuyển hồ sơ sang "${label || newStatus}"`);
    } catch (err) {
      if (prevStatus !== undefined) {
        setApplications((prev) =>
          prev.map((app) => (app.id === id ? { ...app, status: prevStatus } : app))
        );
      }
      const msg = err?.response?.data?.message || err?.message || 'Không thể cập nhật trạng thái hồ sơ.';
      showToast('error', msg);
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleAiReview = async (appId) => {
    setReviewingId(appId);
    try {
      const review = await aiApi.reviewCv({ applicationId: appId });
      setApplications((prev) =>
        prev.map((app) =>
          app.id === appId ? { ...app, aiScore: review.score, aiReview: review } : app
        )
      );
      showToast('success', `Đã phân tích CV: Mức độ phù hợp ${review.score}%`);
    } catch (err) {
      showToast('error', err?.response?.data?.message || err?.message || 'Lỗi khi phân tích tiêu chí hồ sơ.');
    } finally {
      setReviewingId(null);
    }
  };

  // Admin xem hồ sơ của TẤT CẢ công ty -> lọc theo công ty trước, mọi số đếm/danh sách đều theo công ty đang chọn
  const companyLabel = (a) => a.companyName || 'Chưa rõ công ty';
  const companyScopedApps = useMemo(
    () =>
      selectedCompany === 'ALL'
        ? applications
        : applications.filter((a) => companyLabel(a) === selectedCompany),
    [applications, selectedCompany]
  );

  const uniqueCompanies = useMemo(() => {
    const map = new Map();
    applications.forEach((a) => {
      const k = companyLabel(a);
      map.set(k, (map.get(k) || 0) + 1);
    });
    return Array.from(map.entries()).sort((x, y) => y[1] - x[1]);
  }, [applications]);

  const uniqueJobs = useMemo(() => {
    const titles = new Set();
    companyScopedApps.forEach((a) => {
      if (a.jobTitle) titles.add(a.jobTitle);
    });
    return Array.from(titles);
  }, [companyScopedApps]);

  const counts = useMemo(() => {
    const src = companyScopedApps;
    return {
      ALL: src.length,
      PENDING: src.filter((a) => a.status === 'PENDING' || a.status === 'VIEWED' || !a.status).length,
      INTERVIEW: src.filter((a) => a.status === 'INTERVIEW').length,
      ACCEPTED: src.filter((a) => a.status === 'ACCEPTED').length,
      REJECTED: src.filter((a) => a.status === 'REJECTED').length,
    };
  }, [companyScopedApps]);

  // Phân bổ theo công ty cho tab trạng thái đang xem (chỉ Admin)
  const companyBreakdown = useMemo(() => {
    if (!isAdmin) return [];
    const map = new Map();
    applications.forEach((a) => {
      const inTab =
        filterStatus === 'ALL' ||
        (filterStatus === 'PENDING'
          ? a.status === 'PENDING' || a.status === 'VIEWED' || !a.status
          : a.status === filterStatus);
      if (!inTab) return;
      const k = companyLabel(a);
      map.set(k, (map.get(k) || 0) + 1);
    });
    return Array.from(map.entries()).sort((x, y) => y[1] - x[1]);
  }, [isAdmin, applications, filterStatus]);

  const filtered = useMemo(() => {
    const list = companyScopedApps.filter((app) => {
      // Giữ lại ứng viên đang mở rộng xem chi tiết để không bị nhảy mất đột ngột khi nhà tuyển dụng đang thao tác
      const isCurrentlyExpanded = expandedIds.includes(app.id);
      if (filterStatus === 'PENDING') {
        if (app.status !== 'PENDING' && app.status !== 'VIEWED' && app.status && !isCurrentlyExpanded) return false;
      } else if (filterStatus !== 'ALL' && app.status !== filterStatus && !isCurrentlyExpanded) {
        return false;
      }
      if (selectedJob !== 'ALL' && app.jobTitle !== selectedJob) return false;
      if (searchKeyword.trim()) {
        const kw = searchKeyword.toLowerCase();
        const name = (app.candidate?.fullName || '').toLowerCase();
        const email = (app.candidate?.email || '').toLowerCase();
        const phone = (app.candidate?.phone || '').toLowerCase();
        const job = (app.jobTitle || '').toLowerCase();
        const company = (app.companyName || '').toLowerCase();
        return name.includes(kw) || email.includes(kw) || phone.includes(kw) || job.includes(kw) || company.includes(kw);
      }
      return true;
    });

    if (sortBy === 'oldest') {
      return [...list].sort((a, b) => new Date(a.appliedAt || 0) - new Date(b.appliedAt || 0));
    }
    if (sortBy === 'score_desc') {
      return [...list].sort((a, b) => Number(b.aiScore || 0) - Number(a.aiScore || 0));
    }
    return [...list].sort((a, b) => new Date(b.appliedAt || 0) - new Date(a.appliedAt || 0));
  }, [companyScopedApps, filterStatus, selectedJob, searchKeyword, expandedIds, sortBy]);

  useEffect(() => {
    if (appIdParam && applications.length > 0) {
      const found = applications.find((a) => String(a.id) === String(appIdParam));
      if (found) {
        setExpandedIds((prev) => (prev.includes(found.id) ? prev : [...prev, found.id]));
      }
    } else if (!appIdParam && applications.length > 0 && !initialLoadDoneRef.current) {
      initialLoadDoneRef.current = true;
      setExpandedIds([applications[0].id]);
    }
  }, [appIdParam, applications]);

  // Màu avatar phối ngẫu nhiên theo id chuẩn Figma
  const getAvatarTheme = (id) => {
    const themes = [
      { bg: '#fff7ed', color: '#c2410c' }, // warm orange
      { bg: '#fef3c7', color: '#b45309' }, // amber
      { bg: '#f1f5f9', color: '#334155' }, // slate
      { bg: '#ecfdf5', color: '#047857' }, // emerald
      { bg: '#f8fafc', color: '#ea580c' }, // light orange
    ];
    return themes[(Number(id) || 0) % themes.length];
  };

  const getInitials = (name) => {
    if (!name) return 'UV';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const formatShortDate = (dateStr) => formatDateTimeVN(dateStr, 'Hôm nay');

  return (
    <div className="figma-app-workspace">
      {/* 1. Indeed-style Page Heading Row: Inline Job Selector + Right Orange Link */}
      <div className="ind-page-head">
        <div className="ind-title-select-wrap">
          <select
            className="ind-title-select"
            value={selectedJob}
            onChange={(e) => setSelectedJob(e.target.value)}
            aria-label="Chọn vị trí tuyển dụng"
          >
            <option value="ALL">Tất cả tin đang mở &amp; tạm ẩn ({uniqueJobs.length})</option>
            {uniqueJobs.map((title) => (
              <option key={title} value={title}>
                {title}
              </option>
            ))}
          </select>
          <FaChevronDown size={13} className="ind-title-select-chevron" />
        </div>

        <Link to="/employer/post-job" className="ind-action-link">
          <FaPlus size={11} />
          <span>Đăng tin mới</span>
        </Link>
      </div>

      {/* 2. Secondary Pipeline Status Tabs with Inline Counts (Exact Indeed Pattern) */}
      <div className="ind-status-tabs">
        {[
          { key: 'ALL', label: 'Tất cả hồ sơ', count: counts.ALL },
          { key: 'PENDING', label: 'Chưa xem', count: counts.PENDING },
          { key: 'INTERVIEW', label: 'Phỏng vấn', count: counts.INTERVIEW },
          { key: 'ACCEPTED', label: 'Phù hợp', count: counts.ACCEPTED },
          { key: 'REJECTED', label: 'Không phù hợp', count: counts.REJECTED },
        ].map((tab, idx) => (
          <React.Fragment key={tab.key}>
            {idx === 1 && <span className="ind-status-sep" aria-hidden="true" />}
            <button
              type="button"
              className={`ind-status-tab ${filterStatus === tab.key ? 'active' : ''}`}
              onClick={() => setFilterStatus(tab.key)}
            >
              <span>{tab.label}</span>
              <span>· {tab.count}</span>
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Admin: số hồ số của tab đang xem tách theo từng công ty (bấm để lọc) */}
      {isAdmin && companyBreakdown.length > 0 && (
        <div
          className="d-flex flex-wrap align-items-center gap-2 px-1 py-2"
          style={{ fontSize: '12.5px', borderBottom: '1px solid #f1f0ef' }}
        >
          <span className="fw-bold text-secondary me-1">
            Theo công ty ({companyBreakdown.length}):
          </span>
          {companyBreakdown.map(([name, n]) => {
            const active = selectedCompany === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setSelectedCompany(active ? 'ALL' : name);
                  setSelectedJob('ALL');
                }}
                title={active ? 'Bỏ lọc công ty này' : `Chỉ xem hồ sơ của ${name}`}
                style={{
                  border: `1px solid ${active ? '#ea580c' : '#e4e2e0'}`,
                  background: active ? '#fff7ed' : '#ffffff',
                  color: active ? '#c2410c' : '#2d2d2d',
                  borderRadius: '999px',
                  padding: '3px 10px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {name} · {n}
              </button>
            );
          })}
        </div>
      )}

      {/* 4. Rounded Pill Filter Bar (Sort by + Position + Search) */}
      <div className="ind-filter-bar">
        <div className="ind-filter-group">
          <select
            className="ind-pill-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sắp xếp hồ sơ"
          >
            <option value="newest">Sắp xếp: Ngày nộp (mới nhất)</option>
            <option value="oldest">Sắp xếp: Ngày nộp (cũ nhất)</option>
            <option value="score_desc">Sắp xếp: Độ phù hợp AI cao nhất</option>
          </select>

          {isAdmin && uniqueCompanies.length > 0 && (
            <select
              className="ind-pill-select"
              style={{ maxWidth: '260px' }}
              value={selectedCompany}
              onChange={(e) => {
                setSelectedCompany(e.target.value);
                setSelectedJob('ALL');
              }}
              aria-label="Lọc theo công ty"
            >
              <option value="ALL">Công ty: Tất cả ({uniqueCompanies.length})</option>
              {uniqueCompanies.map(([name, n]) => (
                <option key={name} value={name}>
                  {name} ({n})
                </option>
              ))}
            </select>
          )}

          {uniqueJobs.length > 0 && (
            <select
              className="ind-pill-select"
              style={{ maxWidth: '240px' }}
              value={selectedJob}
              onChange={(e) => setSelectedJob(e.target.value)}
              aria-label="Lọc theo vị trí"
            >
              <option value="ALL">Vị trí: Tất cả ({uniqueJobs.length})</option>
              {uniqueJobs.map((title) => (
                <option key={title} value={title}>
                  {title}
                </option>
              ))}
            </select>
          )}

          <div className="ind-search-pill">
            <FaSearch size={13} className="text-muted flex-shrink-0" />
            <input
              type="text"
              placeholder="Tìm kiếm ứng viên..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
            />
          </div>
        </div>

        {(filterStatus !== 'ALL' || selectedJob !== 'ALL' || selectedCompany !== 'ALL' || searchKeyword) && (
          <button
            type="button"
            className="ind-btn ind-btn-outline"
            onClick={() => {
              setFilterStatus('ALL');
              setSelectedJob('ALL');
              setSelectedCompany('ALL');
              setSearchKeyword('');
            }}
          >
            Xóa bộ lọc
          </button>
        )}
      </div>

      {/* 5. Open Pure White Canvas (Exact Indeed Manage Candidates Look) */}
      <div className="bg-white">
        {loading ? (
          <div className="ind-empty-state">
            <Spinner size="lg" className="mb-3" />
            <p className="ind-empty-desc mb-0">Đang tải danh sách hồ sơ ứng viên...</p>
          </div>
        ) : loadError ? (
          <div className="ind-empty-state">
            <div className="ind-empty-title text-danger">Không thể tải hồ sơ ứng viên</div>
            <p className="ind-empty-desc">{loadError}</p>
            <button
              type="button"
              className="ind-btn ind-btn-primary"
              onClick={() => setRetryKey((k) => k + 1)}
            >
              Thử lại
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="ind-empty-state">
            <svg width="136" height="86" viewBox="0 0 136 86" fill="none" aria-hidden="true">
              <ellipse cx="68" cy="70" rx="56" ry="12" fill="#FFF7ED" />
              <rect x="52" y="18" width="32" height="24" rx="3" fill="#EA580C" />
              <rect x="56" y="25" width="24" height="5" rx="2" fill="#FFF7ED" />
              <rect x="49" y="44" width="38" height="6" rx="3" fill="#C2410C" />
              <path d="M54 50L50 72M82 50L86 72" stroke="#9A3412" strokeWidth="3.5" strokeLinecap="round" />
              <rect x="96" y="48" width="24" height="5" rx="2" fill="#E4E2E0" />
              <path d="M100 53V71M116 53V71" stroke="#D4D2D0" strokeWidth="3" strokeLinecap="round" />
              <path d="M26 70V54M26 58C20 55 18 49 21 44C25 47 26 52 26 58ZM26 55C32 51 34 45 31 40C27 44 26 49 26 55Z" fill="#15803D" stroke="#166534" strokeWidth="1.5" />
              <rect x="20" y="64" width="12" height="9" rx="2" fill="#595959" />
            </svg>
            <div className="ind-empty-title">Ứng viên ứng tuyển sẽ hiển thị tại đây.</div>
            <p className="ind-empty-desc">
                {filterStatus !== 'ALL' || selectedJob !== 'ALL' || selectedCompany !== 'ALL' || searchKeyword
                ? 'Không có hồ sơ nào khớp với bộ lọc hiện tại.'
                : 'Khi ứng viên nộp CV vào các tin tuyển dụng của doanh nghiệp, hồ sơ sẽ tự động xuất hiện tại đây.'}
            </p>
            {(filterStatus !== 'ALL' || selectedJob !== 'ALL' || selectedCompany !== 'ALL' || searchKeyword) && (
              <button
                type="button"
                className="ind-btn ind-btn-outline"
                onClick={() => {
                  setFilterStatus('ALL');
                  setSelectedJob('ALL');
                  setSelectedCompany('ALL');
                  setSearchKeyword('');
                }}
              >
                Đặt lại bộ lọc
              </button>
            )}
          </div>
        ) : (
          <div className="figma-candidates-vertical-list">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 mb-1">
              <div className="d-flex align-items-center gap-3 flex-wrap">
                <label className="d-inline-flex align-items-center gap-2 mb-0 small fw-bold text-dark" style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    className="form-check-input mt-0"
                    checked={filtered.length > 0 && filtered.every((a) => selectedIds.includes(a.id))}
                    onChange={() => {
                      const fIds = filtered.map((a) => a.id);
                      const allSelected = fIds.length > 0 && fIds.every((id) => selectedIds.includes(id));
                      if (allSelected) {
                        setSelectedIds((prev) => prev.filter((id) => !fIds.includes(id)));
                      } else {
                        setSelectedIds((prev) => Array.from(new Set([...prev, ...fIds])));
                      }
                    }}
                  />
                  <span>Chọn tất cả ({filtered.length})</span>
                </label>
                {selectedIds.length > 0 && (
                  <div
                    className="d-inline-flex align-items-center gap-2 px-3 py-1 rounded border"
                    style={{ background: '#FFF7ED', borderColor: '#FDBA74' }}
                  >
                    <span className="small fw-semibold" style={{ color: '#9A3412' }}>
                      Đã tick {selectedIds.length} hồ sơ
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger d-inline-flex align-items-center gap-1 fw-semibold py-1 px-2.5"
                      style={{ fontSize: '12px', borderRadius: '4px' }}
                      disabled={deletingIds}
                      onClick={handleBulkDeleteApps}
                    >
                      <FaTrashAlt size={11} />
                      <span>{deletingIds ? 'Đang xóa...' : `Xóa đã chọn (${selectedIds.length})`}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-link text-secondary p-0 text-decoration-none"
                      style={{ fontSize: '12px' }}
                      onClick={() => setSelectedIds([])}
                    >
                      Bỏ chọn
                    </button>
                  </div>
                )}
              </div>
              <span className="small text-muted" style={{ fontSize: '12px' }}>
                Tick để xóa nhiều hồ sơ hoặc nhấn vào thanh để xem chi tiết
              </span>
            </div>

            {filtered.map((app) => {
              const candidate = app.candidate || {};
              const isExpanded = expandedIds.includes(app.id);
              const initials = getInitials(candidate.fullName);
              const avatarTheme = getAvatarTheme(app.id);

              let statusText = 'Chưa xem';
              let pillClass = 'figma-pill-pending';
              if (app.status === 'INTERVIEW') {
                statusText = 'Phỏng vấn';
                pillClass = 'figma-pill-interview';
              } else if (app.status === 'ACCEPTED') {
                statusText = 'Phù hợp';
                pillClass = 'figma-pill-accepted';
              } else if (app.status === 'REJECTED') {
                statusText = 'Không phù hợp';
                pillClass = 'figma-pill-rejected';
              }
              const isProcessedStatus = ['INTERVIEW', 'ACCEPTED', 'REJECTED'].includes(app.status);

              const appNote = candidateNotes[app.id] || '';

              return (
                <div
                  key={app.id}
                  className={`figma-candidate-card-vertical ${isExpanded ? 'is-expanded' : ''}`}
                  style={selectedIds.includes(app.id) ? { borderColor: '#EA580C', boxShadow: '0 0 0 1px #FDBA74' } : undefined}
                >
                  {/* Thanh ứng viên nằm ngang (Header Bar tóm tắt: Checkbox, Tên ngành apply, Mail, SĐT, Xem CV, Chi tiết) */}
                  <div
                    className="figma-candidate-summary-bar"
                    onClick={() => toggleExpand(app.id)}
                    role="button"
                    tabIndex={0}
                  >
                    {/* 0. Tick chọn xóa */}
                    <div
                      className="d-flex align-items-center justify-content-center flex-shrink-0 pe-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        className="form-check-input mt-0"
                        style={{ width: '17px', height: '17px', cursor: 'pointer' }}
                        checked={selectedIds.includes(app.id)}
                        onChange={() => handleToggleSelectApp(app.id)}
                        aria-label={`Chọn hồ sơ #${app.id} của ${candidate.fullName || 'ứng viên'}`}
                      />
                    </div>

                    {/* 1. Tên ngành apply & Tên ứng viên */}
                    <div className="figma-col-job min-w-0">
                      <div className="figma-job-badge-label">VỊ TRÍ ỨNG TUYỂN</div>
                      <h2 className="figma-job-apply-title text-truncate text-dark mb-1">
                        {app.jobTitle}
                      </h2>
                      <div className="figma-candidate-name-sub">
                        Ứng viên: <strong className="text-dark fw-bold">{candidate.fullName || 'Chưa cung cấp'}</strong>
                        {isAdmin && (
                          <>
                            {' · '}Công ty:{' '}
                            <strong style={{ color: '#c2410c' }}>{app.companyName || 'Chưa rõ'}</strong>
                          </>
                        )}
                      </div>
                    </div>

                    {/* 2. Mail (Email) */}
                    <div className="figma-col-contact-item d-none d-md-flex">
                      <span className="figma-contact-label">EMAIL ỨNG VIÊN</span>
                      <div className="d-flex align-items-center gap-2">
                        <FaEnvelope className="text-secondary opacity-75 flex-shrink-0 me-1" size={15} />
                        <a
                          href={`mailto:${candidate.email || ''}`}
                          className="figma-contact-value text-truncate"
                          style={{ maxWidth: '220px' }}
                          title={candidate.email || 'Chưa có email'}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <strong className="text-dark fw-semibold">{candidate.email || 'Chưa có email'}</strong>
                        </a>
                      </div>
                    </div>

                    {/* 3. Số điện thoại */}
                    <div className="figma-col-contact-item d-none d-lg-flex">
                      <span className="figma-contact-label">SỐ ĐIỆN THOẠI</span>
                      <div className="d-flex align-items-center gap-2">
                        <FaPhone className="text-secondary opacity-75 flex-shrink-0 me-1" size={14} />
                        <a
                          href={`tel:${candidate.phone || ''}`}
                          className="figma-contact-value"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <strong className="text-dark fw-bold">{candidate.phone || 'Chưa có SĐT'}</strong>
                        </a>
                      </div>
                    </div>

                    {/* 4. Xem CV & Chi tiết */}
                    <div
                      className="d-flex align-items-center gap-3 flex-shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="figma-btn-view-cv"
                        onClick={() =>
                          handleOpenCv(
                            candidate.cvUrl || app.cvUrl,
                            candidate.fullName,
                            app.jobTitle
                          )
                        }
                      >
                        <FaFilePdf className="text-danger flex-shrink-0 me-1.5" size={15} />
                        <span>Xem CV</span>
                      </button>

                      <button
                        type="button"
                        className={`figma-btn-expand ${isExpanded ? 'is-active' : ''}`}
                        onClick={() => toggleExpand(app.id)}
                      >
                        <span className="me-1">{isExpanded ? 'Thu gọn' : 'Chi tiết'}</span>
                        <FaChevronDown
                          size={12}
                          className="figma-chevron-icon"
                          style={{
                            transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
                            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                          }}
                        />
                      </button>
                    </div>
                  </div>

                  {/* TRANG MINI BÊN TRONG CỦA ỨNG VIÊN (Có hiệu ứng trượt mở/thu gọn mượt mà 60fps) */}
                  <div className={`figma-candidate-expandable-wrapper ${isExpanded ? 'is-open' : ''}`}>
                    <div className="figma-candidate-expandable-inner">
                      <div className="figma-candidate-mini-page">
                      {/* 1. Header Trang Mini: Avatar, Điểm AI, Trạng thái, Toolbar */}
                      <div className="figma-mini-toolbar">
                        <div className="d-flex align-items-center gap-3 flex-wrap">
                          <div
                            className="figma-avatar"
                            style={{
                              width: '46px',
                              height: '46px',
                              fontSize: '16px',
                              borderRadius: '2px',
                              background: avatarTheme.bg,
                              color: avatarTheme.color,
                            }}
                          >
                            {initials}
                          </div>

                          <div>
                            <div className="d-flex align-items-center gap-3 flex-wrap">
                              <h2 className="h5 fw-bold mb-0 text-dark" style={{ fontSize: '18px', letterSpacing: '-0.02em' }}>
                                <strong className="text-dark">{candidate.fullName || 'Ứng viên'}</strong>
                              </h2>
                              {app.aiScore && (
                                <div className={`figma-match-score-badge ms-1 ${app.aiScore >= 80 ? 'is-high' : ''}`}>
                                  <span className="figma-match-score-dot me-1" />
                                  <strong className="figma-match-score-val me-1">{app.aiScore}%</strong>
                                  <span className="figma-match-score-text">phù hợp</span>
                                </div>
                              )}
                              <span className={`figma-status-pill ${pillClass}`}>
                                {statusText}
                              </span>
                            </div>

                            <div className="d-flex align-items-center gap-2 mt-1 text-secondary" style={{ fontSize: '13px' }}>
                              <span>Mã hồ sơ: <strong className="text-dark">#{app.id}</strong></span>
                              <span>•</span>
                              <span className="d-inline-flex align-items-center">
                                <FaMapMarkerAlt size={12} className="opacity-75 me-1.5" />
                                {app.jobLocation || 'Việt Nam'}
                              </span>
                              <span>•</span>
                              <span className="d-inline-flex align-items-center">
                                <FaClock size={12} className="opacity-75 me-1.5" />
                                Nộp ngày: <strong className="text-dark ms-1">{formatShortDate(app.appliedAt)}</strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="d-flex align-items-center gap-3 flex-wrap">
                          <div className="d-flex align-items-center gap-2">
                            <span className="small text-muted fw-bold" style={{ fontSize: '13px' }}>
                              Đổi trạng thái:
                            </span>
                            <div className="figma-segmented-control" role="group">
                              <button
                                type="button"
                                className={`figma-segmented-btn ${
                                  app.status === 'PENDING' || app.status === 'VIEWED' || !app.status
                                    ? 'is-active-pending'
                                    : ''
                                }`}
                                disabled={isProcessedStatus || updatingStatusId === app.id}
                                title={isProcessedStatus ? 'Không thể chuyển ngược hồ sơ đã xử lý về Chưa xem' : 'Đánh dấu Chưa xem'}
                                style={isProcessedStatus ? { opacity: 0.45, cursor: 'not-allowed' } : undefined}
                                onClick={() => handleUpdateStatus(app.id, 'PENDING', 'Chưa xem')}
                              >
                                Chưa xem
                              </button>
                              <button
                                type="button"
                                className={`figma-segmented-btn ${
                                  app.status === 'INTERVIEW' ? 'is-active-interview' : ''
                                }`}
                                disabled={updatingStatusId === app.id || app.status === 'ACCEPTED' || app.status === 'REJECTED'}
                                title={
                                  app.status === 'ACCEPTED' || app.status === 'REJECTED'
                                    ? 'Hồ sơ đã có kết quả, không thể mời phỏng vấn lại'
                                    : 'Lên lịch & gửi thư mời phỏng vấn'
                                }
                                onClick={() => handleOpenInterviewModal(app)}
                              >
                                Phỏng vấn
                              </button>
                              <button
                                type="button"
                                className={`figma-segmented-btn ${
                                  app.status === 'ACCEPTED' ? 'is-active-accepted' : ''
                                }`}
                                disabled={updatingStatusId === app.id}
                                onClick={() => handleUpdateStatus(app.id, 'ACCEPTED', 'Phù hợp')}
                              >
                                Phù hợp
                              </button>
                              <button
                                type="button"
                                className={`figma-segmented-btn ${
                                  app.status === 'REJECTED' ? 'is-active-rejected' : ''
                                }`}
                                disabled={updatingStatusId === app.id}
                                onClick={() => handleUpdateStatus(app.id, 'REJECTED', 'Không phù hợp')}
                              >
                                Không phù hợp
                              </button>
                            </div>
                          </div>

                          <button
                            type="button"
                            className="figma-btn-primary py-2 px-3.5"
                            style={{
                              fontSize: '13px',
                              ...(app.status === 'ACCEPTED' || app.status === 'REJECTED'
                                ? { opacity: 0.45, cursor: 'not-allowed' }
                                : {}),
                            }}
                            disabled={app.status === 'ACCEPTED' || app.status === 'REJECTED'}
                            onClick={() => handleOpenInterviewModal(app)}
                          >
                            <FaCalendarAlt size={13} className="me-2" />{' '}
                            {app.status === 'INTERVIEW' && app.interviewAt ? 'Đổi lịch phỏng vấn' : 'Chuyển phỏng vấn'}
                          </button>

                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1 fw-semibold py-2 px-3"
                            style={{ fontSize: '13px', borderRadius: '4px' }}
                            disabled={deletingIds}
                            onClick={() => handleDeleteSingleApp(app)}
                            title="Xóa hồ sơ ứng tuyển này"
                          >
                            <FaTrashAlt size={12} />
                            <span>Xóa hồ sơ</span>
                          </button>

                          <button
                            type="button"
                            className="figma-btn-white py-2 px-3"
                            style={{ fontSize: '13px' }}
                            onClick={() => toggleExpand(app.id)}
                            title="Thu gọn trang chi tiết này"
                          >
                            <FaChevronUp size={12} className="me-1.5" /> Thu gọn
                          </button>
                        </div>
                      </div>

                      {/* 2. Mini Page Two-Column Content */}
                      <div className="row g-4">
                        {/* Cột trái: Tóm tắt & Kỹ năng & Lưu ý */}
                        <div className="col-12 col-xl-7">
                          {/* Lịch phỏng vấn đã gửi cho ứng viên */}
                          {app.interviewAt && (
                            <div className="figma-section-card mb-3" style={{ borderLeft: '3px solid #ea580c' }}>
                              <div className="d-flex align-items-center justify-content-between mb-2">
                                <h2 className="figma-section-title mb-0">Lịch phỏng vấn đã gửi</h2>
                                <span className="figma-section-badge">
                                  {app.interviewType === 'OFFLINE' ? 'Trực tiếp' : 'Online'}
                                </span>
                              </div>
                              <div className="small" style={{ lineHeight: 1.7 }}>
                                <div>
                                  <FaClock size={12} className="me-2 opacity-75" />
                                  <strong className="text-dark">{formatInterviewTime(app.interviewAt)}</strong>
                                </div>
                                <div className="text-truncate">
                                  <FaMapMarkerAlt size={12} className="me-2 opacity-75" />
                                  {app.interviewType === 'OFFLINE' ? (
                                    <span className="text-dark">{app.interviewLocation}</span>
                                  ) : (
                                    <a href={app.interviewLocation} target="_blank" rel="noopener noreferrer">
                                      {app.interviewLocation}
                                    </a>
                                  )}
                                </div>
                                {app.interviewMessage && (
                                  <div className="text-secondary fst-italic mt-1">“{app.interviewMessage}”</div>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Tóm tắt hồ sơ */}
                          <div className="figma-section-card mb-3">
                            <div className="d-flex align-items-center justify-content-between mb-2">
                              <h2 className="figma-section-title mb-0">Tóm tắt hồ sơ ứng viên</h2>
                              <span className="figma-section-badge">Giới thiệu</span>
                            </div>
                            <p className="figma-summary-text mb-0">
                              {app.coverLetter ||
                                app.aiReview?.summary ||
                                'Ứng viên sở hữu nền tảng kiến thức vững chắc và các kỹ năng chuyên môn phù hợp cao với yêu cầu vị trí công việc.'}
                            </p>
                          </div>

                          {/* Kỹ năng & Điểm nổi bật */}
                          <div className="figma-section-card mb-3">
                            <div className="d-flex align-items-center justify-content-between mb-3">
                              <h2 className="figma-section-title mb-0">Kỹ năng & Điểm nổi bật</h2>
                              <span className="figma-section-badge">Đánh giá CV</span>
                            </div>
                            <div className="d-flex flex-column gap-2.5">
                              {(app.aiReview?.strengths?.length > 0
                                ? app.aiReview.strengths
                                : ['Có nền tảng chuyên môn vững vàng', 'Thành thạo các công cụ và quy trình làm việc']
                              ).map((str, idx) => (
                                <div key={idx} className="figma-strength-row">
                                  <FaCheckCircle className="figma-check-icon flex-shrink-0 me-2.5" size={16} />
                                  <span className="figma-strength-text">{str}</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Điểm cần lưu ý */}
                          {app.aiReview?.weaknesses?.length > 0 && (
                            <div className="figma-notice-card mb-3">
                              <div className="d-flex align-items-center gap-2 mb-2">
                                <span className="badge bg-warning text-dark px-2 py-0.5" style={{ fontSize: '11px' }}>
                                  Lưu ý
                                </span>
                                <h2 className="figma-section-title mb-0" style={{ color: '#b45309' }}>
                                  Điểm cần phỏng vấn & trao đổi thêm
                                </h2>
                              </div>
                              <ul className="figma-notice-list mb-0">
                                {app.aiReview.weaknesses.map((w, idx) => (
                                  <li key={idx}>{w}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Nút Chấm điểm AI nếu chưa có */}
                          {!app.aiReview && (
                            <div className="p-3 rounded-3 border bg-white d-flex align-items-center justify-content-between">
                              <span className="small text-muted">Chưa chạy phân tích AI cho ứng viên này.</span>
                              <button
                                type="button"
                                className="figma-btn-primary py-1 px-3"
                                style={{ fontSize: '12px' }}
                                onClick={() => handleAiReview(app.id)}
                                disabled={reviewingId === app.id}
                              >
                                {reviewingId === app.id ? <Spinner size="sm" /> : 'Chấm điểm AI'}
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Cột phải: Thông tin nhanh & Liên hệ & Ghi chú */}
                        <div className="col-12 col-xl-5">
                          {/* Box 1: Thông tin nhanh */}
                          <div className="figma-info-box mb-3 bg-white">
                            <h3 className="figma-box-heading">Thông tin hồ sơ</h3>
                            <dl className="figma-info-field mb-0">
                              <div>
                                <dt>Vị trí ứng tuyển</dt>
                                <dd className="d-flex align-items-center">
                                  <FaBriefcase size={13} className="text-muted flex-shrink-0 me-2" />
                                  <strong className="text-dark">{app.jobTitle}</strong>
                                </dd>
                              </div>
                              <div>
                                <dt>Mã hồ sơ & Địa điểm</dt>
                                <dd>#{app.id} • {app.jobLocation || 'Việt Nam'}</dd>
                              </div>
                              <div>
                                <dt>Thời gian nộp đơn</dt>
                                <dd><strong className="text-dark">{formatShortDate(app.appliedAt)}</strong></dd>
                              </div>
                              <div>
                                <dt>Trạng thái xét duyệt</dt>
                                <dd>
                                  <span className={`figma-status-pill ${pillClass}`}>
                                    {statusText}
                                  </span>
                                </dd>
                              </div>
                            </dl>
                          </div>

                          {/* Box 2: Liên hệ trực tiếp */}
                          <div className="figma-info-box mb-3 bg-white">
                            <h3 className="figma-box-heading">Liên hệ trực tiếp</h3>
                            <div className="d-flex flex-column gap-3 text-secondary" style={{ fontSize: '14px' }}>
                              <div className="d-flex align-items-center gap-3">
                                <div
                                  className="d-flex align-items-center justify-content-center rounded-circle bg-light border flex-shrink-0"
                                  style={{ width: '36px', height: '36px' }}
                                >
                                  <FaEnvelope size={15} className="text-secondary opacity-75" />
                                </div>
                                <div className="min-w-0">
                                  <span className="text-muted small d-block" style={{ fontSize: '11.5px', marginBottom: '2px' }}>
                                    Email ứng viên
                                  </span>
                                  <a
                                    href={`mailto:${candidate.email || ''}`}
                                    className="text-break fw-bold text-dark text-decoration-none"
                                  >
                                    {candidate.email || 'Chưa cung cấp'}
                                  </a>
                                </div>
                              </div>

                              <div className="d-flex align-items-center gap-3">
                                <div
                                  className="d-flex align-items-center justify-content-center rounded-circle bg-light border flex-shrink-0"
                                  style={{ width: '36px', height: '36px' }}
                                >
                                  <FaPhone size={14} className="text-secondary opacity-75" />
                                </div>
                                <div className="min-w-0">
                                  <span className="text-muted small d-block" style={{ fontSize: '11.5px', marginBottom: '2px' }}>
                                    Số điện thoại
                                  </span>
                                  <a
                                    href={`tel:${candidate.phone || ''}`}
                                    className="fw-bold text-dark text-decoration-none"
                                  >
                                    {candidate.phone || 'Chưa cung cấp'}
                                  </a>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Box 3: Ghi chú nội bộ */}
                          <div className="figma-info-box bg-white">
                            <div className="d-flex align-items-center justify-content-between mb-2">
                              <h3 className="figma-box-heading mb-0">Ghi chú nội bộ</h3>
                              <span className="badge bg-light text-secondary border px-2 py-0.5" style={{ fontSize: '11px' }}>
                                Lưu trên máy chủ
                              </span>
                            </div>
                            <textarea
                              className="form-control border p-2.5 text-dark"
                              style={{ fontSize: '13.5px', resize: 'none', borderRadius: '2px', lineHeight: '1.5' }}
                              rows={3}
                              placeholder="Thêm nhận xét, ghi chú nội bộ cho ứng viên này..."
                              value={appNote}
                              onChange={(e) =>
                                setCandidateNotes({
                                  ...candidateNotes,
                                  [app.id]: e.target.value,
                                })
                              }
                            />
                            <div className="d-flex justify-content-between align-items-center mt-2.5 pt-2 border-top">
                              <span className="text-muted" style={{ fontSize: '12px' }}>
                                Tự động đồng bộ backend
                              </span>
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-dark fw-bold px-3 py-1"
                                style={{ fontSize: '12.5px', borderRadius: '2px' }}
                                onClick={() => handleSaveNote(app.id)}
                                disabled={savingNoteId === app.id}
                              >
                                {savingNoteId === app.id ? (
                                  <>
                                    <Spinner size="sm" className="me-1.5" />
                                    <span>Đang lưu...</span>
                                  </>
                                ) : (
                                  'Lưu ghi chú'
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        )}
      </div>

      {/* Modal xem CV trực tuyến tiện lợi */}
      <Modal
        show={cvModal.show}
        onHide={closeCvModal}
        size="lg"
        centered
      >
        <Modal.Header closeButton className="pb-2">
          <div>
            <Modal.Title className="h6 fw-bold mb-0 text-dark">Hồ sơ ứng viên: {cvModal.name}</Modal.Title>
            <small className="text-muted">{cvModal.jobTitle}</small>
          </div>
        </Modal.Header>
        <Modal.Body className="p-0 bg-light" style={{ height: 'min(66vh, 560px)', overflow: 'hidden' }}>
          {cvModal.loading ? (
            <div className="d-flex flex-column align-items-center justify-content-center h-100 text-muted gap-2">
              <Spinner size="md" />
              <span className="small">Đang tải file CV ứng viên...</span>
            </div>
          ) : cvModal.error ? (
            <div className="d-flex flex-column align-items-center justify-content-center h-100 text-center p-4 gap-3">
              <FaFilePdf size={42} className="text-danger opacity-50" />
              <div>
                <div className="fw-semibold text-dark mb-1">Không thể hiển thị file CV</div>
                <p className="text-muted small mb-0" style={{ maxWidth: '420px' }}>
                  {cvModal.error}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-brand-soft btn-sm"
                onClick={() => loadCvIntoModal('/files/cv_sample.pdf', cvModal.name, cvModal.jobTitle)}
              >
                Xem CV mẫu minh họa
              </button>
            </div>
          ) : cvModal.blobUrl && cvModal.isImage ? (
            <div className="d-flex align-items-center justify-content-center h-100 p-3 overflow-auto bg-dark bg-opacity-10">
              <img
                src={cvModal.blobUrl}
                alt={`CV-${cvModal.name}`}
                style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
              />
            </div>
          ) : cvModal.blobUrl && cvModal.isPdfOrImage ? (
            <iframe
              src={cvModal.blobUrl}
              title={`CV-${cvModal.name}`}
              width="100%"
              height="100%"
              style={{ border: 'none' }}
            />
          ) : cvModal.blobUrl ? (
            <div className="d-flex flex-column align-items-center justify-content-center h-100 text-center p-4 gap-3">
              <FaFilePdf size={42} style={{ color: '#ea580c' }} />
              <div>
                <div className="fw-semibold text-dark mb-1">File CV định dạng Word (.doc / .docx)</div>
                <p className="text-muted small mb-0">
                  Trình duyệt không hỗ trợ xem trực tiếp file Word trong khung. Vui lòng tải file về máy để xem.
                </p>
              </div>
              <a href={cvModal.blobUrl} download={`CV_${cvModal.name}`} className="btn btn-brand btn-sm">
                <FaDownload className="me-1" /> Tải file CV về máy
              </a>
            </div>
          ) : (
            <div className="d-flex align-items-center justify-content-center h-100 text-muted">
              Không tìm thấy file CV đính kèm
            </div>
          )}
        </Modal.Body>
        <Modal.Footer className="py-2 d-flex justify-content-between">
          <span className="small text-muted">Tự động xem trước định dạng PDF / Ảnh</span>
          <div className="d-flex gap-2">
            <a
              href={cvModal.blobUrl || cvModal.url}
              target="_blank"
              rel="noreferrer"
              className="figma-btn-white py-1 px-2.5"
            >
              <FaExternalLinkAlt size={11} /> Mở tab mới
            </a>
            <a
              href={cvModal.blobUrl || cvModal.url}
              download
              className="figma-btn-primary py-1 px-2.5"
            >
              <FaDownload size={11} /> Tải file về máy
            </a>
          </div>
        </Modal.Footer>
      </Modal>

      {/* Modal Lên lịch phỏng vấn & Gửi phản hồi trực tiếp cho ứng viên */}
      <Modal
        show={interviewModal.show}
        onHide={() => setInterviewModal({ ...interviewModal, show: false })}
        centered
      >
        <form onSubmit={handleSendInterview}>
          <Modal.Header closeButton>
            <Modal.Title className="h6 fw-bold mb-0">
              Mời phỏng vấn: {interviewModal.app?.candidate?.fullName || 'Ứng viên'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="small">
            <div className="mb-2 text-muted">
              Vị trí tuyển dụng: <strong className="text-dark">{interviewModal.app?.jobTitle}</strong>
            </div>

            <div className="row g-2 mb-3">
              <div className="col-6">
                <label className="form-label fw-semibold mb-1">Ngày phỏng vấn:</label>
                <input
                  type="date"
                  className="form-control form-control-sm"
                  style={{ borderRadius: '6px' }}
                  required
                  min={toLocalDateInput(new Date())}
                  value={interviewModal.interviewDate}
                  onChange={(e) =>
                    setInterviewModal({ ...interviewModal, interviewDate: e.target.value })
                  }
                />
              </div>
              <div className="col-6">
                <label className="form-label fw-semibold mb-1">Giờ phỏng vấn:</label>
                <input
                  type="time"
                  className="form-control form-control-sm"
                  style={{ borderRadius: '6px' }}
                  required
                  value={interviewModal.interviewTime}
                  onChange={(e) =>
                    setInterviewModal({ ...interviewModal, interviewTime: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="form-label fw-semibold mb-1">Hình thức phỏng vấn:</label>
              <div className="d-flex gap-3">
                <label className="d-flex align-items-center gap-1 cursor-pointer">
                  <input
                    type="radio"
                    name="interviewType"
                    checked={interviewModal.type === 'ONLINE'}
                    onChange={() => setInterviewModal({ ...interviewModal, type: 'ONLINE' })}
                  />
                  <span>Online (Google Meet / Zoom)</span>
                </label>
                <label className="d-flex align-items-center gap-1 cursor-pointer">
                  <input
                    type="radio"
                    name="interviewType"
                    checked={interviewModal.type === 'OFFLINE'}
                    onChange={() => setInterviewModal({ ...interviewModal, type: 'OFFLINE' })}
                  />
                  <span>Trực tiếp tại văn phòng</span>
                </label>
              </div>
            </div>

            {interviewModal.type === 'ONLINE' && (
              <div className="mb-3">
                <label className="form-label fw-semibold mb-1">Đường link phòng họp trực tuyến:</label>
                <input
                  type="url"
                  className="form-control form-control-sm"
                  style={{ borderRadius: '6px' }}
                  required
                  value={interviewModal.meetingLink}
                  onChange={(e) =>
                    setInterviewModal({ ...interviewModal, meetingLink: e.target.value })
                  }
                />
              </div>
            )}

            {interviewModal.type === 'OFFLINE' && (
              <div className="mb-3">
                <label className="form-label fw-semibold mb-1">Địa chỉ phỏng vấn trực tiếp:</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  style={{ borderRadius: '6px' }}
                  required
                  minLength={5}
                  maxLength={500}
                  placeholder="VD: Tầng 5, 17 Duy Tân, Cầu Giấy, Hà Nội"
                  value={interviewModal.address}
                  onChange={(e) =>
                    setInterviewModal({ ...interviewModal, address: e.target.value })
                  }
                />
              </div>
            )}

            <div className="mb-2">
              <label className="form-label fw-semibold mb-1">Lời nhắn gửi kèm ứng viên:</label>
              <textarea
                rows={3}
                className="form-control form-control-sm"
                style={{ borderRadius: '6px' }}
                value={interviewModal.message}
                onChange={(e) =>
                  setInterviewModal({ ...interviewModal, message: e.target.value })
                }
              />
            </div>
          </Modal.Body>
          <Modal.Footer className="py-2">
            <button
              type="button"
              className="figma-btn-white py-1 px-3"
              onClick={() => setInterviewModal({ ...interviewModal, show: false })}
            >
              Hủy
            </button>
            <button
              type="submit"
              className="figma-btn-primary py-1 px-3"
              disabled={sendingInterview}
            >
              {sendingInterview ? (
                <Spinner size="sm" />
              ) : (
                <FaCheck size={11} className="me-1" />
              )}{' '}
              {interviewModal.app?.status === 'INTERVIEW' && interviewModal.app?.interviewAt
                ? 'Cập nhật lịch & Báo ứng viên'
                : 'Xác nhận duyệt & Gửi thư mời'}
            </button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* Modal chi tiết đánh giá tiêu chí */}
      <AiReviewModal
        show={!!selectedReview}
        onHide={() => setSelectedReview(null)}
        review={selectedReview}
        candidateName={selectedReview?.candidateName}
      />
    </div>
  );
}