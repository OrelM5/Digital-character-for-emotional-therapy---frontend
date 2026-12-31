import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/core/store/useAuthStore';

export const DEFAULT_API_BASE_URL =
  'https://team2-core-data-service-production.up.railway.app';

function resolveApiBaseUrl(): string {
  const envBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim();

  if (!envBaseUrl && import.meta.env.DEV) {
    return '/api/v1';
  }

  const raw = envBaseUrl || DEFAULT_API_BASE_URL;
  const cleaned = raw.replace(/\/+$/, '');
  if (cleaned.endsWith('/api/v1')) {
    return cleaned;
  }
  return `${cleaned}/api/v1`;
}

/**
 * Singleton Axios instance for all REST API calls.
 */
export const apiClient = axios.create({
  baseURL: resolveApiBaseUrl(),
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// ── Request interceptor: attach JWT Bearer token ──────────────────────────
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// ── Response interceptor: handle 401 Unauthorized ────────────────────────
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      const requestUrl = error.config?.url ?? '';
      const isAuthRequest =
        requestUrl.includes('/auth/login') ||
        requestUrl.includes('/auth/register') ||
        requestUrl.includes('/therapists/me/password');
      const isOnLoginPage = window.location.pathname === '/login';

      if (!isAuthRequest && !isOnLoginPage) {
        useAuthStore.getState().logout();
        window.location.replace('/login');
      }
    }
    return Promise.reject(error);
  },
);
