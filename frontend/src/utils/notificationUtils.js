// Tiện ích hiển thị Trung tâm thông báo: chuẩn hóa thời gian + tách nội dung thành dữ liệu có cấu trúc cho mọi vai trò

// Backend luôn chạy múi giờ Asia/Ho_Chi_Minh (+07:00) -> chuỗi LocalDateTime không có offset là giờ Việt Nam (+07:00)
export function parseServerDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const s = String(value).trim();
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(s);
  const d = new Date(hasZone || !s.includes('T') ? s : `${s}+07:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatRelativeTime(value) {
  const d = parseServerDate(value);
  if (!d) return 'Gần đây';
  const diffMins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMins < 1) return 'Vừa xong';
  if (diffMins < 60) return `${diffMins} phút trước`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} ngày trước`;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function formatFullDateTime(value) {
  const d = parseServerDate(value);
  if (!d) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

// Nhóm theo mốc thời gian: Hôm nay / Hôm qua / Tuần này / Trước đó
export function dayGroupLabel(value) {
  const d = parseServerDate(value);
  if (!d) return 'Trước đó';
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const t = d.getTime();
  if (t >= start.getTime()) return 'Hôm nay';
  if (t >= start.getTime() - 86400000) return 'Hôm qua';
  if (t >= start.getTime() - 7 * 86400000) return 'Tuần này';
  return 'Trước đó';
}

function normalizeDate(raw) {
  if (!raw) return '';
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : raw;
}

/**
 * Tách nội dung thông báo thành cấu trúc chuẩn:
 * kind: INTERVIEW | NEW_APPLICANT | ACCEPTED | REJECTED | VIEWED | APPLIED |
 *       JOB_APPROVED | JOB_REJECTED | JOB_MODERATION | AI | SYSTEM
 * title, jobTitle, applicantName, reason, interview { time, date, mode, link, address }, message, text
 */
export function parseNotification(content = '') {
  const text = String(content || '').trim();
  const lower = text.toLowerCase();

  const jobMatch = text.match(/"([^"]+)"/);
  const jobTitle = jobMatch ? jobMatch[1] : '';

  const msgMatch = text.match(/Lời nhắn:\s*"([\s\S]*?)"\s*\.?\s*$/);
  const message = msgMatch ? msgMatch[1].trim() : '';

  const applicantMatch = text.match(/^Ứng viên\s+(.+?)\s+vừa nộp hồ sơ/i);
  const applicantName = applicantMatch ? applicantMatch[1].trim() : '';

  const reasonMatch = text.match(/Lý do:\s*(.+?)(?:\.\s*Bạn có thể|$)/i);
  const reason = reasonMatch ? reasonMatch[1].trim() : '';

  let kind = 'SYSTEM';
  if (lower.includes('phỏng vấn')) {
    kind = 'INTERVIEW';
  } else if (applicantName || lower.includes('vừa nộp hồ sơ ứng tuyển')) {
    kind = 'NEW_APPLICANT';
  } else if (lower.includes('tin tuyển dụng')) {
    if (lower.includes('phê duyệt')) kind = 'JOB_APPROVED';
    else if (lower.includes('từ chối')) kind = 'JOB_REJECTED';
    else kind = 'JOB_MODERATION';
  } else if (lower.includes('chưa phù hợp') || lower.includes('từ chối')) {
    kind = 'REJECTED';
  } else if (lower.includes('chấp nhận') || lower.includes('trúng tuyển')) {
    kind = 'ACCEPTED';
  } else if (lower.includes('nhà tuyển dụng xem') || lower.includes('trạng thái đã xem')) {
    kind = 'VIEWED';
  } else if (lower.includes('gửi thành công') || lower.includes('ứng tuyển')) {
    kind = 'APPLIED';
  } else if (/\bai\b/i.test(text) || lower.includes('chấm điểm')) {
    kind = 'AI';
  }

  let interview = null;
  if (kind === 'INTERVIEW') {
    const tm = text.match(/(?:Thời gian|Lịch phỏng vấn):\s*(\d{1,2}:\d{2})\s*ngày\s*([\d/-]+)/i);
    const linkMatch = text.match(/https?:\/\/[^\s)"]+/i);
    const link = linkMatch ? linkMatch[0].replace(/[.,;]+$/, '') : '';
    const addrMatch = text.match(/Trực tiếp tại\s*:?\s*(.+?)(?:\.\s*Lời nhắn|\)|\.?\s*$)/i);
    const isOffline = /trực tiếp/i.test(text) && !link;
    if (tm || link || addrMatch) {
      interview = {
        time: tm ? tm[1] : '',
        date: tm ? normalizeDate(tm[2]) : '',
        mode: isOffline ? 'OFFLINE' : 'ONLINE',
        link,
        address: isOffline && addrMatch ? addrMatch[1].trim() : '',
      };
    }
  }

  const titles = {
    INTERVIEW: lower.includes('đã được cập nhật')
      ? 'Lịch phỏng vấn đã thay đổi'
      : interview
      ? 'Lời mời phỏng vấn'
      : 'Hồ sơ được mời phỏng vấn',
    NEW_APPLICANT: 'Ứng viên mới nộp hồ sơ',
    ACCEPTED: 'Hồ sơ được chấp nhận',
    REJECTED: 'Hồ sơ chưa phù hợp lần này',
    VIEWED: 'Nhà tuyển dụng đã xem hồ sơ',
    APPLIED: 'Nộp hồ sơ thành công',
    JOB_APPROVED: 'Tin tuyển dụng đã được duyệt',
    JOB_REJECTED: 'Tin tuyển dụng bị từ chối',
    JOB_MODERATION: 'Cập nhật trạng thái tin đăng',
    AI: 'Trợ lý AI JobNest',
    SYSTEM: 'Thông báo hệ thống',
  };

  return {
    kind,
    title: titles[kind],
    jobTitle,
    applicantName,
    reason,
    interview,
    message,
    text,
  };
}

export function getNotificationActionLink(parsed, userRole = 'CANDIDATE') {
  const role = String(userRole || 'CANDIDATE').toUpperCase();
  if (!parsed) return null;
  if (parsed.kind === 'NEW_APPLICANT') {
    return { to: '/employer/applications', label: 'Xem hồ sơ ứng viên' };
  }
  if (parsed.kind === 'JOB_APPROVED' || parsed.kind === 'JOB_REJECTED' || parsed.kind === 'JOB_MODERATION') {
    return { to: '/employer/jobs', label: parsed.kind === 'JOB_REJECTED' ? 'Chỉnh sửa tin đăng' : 'Quản lý tin đăng' };
  }
  if (['INTERVIEW', 'ACCEPTED', 'REJECTED', 'VIEWED', 'APPLIED'].includes(parsed.kind)) {
    if (role === 'EMPLOYER') {
      return { to: '/employer/applications', label: 'Xem hồ sơ' };
    }
    return { to: '/candidate/applied-jobs', label: 'Xem hồ sơ đã nộp' };
  }
  return null;
}

export function emitNotificationsSync(list) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('jn:notifications-updated', { detail: list }));
  }
}
