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
  // 60-second timeout to accommodate Render free-tier cold starts (spins down after 15 min idle)
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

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

async function tryRefreshBackendJwtFromSupabase() {
  if (!supabase) return null;
  if (activeSyncPromise) return activeSyncPromise;

  activeSyncPromise = (async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        return { status: 'no_session' };
      }

      const sbUser = session.user;
      const displayName =
        sbUser?.user_metadata?.full_name ||
        sbUser?.user_metadata?.name ||
        sbUser?.email?.split('@')[0] ||
        'User';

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
          timeout: 60000
        }
      );

      if (res.data?.success && res.data?.token) {
        localStorage.setItem('expiry_token', res.data.token);
        if (res.data.user) {
          localStorage.setItem('expiry_user', JSON.stringify(res.data.user));
        }
        return { status: 'synced', token: res.data.token };
      }
      return { status: 'failed' };
    } catch (err) {
      if (err.response?.status === 401) {
        return { status: 'invalid_session' };
      }
      return { status: 'backend_error' };
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}

// Intercept response to handle token expiration and surface actionable Vercel/Render connection errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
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
