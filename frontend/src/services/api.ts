import axios from 'axios';

// All requests go to same-origin paths (/api, /health) which Vite proxies
// locally and Caddy reverse-proxies in every deployed environment. No
// hard-coded hostnames — this keeps the frontend portable with the backend.
export const api = axios.create({
  baseURL: '/',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cash_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Expired/invalid token: clear the session and return to login once.
    if (error.response?.status === 401 && localStorage.getItem('cash_token')) {
      localStorage.removeItem('cash_token');
      localStorage.removeItem('cash_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

export const apiError = (error: unknown, fallback: string): string => {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg);
  return fallback;
};

export default api;
