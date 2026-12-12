import axios from 'axios';
import { ElMessage } from 'element-plus';

// Unified JWT token key shared seamlessly between /api/* (DRG Payment) and /prod-api/* (AI Synergy)
export const TOKEN_KEY = 'drg_token';

const request = axios.create({
  baseURL: '/prod-api',
  timeout: 30000,
});

request.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

request.interceptors.response.use(
  (response) => {
    const res = response.data;
    if (res && typeof res.code === 'number' && res.code !== 200) {
      ElMessage.error(res.msg || '请求失败');
      return Promise.reject(new Error(res.msg || 'API Error'));
    }
    return res;
  },
  (error) => {
    const status = error?.response?.status;
    const msg = error?.response?.data?.msg || error?.message || '网络连接异常';
    if (status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`;
      }
    } else {
      ElMessage.error(msg);
    }
    return Promise.reject(error);
  }
);

export default request;
