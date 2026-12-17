const CP1252_MAP = {
  0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85,
  0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A,
  0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92,
  0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97,
  0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
  0x017E: 0x9E, 0x0178: 0x9F,
};

export function fixMojibake(str) {
  if (!str || typeof str !== 'string') return str;
  // Fast check: string must contain typical Vietnamese mojibake markers
  if (!/[ÃÂÁÉÍÓÚáàảãạâầấẩẫậăằắẳẵặđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i.test(str)) {
    return str;
  }
  try {
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if (code in CP1252_MAP) {
        bytes.push(CP1252_MAP[code]);
      } else if (code <= 0xFF) {
        bytes.push(code);
      } else {
        return str;
      }
    }
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes));
    return decoded;
  } catch {
    return str;
  }
}

export function sanitizeApplication(app) {
  if (!app || typeof app !== 'object') return app;
  const copy = { ...app };
  if (copy.coverLetter) copy.coverLetter = fixMojibake(copy.coverLetter);
  if (copy.jobTitle) copy.jobTitle = fixMojibake(copy.jobTitle);
  if (copy.candidate) {
    copy.candidate = {
      ...copy.candidate,
      fullName: fixMojibake(copy.candidate.fullName),
    };
  }
  if (copy.aiReview) {
    copy.aiReview = {
      ...copy.aiReview,
      summary: fixMojibake(copy.aiReview.summary),
      strengths: Array.isArray(copy.aiReview.strengths)
        ? copy.aiReview.strengths.map(fixMojibake)
        : copy.aiReview.strengths,
      weaknesses: Array.isArray(copy.aiReview.weaknesses)
        ? copy.aiReview.weaknesses.map(fixMojibake)
        : copy.aiReview.weaknesses,
    };
  }
  return copy;
}

const VI_WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

// Định dạng thời gian phỏng vấn: "09:30 · Thứ Sáu, 19/12/2026"
export function formatInterviewTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())} · ${VI_WEEKDAYS[d.getDay()]}, ${pad(d.getDate())}/${pad(
    d.getMonth() + 1
  )}/${d.getFullYear()}`;
}

// Ngày theo giờ máy người dùng dạng yyyy-MM-dd (tránh lệch ngày do toISOString dùng UTC)
export function toLocalDateInput(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
