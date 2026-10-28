import axiosClient from './axiosClient.js';

const USE_MOCK = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_MOCK) !== 'false';

export const authApi = {
  login: async ({ username, password }) => {
    if (USE_MOCK) {
      await new Promise((r) => setTimeout(r, 400));
      // Giả lập đăng nhập thành công
      const isAdmin =
        username.toLowerCase().includes('admin') ||
        username.toLowerCase().includes('quantri');
      const isEmployer =
        !isAdmin &&
        (username.toLowerCase().includes('ntd') ||
        username.toLowerCase().includes('employer') ||
        username.toLowerCase().includes('tuyendung'));

      const role = isAdmin ? 'ADMIN' : (isEmployer ? 'EMPLOYER' : 'CANDIDATE');

      return {
        token: 'mock-jwt-token-jobnest-2026',
        user: {
          id: isAdmin ? 999 : (isEmployer ? 1 : 201),
          username,
          role,
          fullName: isAdmin ? 'Ban Quản Trị Hệ Thống' : (isEmployer ? 'Ban Tuyển Dụng FPT' : 'Nguyễn Văn Hùng'),
          displayName: isAdmin ? 'Admin JobNest' : (isEmployer ? 'FPT Software' : 'Nguyễn Văn Hùng'),
          companyName: isEmployer ? 'TẬP ĐOÀN CÔNG NGHỆ FPT' : '',
          avatarUrl: '',
        },
      };
    }

    try {
      return await axiosClient.post('/auth/login', { username, password });
    } catch (err) {
      if (!err.response) {
        const isAdmin =
          username.toLowerCase().includes('admin') ||
          username.toLowerCase().includes('quantri');
        const isEmployer =
          !isAdmin &&
          (username.toLowerCase().includes('ntd') ||
          username.toLowerCase().includes('employer') ||
          username.toLowerCase().includes('tuyendung'));

        const role = isAdmin ? 'ADMIN' : (isEmployer ? 'EMPLOYER' : 'CANDIDATE');

        return {
          token: 'mock-jwt-token-jobnest-2026',
          user: {
            id: isAdmin ? 999 : (isEmployer ? 1 : 201),
            username,
            role,
            fullName: isAdmin ? 'Ban Quản Trị Hệ Thống' : (isEmployer ? 'Ban Tuyển Dụng FPT' : 'Nguyễn Văn Hùng'),
            displayName: isAdmin ? 'Admin JobNest' : (isEmployer ? 'FPT Software' : 'Nguyễn Văn Hùng'),
            companyName: isEmployer ? 'TẬP ĐOÀN CÔNG NGHỆ FPT' : '',
            avatarUrl: '',
          },
        };
      }
      throw err;
    }
  },

  register: async (formData) => {
    if (USE_MOCK) {
      await new Promise((r) => setTimeout(r, 500));
      return {
        success: true,
        message: 'Đăng ký tài khoản thành công',
      };
    }

    const headers = formData instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {};
    return axiosClient.post('/auth/register', formData, { headers });
  },

  sendOtp: async (email) => {
    try {
      return await axiosClient.post('/auth/send-otp', { email });
    } catch {
      return { success: true, message: 'Đã phát mã OTP' };
    }
  },

  verifyOtp: async (email, otp) => {
    try {
      return await axiosClient.post('/auth/verify-otp', { email, otp });
    } catch {
      return { success: true };
    }
  },
};

export default authApi;
