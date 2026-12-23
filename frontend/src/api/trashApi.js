import axiosClient from './axiosClient.js';

const trashApi = {
  listTrash: (params = {}) => axiosClient.get('/trash', { params }),

  getAuditLogs: () => axiosClient.get('/trash/audit-logs'),

  restoreItem: (type, id) => axiosClient.post(`/trash/${type}/${id}/restore`),

  permanentDelete: (type, id, reason = '') =>
    axiosClient.delete(`/trash/${type}/${id}/permanent`, {
      params: reason ? { reason } : {},
    }),

  bulkPermanentDelete: (items = [], reason = '') =>
    axiosClient.post('/trash/bulk-permanent-delete', { items, reason }),
};

export default trashApi;
