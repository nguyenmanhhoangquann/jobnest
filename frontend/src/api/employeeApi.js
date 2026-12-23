import axiosClient from './axiosClient.js';

const getOrigin = () =>
  typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : 'http://localhost:3000';

const employeeApi = {
  // Employer: danh sách nhân viên & lời mời
  getCompanyEmployees: (keyword = '') =>
    axiosClient.get('/employer/employees', {
      params: keyword ? { keyword } : {},
    }),

  // Employer: tạo trực tiếp tài khoản Người phỏng vấn với đuôi email công ty
  createInterviewerAccount: ({ fullName, emailPrefix, phone, password, interviewIds = [] }) =>
    axiosClient.post('/employer/employees/create-account', {
      fullName,
      emailPrefix,
      phone,
      password,
      interviewIds,
    }),

  // Employer: gửi lời mời nhân viên mới (role INTERVIEWER) gắn với cuộc phỏng vấn đang có hiện tại
  inviteEmployee: ({ fullName, email, role = 'INTERVIEWER', message, interviewIds = [] }) =>
    axiosClient.post('/employer/employees/invite', {
      fullName,
      email,
      role,
      message,
      interviewIds,
      frontendOrigin: getOrigin(),
    }),

  // Employer: điều phối / phân công nhân viên đang hoạt động vào các cuộc phỏng vấn hiện có
  assignMemberToInterviews: (memberId, interviewIds = []) =>
    axiosClient.post(`/employer/employees/${memberId}/assign-interviews`, {
      interviewIds,
    }),

  // Employer: gửi lại lời mời
  resendInvitation: (invitationId) =>
    axiosClient.post(`/employer/employees/invitations/${invitationId}/resend`, {
      frontendOrigin: getOrigin(),
    }),

  // Employer: thu hồi lời mời
  revokeInvitation: (invitationId) =>
    axiosClient.patch(`/employer/employees/invitations/${invitationId}/revoke`),

  // Employer: bật/tắt hoặc thu hồi trạng thái thành viên
  updateMemberStatus: (memberId, status) =>
    axiosClient.patch(`/employer/employees/${memberId}/status`, { status }),

  // Employer: thu hồi quyền Interviewer
  revokeMemberRole: (memberId) =>
    axiosClient.delete(`/employer/employees/${memberId}/revoke-role`),

  // Employer: xem lịch sử phân công phỏng vấn của nhân viên
  getMemberAssignments: (memberId) =>
    axiosClient.get(`/employer/employees/${memberId}/assignments`),

  // Public / Authenticated: xác minh token lời mời
  verifyInvitation: (token) =>
    axiosClient.get('/invitations/verify', { params: { token } }),

  // Public (new user) / Authenticated (existing candidate): chấp nhận lời mời
  acceptInvitation: ({ token, fullName, phone, password }) =>
    axiosClient.post('/invitations/accept', { token, fullName, phone, password }),

  // Public: từ chối lời mời
  declineInvitation: ({ token, reason }) =>
    axiosClient.post('/invitations/decline', { token, reason }),
};

export default employeeApi;
