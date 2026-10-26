import axiosClient from './axiosClient.js';
import mockCompanies from '../mock/companies.js';

const companyApi = {
  getCompanies: async (params) => {
    try {
      // 1. Thử gọi REST API từ Backend Spring Boot (/api/companies)
      const res = await axiosClient.get('/companies', { params });
      if (Array.isArray(res) && res.length > 0) {
        // Hợp nhất dữ liệu tuỳ chỉnh client-side nếu có
        const custom = JSON.parse(localStorage.getItem('jn_custom_companies') || '{}');
        return res.map((c) => (custom[c.id] ? { ...c, ...custom[c.id] } : c));
      }
    } catch {
      // Fallback về mockCompanies nếu server backend offline/chưa khởi động
    }

    try {
      const custom = JSON.parse(localStorage.getItem('jn_custom_companies') || '{}');
      return mockCompanies.map((c) => (custom[c.id] ? { ...c, ...custom[c.id] } : c));
    } catch {
      return mockCompanies;
    }
  },

  getCompanyDetail: async (id) => {
    try {
      // 1. Thử gọi backend /api/companies/{id}
      const res = await axiosClient.get(`/companies/${id}`);
      if (res && res.id) {
        const custom = JSON.parse(localStorage.getItem('jn_custom_companies') || '{}');
        return custom[id] ? { ...res, ...custom[id] } : res;
      }
    } catch {
      // Fallback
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
