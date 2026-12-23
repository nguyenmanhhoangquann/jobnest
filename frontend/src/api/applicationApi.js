import axiosClient from './axiosClient.js';
import { mockApplications } from '../mock/applications.js';
import { sanitizeApplication } from '../utils/textUtils.js';

const USE_MOCK = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_MOCK) !== 'false';

const loadCustomApplications = () => {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem('jn_custom_applications');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

let applicationsState = [...loadCustomApplications(), ...mockApplications];

export const applicationApi = {
  // Ứng viên nộp CV (Mục 10.1)
  applyJob: async (formData) => {
    if (USE_MOCK) {
      await new Promise((r) => setTimeout(r, 600));
      const targetJobTitle = (formData.get ? formData.get('jobTitle') : formData.jobTitle) || 'Chuyên viên Công nghệ thông tin';
      const candidateName = (formData.get ? formData.get('fullName') : formData.fullName) || 'Nguyễn Văn Hùng';
      const candidateEmail = (formData.get ? formData.get('email') : formData.email) || 'hung.nguyen@gmail.com';
      const candidatePhone = (formData.get ? formData.get('phone') : formData.phone) || '0987654321';

      const cvFile = formData.get ? formData.get('cvFile') : formData.cvFile;
      let finalCvUrl = '/files/cv_sample.pdf';
      if (cvFile && cvFile.name) {
        finalCvUrl = `/files/${cvFile.name}`;
      } else if (typeof cvFile === 'string' && cvFile.length > 0) {
        finalCvUrl = cvFile;
      }

      const newApp = {
        id: Date.now(),
        jobId: Number(formData.get ? formData.get('jobId') : formData.jobId),
        jobTitle: targetJobTitle,
        candidate: {
          id: 201,
          fullName: candidateName,
          email: candidateEmail,
          phone: candidatePhone,
        },
        appliedAt: new Date().toISOString(),
        status: 'PENDING',
        cvUrl: finalCvUrl,
        coverLetter: formData.get ? formData.get('coverLetter') : formData.coverLetter,
        aiScore: null,
      };
      applicationsState.unshift(newApp);
      try {
        const custom = loadCustomApplications();
        localStorage.setItem('jn_custom_applications', JSON.stringify([newApp, ...custom]));
      } catch {}
      return { success: true, application: newApp };
    }

    try {
      return await axiosClient.post('/applications', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    } catch (err) {
      // Nếu backend trả về lỗi nghiệp vụ thật (409 nộp trùng, 401/403 chưa đăng nhập, 400, 500...) thì báo rõ cho người dùng
      if (err?.response) {
        const msg = err.response?.data?.message || 'Không thể nộp hồ sơ, vui lòng thử lại.';
        throw new Error(msg);
      }
      throw err;
    }
  },

  // Ứng viên xem danh sách việc đã ứng tuyển (100% dữ liệu thật khi USE_MOCK=false)
  getMyApplications: async (params = {}) => {
    if (!USE_MOCK) {
      const res = await axiosClient.get('/applications/mine', { params });
      if (res && Array.isArray(res.content)) {
        return { ...res, content: res.content.map(sanitizeApplication) };
      }
      if (Array.isArray(res)) {
        return res.map(sanitizeApplication);
      }
      return { content: [], number: 0, size: Number(params.size) || 10, totalElements: 0, totalPages: 1 };
    }

    let filtered = [...loadCustomApplications(), ...applicationsState];
    const seen = new Set();
    filtered = filtered.filter((a) => {
      const k = String(a.id);
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    if (params.status && params.status !== 'ALL') {
      filtered = filtered.filter((a) => a.status === params.status);
    }

    const pageIndex = params.page ? Math.max(0, Number(params.page) - 1) : 0;
    const pageSize = Number(params.size) || 10;
    const totalElements = filtered.length;
    const totalPages = Math.ceil(totalElements / pageSize) || 1;
    const content = filtered.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);

    return {
      content,
      number: pageIndex,
      size: pageSize,
      totalElements,
      totalPages,
    };
  },

  // Nhà tuyển dụng xem danh sách CV đã nhận (100% dữ liệu thật khi USE_MOCK=false)
  getReceivedApplications: async (params = {}) => {
    if (!USE_MOCK) {
      const res = await axiosClient.get('/applications/received', { params });
      if (res && Array.isArray(res.content)) {
        return { ...res, content: res.content.map(sanitizeApplication) };
      }
      if (Array.isArray(res)) {
        return res.map(sanitizeApplication);
      }
      return [];
    }

    // Chỉ dùng mock khi USE_MOCK=true
    let filtered = [...loadCustomApplications(), ...mockApplications];

    if (params.jobId && params.jobId !== 'all') {
      filtered = filtered.filter((a) => String(a.jobId) === String(params.jobId));
    }

    if (params.status && params.status !== 'ALL') {
      filtered = filtered.filter((a) => a.status === params.status);
    }

    if (params.keyword) {
      const kw = params.keyword.toLowerCase();
      filtered = filtered.filter(
        (a) =>
          a.candidate?.fullName?.toLowerCase().includes(kw) ||
          a.candidate?.email?.toLowerCase().includes(kw) ||
          a.jobTitle?.toLowerCase().includes(kw)
      );
    }

    return filtered.map(sanitizeApplication);
  },

  // Nhà tuyển dụng gửi thư mời phỏng vấn: lưu lịch vào hồ sơ + chuyển INTERVIEW + gửi 1 thông báo cho ứng viên
  scheduleInterview: async (id, { interviewDate, interviewTime, type, location, message }) => {
    const res = await axiosClient.patch(`/applications/${id}/interview`, {
      interviewDate,
      interviewTime,
      type,
      location,
      message,
    });
    return res?.application ? sanitizeApplication(res.application) : null;
  },

  // Nhà tuyển dụng cập nhật trạng thái CV (Mục 14.2 - Tích hợp backend thực tế)
  updateStatus: async (id, status) => {
    if (!USE_MOCK) {
      await axiosClient.patch(`/applications/${id}/status`, { status });
    }

    applicationsState = applicationsState.map((a) =>
      String(a.id) === String(id) ? { ...a, status } : a
    );
    try {
      const custom = loadCustomApplications().map((a) =>
        String(a.id) === String(id) ? { ...a, status } : a
      );
      localStorage.setItem('jn_custom_applications', JSON.stringify(custom));
    } catch {}

    return { success: true };
  },

  // Nhà tuyển dụng cập nhật ghi chú nội bộ (Tích hợp backend thực tế)
  updateNote: async (id, note) => {
    if (!USE_MOCK) {
      await axiosClient.patch(`/applications/${id}/note`, { note });
    }

    applicationsState = applicationsState.map((a) =>
      String(a.id) === String(id) ? { ...a, internalNote: note } : a
    );
    try {
      const custom = loadCustomApplications().map((a) =>
        String(a.id) === String(id) ? { ...a, internalNote: note } : a
      );
      localStorage.setItem('jn_custom_applications', JSON.stringify(custom));
      localStorage.setItem(`jn_app_note_${id}`, note);
    } catch {}

    return { success: true };
  },

  // Ứng viên chỉnh sửa đơn ứng tuyển đang chờ duyệt (PENDING)
  updateMyApplication: async (id, formData) => {
    if (USE_MOCK) {
      await new Promise((r) => setTimeout(r, 300));
      return { success: true };
    }
    return axiosClient.put(`/applications/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Xóa / ẩn hàng loạt hồ sơ theo danh sách ID được tick
  bulkDeleteApplications: async (ids = []) => {
    if (USE_MOCK) {
      await new Promise((r) => setTimeout(r, 300));
      const idSet = new Set(ids.map(String));
      applicationsState = applicationsState.filter((a) => !idSet.has(String(a.id)));
      return { success: true, deletedCount: ids.length, hiddenCount: 0, skippedCount: 0 };
    }
    return axiosClient.post('/applications/bulk-delete', { ids });
  },

  // Nhà tuyển dụng gỡ bỏ hồ sơ ứng tuyển (hoặc ứng viên hủy/ẩn)
  deleteApplication: async (id) => {
    if (USE_MOCK) {
      await new Promise((r) => setTimeout(r, 300));
      applicationsState = applicationsState.filter((a) => String(a.id) !== String(id));
      return { success: true };
    }

    return axiosClient.delete(`/applications/${id}`);
  },
};

export default applicationApi;
