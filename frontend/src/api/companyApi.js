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

const companyApi = {
  getCompanies: async (params) => {
    if (!USE_MOCK) {
      try {
        const res = await axiosClient.get('/companies', { params });
        const items = Array.isArray(res) ? res : (res?.content || []);
        if (items.length > 0) return items.map(normalizeCompany);
      } catch {}
    }
    try {
      const custom = JSON.parse(localStorage.getItem('jn_custom_companies') || '{}');
      return mockCompanies.map((c) => (custom[c.id] ? { ...c, ...custom[c.id] } : c));
    } catch {
      return mockCompanies;
    }
  },

  getCompanyDetail: async (id) => {
    if (!USE_MOCK) {
      try {
        const res = await axiosClient.get(`/companies/${id}`);
        if (res) return normalizeCompany(res);
      } catch {}
    }
    const list = await companyApi.getCompanies();
    return list.find((c) => String(c.id) === String(id)) || null;
  },

  updateCompanyProfile: async (id, data) => {
    if (!USE_MOCK) {
      try {
        const res = await axiosClient.put(`/companies/${id}`, data);
        if (res) {
          const updated = normalizeCompany(res);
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
    return mockCompanies.filter((c) => ids.some((id) => Number(id) === Number(c.id)));
  },
};

export default companyApi;
