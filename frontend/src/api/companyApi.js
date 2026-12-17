import axiosClient from './axiosClient.js';
import mockCompanies from '../mock/companies.js';
import { resolveCompanyLogo } from '../utils/companyLogo.js';

const USE_MOCK = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_MOCK) !== 'false';
const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? 'https://jobnest-backend-8n3w.onrender.com/api'
    : 'http://localhost:8080/api');

const normalizeCompany = (company) => {
  if (!company || typeof company !== 'object') return company;
  const companyName = String(company.name || '').normalize('NFC').trim().toLowerCase();
  const fixture = mockCompanies.find(
    (item) => String(item.name || '').normalize('NFC').trim().toLowerCase() === companyName
  );
  const updatedCompany = { ...company };

  const backendOrigin = API_BASE.replace(/\/api\/?$/, '');
  const savedCover = company.cover;
  if (
    typeof savedCover === 'string' &&
    (savedCover.startsWith('/files/company-covers/') || savedCover.startsWith('/api/companies/'))
  ) {
    updatedCompany.cover = `${backendOrigin}${savedCover}`;
  } else if (!updatedCompany.cover && fixture?.cover) {
    updatedCompany.cover = fixture.cover;
  }

  const resolvedLogo = resolveCompanyLogo(updatedCompany);
  if (resolvedLogo) {
    updatedCompany.logo = resolvedLogo;
    updatedCompany.logoUrl = resolvedLogo;
  } else if (
    updatedCompany.logo &&
    !companyName.includes('fpt') &&
    (updatedCompany.logo.startsWith('/images/companies/fpt.svg') ||
      updatedCompany.logo.startsWith('/images/companies/fpt.png'))
  ) {
    updatedCompany.logo = '';
    updatedCompany.logoUrl = '';
  }

  return updatedCompany;
};

const LIVE_SNAPSHOT_KEY = 'jn_companies_live_snapshot_v4';
const LIVE_SNAPSHOT_TTL_MS = 10 * 60 * 1000; // 10 phút

const compactForSnapshot = (c) => {
  if (!c) return c;
  const coverOk =
    typeof c.cover === 'string' && (!c.cover.startsWith('data:image/') || c.cover.length < 40000);
  const logoStr = c.logo || c.logoUrl || '';
  const logoOk =
    typeof logoStr === 'string' && (!logoStr.startsWith('data:image/') || logoStr.length < 40000);
  return {
    id: c.id,
    name: c.name,
    shortName: c.shortName,
    slug: c.slug,
    industry: c.industry,
    logo: logoOk ? logoStr : '',
    logoUrl: logoOk ? logoStr : '',
    cover: coverOk ? c.cover : '',
    location: c.location,
    size: c.size,
    website: c.website,
    verified: c.verified,
    status: c.status,
    description: c.description,
    headline: c.headline,
    subHeadline: c.subHeadline,
    workModel: c.workModel,
    techStack: c.techStack,
    skills: c.skills,
    jobs: Array.isArray(c.jobs) ? c.jobs : [],
  };
};

const readLiveSnapshot = () => {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(LIVE_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Array.isArray(parsed.items) &&
      parsed.items.length > 0 &&
      Date.now() - Number(parsed.savedAt || 0) < LIVE_SNAPSHOT_TTL_MS
    ) {
      return parsed.items;
    }
  } catch {}
  return null;
};

const writeLiveSnapshot = (items) => {
  if (!Array.isArray(items) || items.length === 0) return;
  try {
    if (typeof sessionStorage === 'undefined') return;
    const compact = items.map(compactForSnapshot);
    sessionStorage.setItem(
      LIVE_SNAPSHOT_KEY,
      JSON.stringify({ savedAt: Date.now(), items: compact })
    );
  } catch {
    try {
      sessionStorage.removeItem(LIVE_SNAPSHOT_KEY);
    } catch {}
  }
};

let companiesMemoryCache = null;
let companiesMemoryCacheAt = 0;
let companiesInFlight = null;
const MEMORY_CACHE_TTL_MS = 180000;

