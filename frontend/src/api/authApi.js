import axiosClient from './axiosClient.js';

const USE_MOCK = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_USE_MOCK) !== 'false';

function toFriendlyAuthError(err, fallbackMsg) {
  if (!err?.response) {
    return new Error(
      'Không thể kết nối máy chủ (hệ thống có thể đang khởi động lại trong 30–50 giây). Vui lòng thử lại ngay.'
    );
  }
  const msg = err.response?.data?.message || err.response?.data?.error || fallbackMsg;
  return new Error(msg);
}

export const authApi = {
  login: async ({ username, password }) => {
    if (USE_MOCK) {
      await new Promise((r) => setTimeout(r, 400));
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
      throw toFriendlyAuthError(err, 'Tên đăng nhập hoặc mật khẩu không chính xác.');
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

    try {
      const headers = formData instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {};
      return await axiosClient.post('/auth/register', formData, { headers });
    } catch (err) {
      throw toFriendlyAuthError(err, 'Đăng ký tài khoản thất bại.');
    }
  },

  sendOtp: async (email) => {
    try {
      return await axiosClient.post('/auth/send-otp', { email });
    } catch (err) {
      throw toFriendlyAuthError(err, 'Không thể gửi mã OTP lúc này.');
    }
  },

  sendRegisterOtp: async ({ email, username, role, companyName, phone }) => {
    try {
      return await axiosClient.post('/auth/send-register-otp', { email, username, role, companyName, phone });
    } catch (err) {
      throw toFriendlyAuthError(err, 'Không thể gửi mã OTP xác thực email đăng ký.');
    }
  },

  verifyOtp: async (email, otp) => {
    try {
      return await axiosClient.post('/auth/verify-otp', { email, otp });
    } catch (err) {
      throw toFriendlyAuthError(err, 'Mã OTP không chính xác hoặc đã hết hạn.');
    }
  },

  forgotPassword: async (identifier) => {
    try {
      return await axiosClient.post('/auth/forgot-password', { identifier, email: identifier });
    } catch (err) {
      throw toFriendlyAuthError(err, 'Không thể gửi yêu cầu khôi phục mật khẩu.');
    }
  },

  resetPassword: async ({ identifier, email, otp, newPassword }) => {
    try {
      return await axiosClient.post('/auth/reset-password', {
        identifier: identifier || email,
        email: email || identifier,
        otp,
        newPassword,
      });
    } catch (err) {
      throw toFriendlyAuthError(err, 'Không thể đặt lại mật khẩu.');
    }
  },

  // Đăng nhập Google có xác thực accessToken/idToken phía backend
  loginGoogle: async (data) => {
    try {
      const res = await axiosClient.post('/auth/google', data);
      if (res && res.token) return res;
      throw new Error('Phản hồi xác thực Google không hợp lệ.');
    } catch (err) {
      throw toFriendlyAuthError(err, 'Đăng nhập Google thất bại. Vui lòng thử lại.');
    }
  },
};

export default authApi;
