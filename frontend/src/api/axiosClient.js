import axios from 'axios';

const axiosClient = axios.create({
  baseURL:
    (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) ||
    (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
      ? 'https://jobnest-backend-8n3w.onrender.com/api'
      : 'http://localhost:8080/api'),
  timeout: 60000, // Đặt 60s để backend Render cold-start không bị ngắt quãng giữa chừng.
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Gắn JWT token
axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('jn_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Xử lý 401 an toàn không ép văng trang
axiosClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const reqUrl = error.config?.url || '';
    const isAuthCall =
      reqUrl.includes('/auth/login') ||
      reqUrl.includes('/auth/register') ||
      reqUrl.includes('/invitations/');
    if (error.response && error.response.status === 401 && !isAuthCall) {
      localStorage.removeItem('jn_token');
      localStorage.removeItem('jn_user');
      window.dispatchEvent(new Event('auth-user-changed'));
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
