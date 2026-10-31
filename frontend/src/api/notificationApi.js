import axiosClient from './axiosClient.js';

const USE_MOCK = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_MOCK) !== 'false';

let mockNotifs = [
  { id: 1, content: 'Hồ sơ ứng tuyển cho vị trí "Senior Fullstack Developer" tại FPT Software đã được chuyển sang trạng thái Đã xem.', isRead: false, createdAt: '2026-10-14T08:00:00' },
  { id: 2, content: 'Trợ lý AI đã phân tích CV của bạn và chấm điểm 94/100 mức độ tương thích.', isRead: false, createdAt: '2026-10-14T07:15:00' },
  { id: 3, content: 'Việc làm mới phù hợp: "Cloud DevOps Specialist (Docker, Kubernetes)" tại Cầu Giấy, Hà Nội.', isRead: false, createdAt: '2026-10-13T14:30:00' },
  { id: 4, content: 'Chào mừng bạn đến với JobNest - Nền tảng tuyển dụng công nghệ thông minh!', isRead: true, createdAt: '2026-10-10T10:00:00' },
];

export const notificationApi = {
  getNotifications: async () => {
    if (!USE_MOCK) {
      try {
        const res = await axiosClient.get('/notifications');
        if (Array.isArray(res)) return res;
        if (Array.isArray(res?.content)) return res.content;
      } catch {}
    }
    return [...mockNotifs];
  },

  markAsRead: async (id) => {
    mockNotifs = mockNotifs.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    if (!USE_MOCK) {
      try {
        return await axiosClient.patch(`/notifications/${id}/read`);
      } catch {}
    }
    return { success: true };
  },

  markAllAsRead: async () => {
    mockNotifs = mockNotifs.map((n) => ({ ...n, isRead: true }));
    if (!USE_MOCK) {
      try {
        return await axiosClient.patch('/notifications/read-all');
      } catch {}
    }
    return { success: true };
  },

  deleteNotification: async (id) => {
    mockNotifs = mockNotifs.filter((n) => n.id !== id);
    if (!USE_MOCK) {
      try {
        return await axiosClient.delete(`/notifications/${id}`);
      } catch {}
    }
    return { success: true };
  },

  createNotification: async (notification) => {
    try {
      await axiosClient.post('/notifications', notification);
    } catch (err) {
      console.warn('Backend create notification notice:', err?.message);
    }

    const newNotif = {
      id: Date.now(),
      content: notification.content || '',
      isRead: false,
      createdAt: new Date().toISOString(),
      ...notification,
    };
    mockNotifs = [newNotif, ...mockNotifs];
    window.dispatchEvent(new CustomEvent('new-notification', { detail: newNotif }));
    return newNotif;
  },
};

export default notificationApi;
