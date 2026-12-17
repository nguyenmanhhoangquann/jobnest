import mockCompanies from '../mock/companies.js';

const BACKEND_ORIGIN = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? 'https://jobnest-backend-8n3w.onrender.com/api'
    : 'http://localhost:8080/api')
).replace(/\/api\/?$/, '');

const normalizeText = (value) =>
  String(value || '')
    .normalize('NFC')
    .trim()
    .toLowerCase();

const MOCK_LOGO_BY_NAME = new Map();
const MOCK_LOGO_BY_SHORT_NAME = new Map();

for (const item of mockCompanies) {
  if (!item?.logo) continue;
  const fullKey = normalizeText(item.name);
  if (fullKey && !MOCK_LOGO_BY_NAME.has(fullKey)) {
    MOCK_LOGO_BY_NAME.set(fullKey, item.logo);
  }
  const shortKey = normalizeText(item.shortName);
  if (shortKey && !MOCK_LOGO_BY_SHORT_NAME.has(shortKey)) {
    MOCK_LOGO_BY_SHORT_NAME.set(shortKey, item.logo);
  }
}

const KEYWORD_LOGO_RULES = [
  [/valorant/i, '/images/companies/valorant-real.png'],
  [/viettel/i, '/images/companies/viettel.svg?v=2'],
  [/toshiba/i, '/images/companies/toshiba.png'],
  [/vinamilk|sữa việt nam|sua viet nam/i, '/images/companies/vinamilk-real.png'],
  [/\bmisa\b/i, '/images/companies/misa-real.png'],
  [/vinhomes|vingroup/i, '/images/companies/vinhomes-real.png'],
  [/hòa phát|hoa phat/i, '/images/companies/hoaphat-real.png'],
  [/\bssi\b/i, '/images/companies/ssi-real.jpg'],
  [/\bmsb\b/i, '/images/companies/msb-real.png'],
  [/sunhouse/i, '/images/companies/sunhouse-real.jpg'],
  [/novaland/i, '/images/companies/novaland-real.png'],
  [/concentrix/i, '/images/companies/concentrix-real.jpg'],
  [/bcons/i, '/images/companies/bcons-real.jpg'],
  [/nhân hòa|nhan hoa/i, '/images/companies/nhanhoa-real.jpg'],
  [/crossing/i, '/images/companies/crossing-real.png'],
  [/\bbbq\b/i, '/images/companies/bbq-real.png'],
  [/bao lành|bao lanh/i, '/images/companies/baolanh-real.png'],
  [/cd media/i, '/images/companies/cdmedia-real.jpg'],
  [/giấy cp|giay cp/i, '/images/companies/giaycp-real.png'],
  [/tây sg|tay sg/i, '/images/companies/taysg-real.jpg'],
  [/premier property/i, '/images/companies/premierproperty-real.png'],
  [/hoa việt hưng|hoa viet hung/i, '/images/companies/hoaviethung-real.png'],
  [/việt tín|viet tin/i, '/images/companies/viettin-real.png'],
  [/tự động hóa adi|tu dong hoa adi/i, '/images/companies/adi-real.png'],
  [/máy tính việt nam|may tinh viet nam|vinacal/i, '/images/companies/vcti-real.png'],
];

/**
 * Chuẩn hóa URL logo doanh nghiệp từ mọi nguồn dữ liệu (API, mock, job card, admin),
 * đảm bảo ưu tiên logo upload tùy chỉnh, sửa lỗi nhầm Viettel/MB Bank và thay thế
 * các SVG placeholder cũ bằng logo thật chính thức.
 */
export const resolveCompanyLogo = (companyOrJob) => {
  const comp =
    companyOrJob?.company && typeof companyOrJob.company === 'object'
      ? companyOrJob.company
      : companyOrJob;
  const name = normalizeText(
    comp?.name || companyOrJob?.companyName || comp?.companyName || comp?.shortName
  );
  const shortName = normalizeText(comp?.shortName);
  const rawUrl = String(
    comp?.logoUrl || comp?.logo || companyOrJob?.logoUrl || companyOrJob?.logo || ''
  ).trim();

  if (rawUrl && (rawUrl.startsWith('/api/companies/') || rawUrl.startsWith('/files/'))) {
    return `${BACKEND_ORIGIN}${rawUrl}`;
  }
  if (
    rawUrl &&
    (rawUrl.startsWith('data:image/') || rawUrl.startsWith('http://') || rawUrl.startsWith('https://'))
  ) {
    return rawUrl;
  }

  // Luôn kiểm tra Viettel trước MB/quân đội vì tên đầy đủ của Viettel có chứa "QUÂN ĐỘI"
  if (name.includes('viettel')) {
    return '/images/companies/viettel.svg?v=3';
  }
  if (
    name.includes('(mb)') ||
    name.includes('mb bank') ||
    name.includes('ngân hàng thương mại cổ phần quân đội') ||
    name.includes('quân đội')
  ) {
    return '/images/companies/mb-bank.png';
  }
  if (name.includes('vinamilk') || name.includes('sữa việt nam') || name.includes('sua viet nam')) {
    return '/images/companies/vinamilk-real.png';
  }
  if (name.includes('fpt') && !name.includes('valorant') && !name.includes('hoàng quân')) {
    return '/images/companies/fpt.png';
  }
  if (/\bvib\b/.test(name) || name.includes('quốc tế (vib)') || name.includes('ngân hàng quốc tế')) {
    return '/images/companies/vib.png';
  }

  const exactMatch =
    MOCK_LOGO_BY_NAME.get(name) ||
    (shortName ? MOCK_LOGO_BY_SHORT_NAME.get(shortName) : null);
  if (exactMatch) {
    return exactMatch.endsWith('.svg') && !exactMatch.includes('?')
      ? `${exactMatch}?v=2`
      : exactMatch;
  }

  for (const [pattern, logoPath] of KEYWORD_LOGO_RULES) {
    if (pattern.test(name)) {
      return logoPath;
    }
  }

  if (
    rawUrl &&
    !name.includes('fpt') &&
    (rawUrl.startsWith('/images/companies/fpt.svg') || rawUrl.startsWith('/images/companies/fpt.png'))
  ) {
    return '';
  }

  if (rawUrl && rawUrl.startsWith('/images/companies/') && rawUrl.endsWith('.svg') && !rawUrl.includes('?')) {
    return `${rawUrl}?v=2`;
  }

  return rawUrl;
};
