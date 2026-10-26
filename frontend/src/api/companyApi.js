import axiosClient from './axiosClient.js';
import mockCompanies from '../mock/companies.js';

const USE_MOCK = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_MOCK) !== 'false';

const companyApi = {
  getCompanies: async (params) => {
    if (!USE_MOCK) {
      try {
        const res = await axiosClient.get('/companies', { params });
        if (res && (Array.isArray(res) || res.content)) {
          return Array.isArray(res) ? res : res.content;
        }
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
        if (res) return res;
      } catch {}
    }
    const list = await companyApi.getCompanies();
    return list.find((c) => String(c.id) === String(id)) || null;
  },

  updateCompanyProfile: async (id, data) => {
    try {
      // 1. Đồng bộ lên Backend REST API nếu backend đang chạy
      try {
        await axiosClient.put(`/companies/${id}`, data);
      } catch {
        // Fallback local storage nếu offline/backend chưa bật
      }

      // 2. Lưu vào local storage để đồng bộ tức thì trên Frontend client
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
