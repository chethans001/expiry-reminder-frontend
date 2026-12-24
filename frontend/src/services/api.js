import axios from 'axios';
import { supabase } from './supabase';

function cleanUrlVal(v) {
  if (!v || typeof v !== 'string') return '';
  return v.trim().replace(/^["']|["']$/g, '').trim();
}

/**
 * Resolves the backend API base URL.
 * Supports:
 * - VITE_API_URL, VITE_BACKEND_URL, API_URL, BACKEND_URL, RENDER_EXTERNAL_URL
 * - LocalStorage override ('backend_api_url') for easy configuration on deployed frontends
 * - Local development fallback: '/api' (proxied by Vite)
 * - Correctly strips trailing slashes and prevents duplicate /api
 */
export function getBaseApiUrl() {
  const envUrl = cleanUrlVal(
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_BACKEND_URL ||
    import.meta.env.API_URL ||
    import.meta.env.BACKEND_URL ||
    import.meta.env.RENDER_EXTERNAL_URL
  );

  const localUrl = typeof window !== 'undefined' ? cleanUrlVal(localStorage.getItem('backend_api_url')) : '';

  const rawUrl = envUrl || localUrl;
  if (!rawUrl) {
    return '/api';
  }

  // Remove all trailing slashes
  let cleanUrl = rawUrl.replace(/\/+$/, '');

  // If it already ends with /api, keep as is; otherwise append /api
  if (!cleanUrl.endsWith('/api')) {
    cleanUrl = `${cleanUrl}/api`;
  }

  return cleanUrl;
}

export function saveBackendApiUrl(url) {
  if (typeof window !== 'undefined') {
    if (url && url.trim()) {
      localStorage.setItem('backend_api_url', cleanUrlVal(url));
    } else {
      localStorage.removeItem('backend_api_url');
    }
  }
}

export function getSavedBackendApiUrl() {
  if (typeof window !== 'undefined') {
    return cleanUrlVal(localStorage.getItem('backend_api_url')) || '';
  }
  return '';
}

/**
 * Checks whether the backend URL is properly configured.
 * - On localhost: true (Vite proxy forwards /api to port 5000)
 * - On deployed domains: requires an absolute http/https backend URL
 */
export function isBackendConfigured() {
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') {
    return true;
  }

  const base = getBaseApiUrl();
  return Boolean(
    base &&
    (base.startsWith('http://') || base.startsWith('https://')) &&
    !base.includes(host)
  );
}

/**
 * Resolves uploaded asset URLs (e.g. product images stored in /uploads).
 * In production on Vercel, requests for /uploads must point to the Render backend origin.
 */
export function getAssetUrl(path) {
  if (!path) return '';
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('blob:') ||
    path.startsWith('data:')
  ) {
    return path;
  }

  const baseApi = getBaseApiUrl();
  if (baseApi.startsWith('http://') || baseApi.startsWith('https://')) {
    const origin = baseApi.replace(/\/api\/?$/, '');
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${origin}${cleanPath}`;
  }

  return path.startsWith('/') ? path : `/${path}`;
}

const api = axios.create({
  baseURL: getBaseApiUrl(),
  // 25-second timeout per attempt; safe GET requests retry with backoff for Render cold starts
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
  },
});

function emitApiStatus(status, message = '') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('apiConnectionStatus', { detail: { status, message } }));
  }
}

// Intercept request to dynamically resolve latest base URL and add JWT authorization token
api.interceptors.request.use(
  (config) => {
    config.baseURL = getBaseApiUrl();
    const token = localStorage.getItem('expiry_token');
    // Set Authorization header with JWT token if available
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let activeSyncPromise = null;
let activeSyncToken = null;

/**
 * Coordinates a single in-flight POST /api/auth/supabase-sync call for a given Supabase access token
 * so AuthContext and the 401 response interceptor never send duplicate sync requests.
 */
export async function syncSupabaseSessionOnce(session, fallbackName = '') {
  if (!session?.access_token || !session?.user) {
    return {
      success: false,
      httpStatus: undefined,
      errorMessage: 'Authentication session is missing.'
    };
  }

  if (activeSyncPromise && activeSyncToken === session.access_token) {
    return activeSyncPromise;
  }

  const sbUser = session.user;
  const displayName =
    sbUser?.user_metadata?.full_name ||
    sbUser?.user_metadata?.name ||
    fallbackName ||
    sbUser?.email?.split('@')[0] ||
    'User';

  activeSyncToken = session.access_token;
  const syncPromise = (async () => {
    try {
      const res = await axios.post(
        `${getBaseApiUrl()}/auth/supabase-sync`,
        {
          supabaseToken: session.access_token,
          name: displayName,
          email: sbUser?.email
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`
          },
          timeout: 25000
        }
      );

      if (res.data?.success && res.data?.token && res.data?.user) {
        localStorage.setItem('expiry_token', res.data.token);
        localStorage.setItem('expiry_user', JSON.stringify(res.data.user));
        return {
          success: true,
          token: res.data.token,
          user: res.data.user,
          httpStatus: res.status
        };
      }

      return {
        success: false,
        httpStatus: res.status,
        errorMessage: res.data?.message || 'Backend account sync failed. Please try logging in again.'
      };
    } catch (err) {
      return {
        success: false,
        httpStatus: err.response?.status,
        errorMessage:
          err?.response?.data?.message ||
          err?.message ||
          'Unable to reach backend server to synchronize your account.'
      };
    } finally {
      if (activeSyncPromise === syncPromise) {
        activeSyncPromise = null;
        activeSyncToken = null;
      }
    }
  })();

  activeSyncPromise = syncPromise;
  return syncPromise;
}

