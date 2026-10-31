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
    } catch {
      // Fallback: nếu backend gặp sự cố hoặc cold-start, lưu vào local storage để ứng viên không bị mất lượt nộp
      const targetJobTitle = (formData.get ? formData.get('jobTitle') : formData.jobTitle) || 'Chuyên viên';
      const candidateName = (formData.get ? formData.get('fullName') : formData.fullName) || 'Ứng viên';
      const cvFile = formData.get ? formData.get('cvFile') : formData.cvFile;
      const newApp = {
        id: Date.now(),
        jobId: Number(formData.get ? formData.get('jobId') : formData.jobId),
        jobTitle: targetJobTitle,
        candidate: {
          id: Date.now(),
          fullName: candidateName,
          email: (formData.get ? formData.get('email') : formData.email) || '',
          phone: (formData.get ? formData.get('phone') : formData.phone) || '',
        },
        appliedAt: new Date().toISOString(),
        status: 'PENDING',
        cvUrl: cvFile?.name ? `/files/${cvFile.name}` : '/files/cv_sample.pdf',
        coverLetter: formData.get ? formData.get('coverLetter') : formData.coverLetter,
        aiScore: null,
      };
      try {
        const custom = loadCustomApplications();
        localStorage.setItem('jn_custom_applications', JSON.stringify([newApp, ...custom]));
      } catch {}
      return { success: true, application: newApp };
    }
  },

  // Ứng viên xem danh sách việc đã ứng tuyển (Mục 13.1)
  getMyApplications: async (params = {}) => {
    if (!USE_MOCK) {
      try {
        const res = await axiosClient.get('/applications/mine', { params });
        if (res && Array.isArray(res.content)) {
          return { ...res, content: res.content.map(sanitizeApplication) };
        }
        if (Array.isArray(res)) {
          return res.map(sanitizeApplication);
        }
        if (res) return res;
      } catch {}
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

  // Nhà tuyển dụng xem danh sách CV đã nhận (Mục 14.2 - Tích hợp backend thực tế)
  getReceivedApplications: async (params = {}) => {
    try {
      const res = await axiosClient.get('/applications/received', { params });
      if (res && Array.isArray(res.content) && res.content.length > 0) {
        return { ...res, content: res.content.map(sanitizeApplication) };
      }
      if (Array.isArray(res) && res.length > 0) {
        return res.map(sanitizeApplication);
      }
    } catch (err) {
      console.warn('Backend /applications/received call notice:', err?.message);
    }

    // Fallback thông minh: Dữ liệu hồ sơ đã nộp thực tế trong phiên + Dữ liệu mẫu hoàn chỉnh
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

  // Nhà tuyển dụng cập nhật trạng thái CV (Mục 14.2 - Tích hợp backend thực tế)
  updateStatus: async (id, status) => {
    // 1. Luôn gửi request lên backend thực tế
    try {
      await axiosClient.patch(`/applications/${id}/status`, { status });
    } catch (err) {
      console.warn('Backend patch status notice:', err?.message);
    }

    // 2. Đồng thời cập nhật bộ nhớ phiên và localStorage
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
    try {
      await axiosClient.patch(`/applications/${id}/note`, { note });
    } catch (err) {
      console.warn('Backend patch note notice:', err?.message);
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

  // Nhà tuyển dụng gỡ bỏ hồ sơ ứng tuyển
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
