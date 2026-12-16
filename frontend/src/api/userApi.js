import axiosClient from './axiosClient.js';

const BACKEND_ORIGIN = (
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? 'https://jobnest-backend-8n3w.onrender.com/api'
    : 'http://localhost:8080/api')
).replace(/\/api\/?$/, '');

export const userApi = {
  getMe: async () => axiosClient.get('/users/me'),
  updateMe: async (payload) => axiosClient.put('/users/me', payload),
  changePassword: async (payload) => axiosClient.put('/users/me/password', payload),

  getPreferences: async () => axiosClient.get('/users/me/preferences'),
  savePreferences: async (preferences) => axiosClient.put('/users/me/preferences', preferences),

  getResumes: async () => {
    const res = await axiosClient.get('/resumes');
    return Array.isArray(res) ? res : [];
  },

  uploadResume: async (file, name) => {
    const formData = new FormData();
    formData.append('file', file);
    if (name) formData.append('name', name);
    return axiosClient.post('/resumes', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  setDefaultResume: async (id) => axiosClient.patch(`/resumes/${id}/default`),
  deleteResume: async (id) => axiosClient.delete(`/resumes/${id}`),

  fetchResumeBlob: async (fileUrl) => {
    const resolved = fileUrl.startsWith('http') ? fileUrl : `${BACKEND_ORIGIN}${fileUrl}`;
    const token = localStorage.getItem('jn_token');
    const resp = await fetch(resolved, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!resp.ok) {
      throw new Error('Không thể tải tệp CV từ máy chủ.');
    }
    return resp.blob();
  },
};

export default userApi;