const companyApi = {
  invalidateCache: () => {
    companiesMemoryCache = null;
    companiesMemoryCacheAt = 0;
    companiesInFlight = null;
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(LIVE_SNAPSHOT_KEY);
      }
    } catch {}
  },

  // Chỉ trả về dữ liệu THẬT đã đồng bộ từ DB (memory hoặc sessionStorage), KHÔNG bao giờ trả mockCompanies khi USE_MOCK=false
  getInitialCompanies: () => {
    if (USE_MOCK) return mockCompanies;
    if (Array.isArray(companiesMemoryCache) && companiesMemoryCache.length > 0) {
      return companiesMemoryCache;
    }
    const snap = readLiveSnapshot();
    if (snap && snap.length > 0) {
      return snap;
    }
    return [];
  },

  getCompanies: async (params, { force = false } = {}) => {
    if (!USE_MOCK) {
      const hasParams = params && Object.keys(params).length > 0;
      if (
        !hasParams &&
        !force &&
        companiesMemoryCache &&
        Date.now() - companiesMemoryCacheAt < MEMORY_CACHE_TTL_MS
      ) {
        return companiesMemoryCache;
      }
      if (!hasParams && !force && companiesInFlight) {
        return companiesInFlight;
      }
      const req = axiosClient
        .get('/companies', { params, timeout: 60000 })
        .then((res) => {
          const items = Array.isArray(res) ? res : res?.content || [];
          const normalized = items.map(normalizeCompany);
          if (!hasParams) {
            companiesMemoryCache = normalized;
            companiesMemoryCacheAt = Date.now();
            writeLiveSnapshot(normalized);
          }
          return normalized;
        })
        .catch((err) => {
          const cached = !hasParams ? companiesMemoryCache || readLiveSnapshot() : null;
          if (cached && cached.length > 0) return cached;
          throw err;
        })
        .finally(() => {
          if (!hasParams) companiesInFlight = null;
        });

      if (!hasParams) companiesInFlight = req;
      return req;
    }
    return mockCompanies;
  },

  getCompanyDetail: async (id) => {
    if (!USE_MOCK) {
      const res = await axiosClient.get(`/companies/${id}`, { timeout: 60000 });
      if (res) {
        const normalized = normalizeCompany(res);
        if (Array.isArray(companiesMemoryCache)) {
          const idx = companiesMemoryCache.findIndex((c) => String(c.id) === String(normalized.id));
          if (idx >= 0) {
            companiesMemoryCache[idx] = { ...companiesMemoryCache[idx], ...normalized };
          } else {
            companiesMemoryCache = [normalized, ...companiesMemoryCache];
          }
          writeLiveSnapshot(companiesMemoryCache);
        }
        return normalized;
      }
      return null;
    }
    return mockCompanies.find((c) => String(c.id) === String(id)) || null;
  },

  updateCompanyProfile: async (id, data) => {
    if (!USE_MOCK) {
      try {
        const res = await axiosClient.put(`/companies/${id}`, data, { timeout: 60000 });
        if (res) {
          const updated = normalizeCompany(res);
          if (Array.isArray(companiesMemoryCache)) {
            companiesMemoryCache = companiesMemoryCache.map((c) =>
              String(c.id) === String(id) ? { ...c, ...updated } : c
            );
            companiesMemoryCacheAt = Date.now();
            writeLiveSnapshot(companiesMemoryCache);
          } else {
            try {
              sessionStorage.removeItem(LIVE_SNAPSHOT_KEY);
            } catch {}
          }
          window.dispatchEvent(
            new CustomEvent('company-profile-updated', { detail: { id, data: updated } })
          );
          return { success: true, company: updated };
        }
      } catch (err) {
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          return {
            success: false,
            error:
              err?.response?.data?.message ||
              'Phiên đăng nhập đã hết hạn hoặc bạn không có quyền chỉnh sửa doanh nghiệp này.',
          };
        }
        return {
          success: false,
          error:
            err?.response?.data?.message ||
            err?.message ||
            'Không thể lưu hồ sơ công ty lên máy chủ.',
        };
      }
    }

    try {
      const custom = JSON.parse(localStorage.getItem('jn_custom_companies') || '{}');
      custom[id] = { ...(custom[id] || {}), ...data };
      localStorage.setItem('jn_custom_companies', JSON.stringify(custom));
      window.dispatchEvent(new CustomEvent('company-profile-updated', { detail: { id, data } }));
      return { success: true, company: { ...(await companyApi.getCompanyDetail(id)), ...data } };
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  getFollowedIds: () => {
    try {
      if (typeof localStorage === 'undefined') return [];
      localStorage.removeItem('jn_followed_companies');
      const token = localStorage.getItem('jn_token');
      const rawUser = localStorage.getItem('jn_user');
      if (!token || !rawUser) return [];
      const uid = JSON.parse(rawUser)?.id;
      if (!uid) return [];
      return JSON.parse(localStorage.getItem(`jn_followed_companies_u_${uid}`) || '[]');
    } catch {
      return [];
    }
  },

  isFollowed: (companyId) => {
    const ids = companyApi.getFollowedIds();
    return ids.some((id) => Number(id) === Number(companyId));
  },

  toggleFollow: (companyId) => {
    try {
      const token = localStorage.getItem('jn_token');
      const rawUser = localStorage.getItem('jn_user');
      const uid = token && rawUser ? JSON.parse(rawUser)?.id : null;
      if (!uid) return false;
      const key = `jn_followed_companies_u_${uid}`;
      const ids = companyApi.getFollowedIds();
      const cId = Number(companyId);
      let updated;
      let nextState = false;
      if (ids.some((id) => Number(id) === cId)) {
        updated = ids.filter((id) => Number(id) !== cId);
        nextState = false;
      } else {
        updated = [...ids, cId];
        nextState = true;
      }
      localStorage.setItem(key, JSON.stringify(updated));
      window.dispatchEvent(
        new CustomEvent('followed-companies-updated', { detail: { id: cId, followed: nextState } })
      );
      return nextState;
    } catch {
      return false;
    }
  },

  getInitialFollowedCompanies: () => {
    const ids = companyApi.getFollowedIds();
    if (!ids.length) return [];
    const initial = companyApi.getInitialCompanies();
    if (!Array.isArray(initial) || initial.length === 0) return [];
    return initial.filter((c) => ids.some((id) => String(id) === String(c.id)));
  },

  getFollowedCompanies: async () => {
    const ids = companyApi.getFollowedIds();
    if (!ids.length) return [];
    try {
      const liveCompanies = await companyApi.getCompanies();
      if (Array.isArray(liveCompanies) && liveCompanies.length > 0) {
        return liveCompanies.filter((c) => ids.some((id) => String(id) === String(c.id)));
      }
    } catch {}
    return [];
  },
};

export default companyApi;
