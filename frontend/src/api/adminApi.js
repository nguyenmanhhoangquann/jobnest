import axiosClient from './axiosClient.js';
import jobApi from './jobApi.js';
import companyApi from './companyApi.js';
import reportApi from './reportApi.js';

export const adminApi = {
  // Lấy thống kê số liệu thật từ Backend (không dùng số liệu giả)
  getStats: async () => {
    return await axiosClient.get('/admin/stats');
  },

  getApplicationTrends: async () => {
    return await axiosClient.get('/admin/application-trends');
  },

  // Lấy danh sách thành viên thật từ Backend (không dùng danh sách giả)
  getUsers: async () => {
    const res = await axiosClient.get('/admin/users');
    return Array.isArray(res) ? res : [];
  },

  deleteUser: async (id) => {
    return await axiosClient.delete(`/admin/users/${id}`);
  },

  // Lấy toàn bộ danh sách việc làm thật từ Backend
  getAdminJobs: async () => {
    const res = await axiosClient.get('/admin/jobs');
    return Array.isArray(res) ? res : [];
  },

  deleteJob: async (id) => {
    return await axiosClient.delete(`/admin/jobs/${id}`);
  },

  // Lấy toàn bộ danh sách doanh nghiệp thật từ Backend
  getCompanies: async () => {
    const res = await axiosClient.get('/admin/companies');
    const origin = (
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
      (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
        ? 'https://jobnest-backend-8n3w.onrender.com/api'
        : 'http://localhost:8080/api')
    ).replace(/\/api\/?$/, '');
    const list = Array.isArray(res) ? res : [];
    return list.map((c) => {
      const logo = c.logoUrl || c.logo || '';
      const resolvedLogo = logo.startsWith('/api/') || logo.startsWith('/files/') ? `${origin}${logo}` : logo;
      const cover = c.coverUrl || c.cover || '';
      const resolvedCover = cover.startsWith('/api/') || cover.startsWith('/files/') ? `${origin}${cover}` : cover;
      return { ...c, logo: resolvedLogo, logoUrl: resolvedLogo, cover: resolvedCover, coverUrl: resolvedCover };
    });
  },

  deleteCompany: async (id) => {
    return await axiosClient.delete(`/admin/companies/${id}`);
  },

  createCompany: async (payload) => {
    return await axiosClient.post('/admin/companies', payload);
  },

  toggleUserLock: async (id) => {
    return await axiosClient.patch(`/admin/users/${id}/toggle-lock`);
  },

  updateUserStatus: async (id, status) => {
    return await axiosClient.patch(`/admin/users/${id}/status`, { status });
  },

  toggleCompanyVerify: async (id) => {
    return await axiosClient.patch(`/admin/companies/${id}/toggle-verify`);
  },

  updateCompanyStatus: async (id, status) => {
    return await axiosClient.patch(`/admin/companies/${id}/status`, { status });
  },

  updateJobStatus: async (id, status, reason = '') => {
    const payload = { status };
    if (reason && String(reason).trim()) {
      payload.reason = String(reason).trim();
    }
    return await axiosClient.patch(`/admin/jobs/${id}/status`, payload);
  },

  deleteReport: async (id) => {
    return await axiosClient.delete(`/admin/reports/${id}`);
  },

  toggleJobHot: async (id) => {
    return await axiosClient.patch(`/admin/jobs/${id}/toggle-hot`);
  },
};

export default adminApi;
