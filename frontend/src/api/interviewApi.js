import axiosClient from './axiosClient.js';

const interviewApi = {
  // ==================== EMPLOYER ====================
  getFormOptions: () => axiosClient.get('/employer/interviews/form-options'),

  checkConflicts: (payload) =>
    axiosClient.post('/employer/interviews/check-conflicts', payload),

  getEmployerInterviews: (params = {}) =>
    axiosClient.get('/employer/interviews', { params }),

  createInterview: (payload) =>
    axiosClient.post('/employer/interviews', payload),

  getEmployerInterviewDetail: (id) =>
    axiosClient.get(`/employer/interviews/${id}`),

  updateInterview: (id, payload) =>
    axiosClient.put(`/employer/interviews/${id}`, payload),

  updateInterviewStatus: (id, status, reason = '') =>
    axiosClient.patch(`/employer/interviews/${id}/status`, { status, reason }),

  requestMoreFeedback: (id, message = '') =>
    axiosClient.post(`/employer/interviews/${id}/request-feedback`, { message }),

  makeHiringDecision: (id, decision, reason) =>
    axiosClient.post(`/employer/interviews/${id}/decision`, { decision, reason }),

  // ==================== INTERVIEWER ====================
  getInterviewerDashboard: (params = {}) =>
    axiosClient.get('/interviewer/dashboard', { params }),

  getInterviewerInterviewDetail: (id) =>
    axiosClient.get(`/interviewer/interviews/${id}`),

  respondToAssignment: (id, status, declineReason = '') =>
    axiosClient.patch(`/interviewer/interviews/${id}/respond`, { status, declineReason }),

  submitFeedback: (id, payload) =>
    axiosClient.post(`/interviewer/interviews/${id}/feedback`, payload),

  // Tải CV ứng viên có JWT Authorization (trả về Blob URL để mở tab mới)
  fetchCandidateCvBlob: async (applicationId) => {
    const token = localStorage.getItem('jn_token');
    const baseURL = axiosClient.defaults.baseURL;
    const resp = await fetch(`${baseURL}/applications/${applicationId}/cv`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!resp.ok) {
      throw new Error(
        resp.status === 403
          ? 'Bạn không có quyền xem CV của ứng viên này'
          : 'Không tìm thấy tệp CV đính kèm'
      );
    }
    const blob = await resp.blob();
    return URL.createObjectURL(blob);
  },
};

export default interviewApi;