async function tryRefreshBackendJwtFromSupabase() {
  if (!supabase) return null;

  try {
    let { data: { session } } = await supabase.auth.getSession();
    const expiresAtMs = session?.expires_at ? session.expires_at * 1000 : 0;
    if (session && expiresAtMs && expiresAtMs <= Date.now() + 60000) {
      const refreshed = await supabase.auth.refreshSession().catch(() => null);
      if (refreshed?.data?.session) {
        session = refreshed.data.session;
      }
    }
    if (!session?.access_token) {
      return { status: 'no_session' };
    }

    const syncRes = await syncSupabaseSessionOnce(session);
    if (syncRes.success && syncRes.token) {
      return { status: 'synced', token: syncRes.token };
    }
    if (syncRes.httpStatus === 401 || syncRes.httpStatus === 403) {
      return { status: 'invalid_session' };
    }
    return { status: 'backend_error' };
  } catch {
    return { status: 'backend_error' };
  }
}

// Intercept response to handle token expiration, safe GET retries, and Render cold-start status
api.interceptors.response.use(
  (response) => {
    emitApiStatus('ready');
    return response;
  },
  async (error) => {
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      return Promise.reject(error);
    }

    const originalRequest = error.config || {};
    const method = (originalRequest.method || 'get').toLowerCase();
    const status = error.response?.status;
    const isTransient =
      !error.response ||
      error.code === 'ECONNABORTED' ||
      status === 502 ||
      status === 503 ||
      status === 504;

    // Retry only safe, idempotent GET requests (never POST/PUT/PATCH/DELETE)
    if (method === 'get' && isTransient && (originalRequest._getRetryCount || 0) < 2) {
      const retryCount = (originalRequest._getRetryCount || 0) + 1;
      originalRequest._getRetryCount = retryCount;
      emitApiStatus(
        typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'waking',
        'Waking up server...'
      );
      const delayMs = 1500 * Math.pow(2, retryCount - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return api(originalRequest);
    }

    if (!error.response && typeof navigator !== 'undefined' && !navigator.onLine) {
      emitApiStatus('offline', 'You appear to be offline.');
    }

    if (error.response && error.response.status === 405) {
      const msg = 'Render Backend URL is not connected. In your Vercel Project Settings, add VITE_API_URL set to your Render backend URL (e.g. https://your-backend.onrender.com) and Redeploy, or click Configure Backend.';
      error.message = msg;
      if (error.response.data && typeof error.response.data === 'object') {
        error.response.data.message = msg;
      }
    }

    if (error.response && error.response.status === 401) {
      const originalRequest = error.config || {};
      const path = typeof window !== 'undefined' ? window.location.pathname : '';
      const requestUrl = originalRequest.url || '';
      const isAuthRequest = requestUrl.includes('/auth/');
      const isAuthPage =
        path.includes('/login') ||
        path.includes('/register') ||
        path.includes('/forgot-password') ||
        path === '/';

      if (!isAuthRequest && !isAuthPage) {
        if (!originalRequest._retry && supabase) {
          originalRequest._retry = true;
          const syncOutcome = await tryRefreshBackendJwtFromSupabase();

          if (syncOutcome?.status === 'synced' && syncOutcome.token) {
            originalRequest.headers = {
              ...originalRequest.headers,
              Authorization: `Bearer ${syncOutcome.token}`
            };
            return api(originalRequest);
          }

          // Only sign out and redirect to login if Supabase itself has no session or rejected the session
          if (syncOutcome?.status === 'no_session' || syncOutcome?.status === 'invalid_session') {
            try {
              await supabase.auth.signOut();
            } catch {
              // ignore
            }
            localStorage.removeItem('expiry_token');
            localStorage.removeItem('expiry_user');
            window.location.href = '/login?expired=true';
          }

          return Promise.reject(error);
        }

        localStorage.removeItem('expiry_token');
        localStorage.removeItem('expiry_user');
        window.location.href = '/login?expired=true';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
