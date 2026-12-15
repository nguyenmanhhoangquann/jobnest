import axiosClient from './axiosClient.js';
import mockCompanies from '../mock/companies.js';

const USE_MOCK = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_MOCK) !== 'false';
const API_BASE = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? 'https://jobnest-backend-8n3w.onrender.com/api'
    : 'http://localhost:8080/api');
const normalizeCompany = (company) => {
  if (!company || typeof company !== 'object') return company;
  const companyName = String(company.name || '').trim().toLowerCase();
  const fixture = mockCompanies.find((item) =>
    String(item.name || '').trim().toLowerCase() === companyName
  );
  let updatedCompany = { ...company };

  const savedCover = company.cover;
  if (typeof savedCover === 'string' && savedCover.startsWith('/files/company-covers/')) {
    updatedCompany.cover = `${API_BASE.replace('/api', '')}${savedCover}`;
  } else if (!updatedCompany.cover && fixture?.cover) {
    updatedCompany.cover = fixture.cover;
  }

  const savedLogo = company.logo || company.logoUrl;
  if (typeof savedLogo === 'string' && savedLogo.startsWith('/files/company-logos/')) {
    updatedCompany.logo = `${API_BASE.replace('/api', '')}${savedLogo}`;
    updatedCompany.logoUrl = updatedCompany.logo;
  }

  return updatedCompany;
};

const COMPANY_CACHE_KEY = 'jn_company_overrides_v1';

const readCompanyCache = () => {
  try {
    if (typeof localStorage === 'undefined') return {};
    return JSON.parse(localStorage.getItem(COMPANY_CACHE_KEY) || '{}');
  } catch {
    return {};
  }
};

const saveCompanyToCache = (company) => {
  if (!company || !company.id) return;
  try {
    if (typeof localStorage === 'undefined') return;
    const cache = readCompanyCache();
    cache[String(company.id)] = {
      id: company.id,
      name: company.name,
      cover: company.cover,
      logo: company.logo || company.logoUrl,
      logoUrl: company.logo || company.logoUrl,
      headline: company.headline,
      subHeadline: company.subHeadline,
      industry: company.industry,
      size: company.size,
      location: company.location,
      website: company.website,
      description: company.description,
      workModel: company.workModel,
      techStack: company.techStack,
      skills: company.skills,
    };
    localStorage.setItem(COMPANY_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
};

let companiesMemoryCache = null;
let companiesMemoryCacheAt = 0;
let companiesInFlight = null;
const MEMORY_CACHE_TTL_MS = 30000;

const companyApi = {
  getInitialCompanies: () => {
    const cache = readCompanyCache();
    const byName = new Map(
      Object.values(cache)
        .filter((c) => c && c.name)
        .map((c) => [String(c.name).trim().toLowerCase(), c])
    );
    const matchedCacheIds = new Set();
    const mergedMock = mockCompanies.map((c) => {
      const hit = cache[String(c.id)] || byName.get(String(c.name || '').trim().toLowerCase());
      if (hit) {
        matchedCacheIds.add(String(hit.id));
        return { ...c, ...hit };
      }
      return c;
    });
    const extraCached = Object.values(cache).filter(
      (c) => c && c.id && !matchedCacheIds.has(String(c.id))
    );
    return [...extraCached, ...mergedMock];
  },

  getCompanies: async (params, { force = false } = {}) => {
    if (!USE_MOCK) {
      const hasParams = params && Object.keys(params).length > 0;
      if (!hasParams && !force && companiesMemoryCache && Date.now() - companiesMemoryCacheAt < MEMORY_CACHE_TTL_MS) {
        return companiesMemoryCache;
      }
      if (!hasParams && !force && companiesInFlight) {
        return companiesInFlight;
      }
      const req = axiosClient
        .get('/companies', { params, timeout: 30000 })
        .then((res) => {
          const items = Array.isArray(res) ? res : (res?.content || []);
          if (items.length > 0) {
            const normalized = items.map(normalizeCompany);
            normalized.forEach((c) => {
              if (typeof c.cover === 'string' && c.cover.startsWith('data:image/')) {
                saveCompanyToCache(c);
              }
            });
            if (!hasParams) {
              companiesMemoryCache = normalized;
              companiesMemoryCacheAt = Date.now();
            }
            return normalized;
          }
          return companyApi.getInitialCompanies();
        })
        .catch(() => companyApi.getInitialCompanies())
        .finally(() => {
          if (!hasParams) companiesInFlight = null;
        });

      if (!hasParams) companiesInFlight = req;
      return req;
    }
    return companyApi.getInitialCompanies();
  },

  getCompanyDetail: async (id) => {
    if (!USE_MOCK) {
      try {
        const res = await axiosClient.get(`/companies/${id}`);
        if (res) {
          const normalized = normalizeCompany(res);
          saveCompanyToCache(normalized);
          return normalized;
        }
      } catch {}
    }
    const list = await companyApi.getCompanies();
    return list.find((c) => String(c.id) === String(id)) || null;
  },

  updateCompanyProfile: async (id, data) => {
    if (!USE_MOCK) {
      try {
        const res = await axiosClient.put(`/companies/${id}`, data, { timeout: 60000 });
        if (res) {
          const updated = normalizeCompany(res);
          companiesMemoryCache = null;
          saveCompanyToCache(updated);
          window.dispatchEvent(new CustomEvent('company-profile-updated', { detail: { id, data: updated } }));
          return { success: true, company: updated };
        }
      } catch (err) {
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          return { success: false, error: 'Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập tài khoản Nhà tuyển dụng.' };
        }
        return { success: false, error: err?.response?.data?.message || err?.message || 'Không thể lưu hồ sơ công ty lên máy chủ.' };
      }
    }

    try {
      const custom = JSON.parse(localStorage.getItem('jn_custom_companies') || '{}');
      custom[id] = { ...(custom[id] || {}), ...data };
      localStorage.setItem('jn_custom_companies', JSON.stringify(custom));
      saveCompanyToCache({ id, ...data });
      window.dispatchEvent(new CustomEvent('company-profile-updated', { detail: { id, data } }));
      return { success: true, company: { ...(await companyApi.getCompanyDetail(id)), ...data } };
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  getFollowedIds: () => {
    try {
      return JSON.parse(localStorage.getItem('jn_followed_companies') || '[]');
    } catch {
      return [];
    }
  },

  isFollowed: (companyId) => {
    const ids = companyApi.getFollowedIds();
    return ids.some((id) => Number(id) === Number(companyId));
  },

  toggleFollow: (companyId) => {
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
    localStorage.setItem('jn_followed_companies', JSON.stringify(updated));
    window.dispatchEvent(
      new CustomEvent('followed-companies-updated', { detail: { id: cId, followed: nextState } })
    );
    return nextState;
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
    return mockCompanies.filter((c) => ids.some((id) => String(id) === String(c.id)));
  },
};

export default companyApi;
