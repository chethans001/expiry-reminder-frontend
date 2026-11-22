import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';
import { isBackendConfigured, saveBackendApiUrl, getSavedBackendApiUrl } from '../services/api';
import {
  signInWithGoogle,
  signOutSupabase,
  onSupabaseAuthStateChange,
  getSupabaseSession,
  getSupabaseClient,
  isSupabaseConfigured,
  saveSupabaseCredentials,
  getSupabaseCredentials
} from '../services/supabase';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('expiry_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('expiry_token'));

  // Detect whether an OAuth return is present in URL hash or query params
  const hasOAuthCallback = typeof window !== 'undefined' && (
    window.location.hash.includes('access_token=') ||
    window.location.hash.includes('error=') ||
    window.location.search.includes('code=') ||
    window.location.search.includes('error=')
  );

  // Extract explicit OAuth error message if present in URL
  const [oauthError, setOauthError] = useState(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash;
      const search = window.location.search;
      if (hash.includes('error=')) {
        const params = new URLSearchParams(hash.replace(/^#/, ''));
        return params.get('error_description') || params.get('error') || '';
      }
      if (search.includes('error=')) {
        const params = new URLSearchParams(search);
        return params.get('error_description') || params.get('error') || '';
      }
    }
    return '';
  });

  const [loading, setLoading] = useState(true);

  // Load existing session on mount (only when not processing an incoming OAuth callback)
  useEffect(() => {
    let isMounted = true;

    async function loadUser() {
      if (hasOAuthCallback) {
        // Let the Supabase auth listener handle OAuth token exchange and backend sync
        return;
      }

      if (token) {
        try {
          const res = await authService.getProfile();
          if (isMounted && res.success && res.user) {
            setUser(res.user);
            localStorage.setItem('expiry_user', JSON.stringify(res.user));
          }
        } catch (err) {
          console.error('Failed to authenticate session:', err);
          if (isMounted) {
            setToken(null);
            setUser(null);
            localStorage.removeItem('expiry_token');
            localStorage.removeItem('expiry_user');
          }
        }
      }
      if (isMounted) {
        setLoading(false);
      }
    }

    loadUser();

    return () => {
      isMounted = false;
    };
  }, [token, hasOAuthCallback]);

  // Synchronize authenticated Supabase session with our backend and database
  const syncSessionWithBackend = async (session) => {
    if (!session?.user || !session?.access_token) return;

    const supaUser = session.user;
    const email = supaUser.email;
    const name =
      supaUser.user_metadata?.full_name ||
      supaUser.user_metadata?.name ||
      supaUser.user_metadata?.user_name ||
      email?.split('@')[0];
    const avatar =
      supaUser.user_metadata?.avatar_url ||
      supaUser.user_metadata?.picture ||
      null;

    if (!email) return;

    if (!isBackendConfigured()) {
      setOauthError(
        'Render Backend URL is not configured. Please add VITE_API_URL in your Vercel Project Settings (e.g. https://your-backend.onrender.com) and Redeploy, or click "Configure Backend".'
      );
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const syncRes = await authService.syncSupabaseUser({
        supabaseToken: session.access_token,
        email,
        name,
        avatar,
        supabaseId: supaUser.id
      });

      if (syncRes.success && syncRes.token) {
        setToken(syncRes.token);
        setUser(syncRes.user);
        localStorage.setItem('expiry_token', syncRes.token);
        localStorage.setItem('expiry_user', JSON.stringify(syncRes.user));
        setOauthError('');

        // Clean URL hash and query parameters
        if (typeof window !== 'undefined') {
          const cleanPath = window.location.pathname;
          window.history.replaceState({}, document.title, cleanPath);

          // Route to dashboard if currently on landing or login page
          if (cleanPath === '/' || cleanPath === '/login' || cleanPath === '/register') {
            window.location.href = '/dashboard';
          }
        }
      }
    } catch (syncErr) {
      console.error('Failed to sync Supabase user with backend:', syncErr);
      let errMsg = syncErr.response?.data?.message || syncErr.message;
      if (syncErr.response?.status === 405 || errMsg?.includes('405')) {
        errMsg = 'Render Backend URL is not connected on Vercel. In Vercel Project Settings, add VITE_API_URL set to your Render backend URL (e.g. https://your-backend.onrender.com) and Redeploy, or click "Configure Backend".';
      }
      setOauthError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  // Listen for Supabase OAuth redirects (Google Login) & handle PKCE flow
  useEffect(() => {
    let timeoutId = null;
    let isCancelled = false;

    if (hasOAuthCallback) {
      // Safety timeout in case OAuth is cancelled or network fails
      timeoutId = setTimeout(() => {
        if (!isCancelled) setLoading(false);
      }, 9000);
    }

    // 1. Direct PKCE code exchange if ?code= is present in URL
    async function checkPKCEorActiveSession() {
      try {
        const client = getSupabaseClient();
        if (!client) return;

        if (typeof window !== 'undefined' && window.location.search.includes('code=')) {
          const params = new URLSearchParams(window.location.search);
          const code = params.get('code');
          if (code) {
            const { data, error } = await client.auth.exchangeCodeForSession(code);
            if (data?.session && !isCancelled) {
              await syncSessionWithBackend(data.session);
              return;
            }
          }
        }

        // Also check if an active session already exists in client
        const session = await getSupabaseSession();
        if (session?.user && session?.access_token && !isCancelled) {
          await syncSessionWithBackend(session);
        }
      } catch (err) {
        console.warn('PKCE/session check error:', err);
      }
    }

    checkPKCEorActiveSession();

    // 2. Auth State Listener
    const unsubscribe = onSupabaseAuthStateChange(async (event, session) => {
      if (session?.user && session?.access_token) {
        await syncSessionWithBackend(session);
      } else if (hasOAuthCallback && event !== 'INITIAL_SESSION') {
        if (timeoutId) clearTimeout(timeoutId);
        setLoading(false);
      }
    });

    return () => {
      isCancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      unsubscribe();
    };
  }, [hasOAuthCallback]);

  const loginWithGoogle = async () => {
    return await signInWithGoogle();
  };

  const login = async (email, password) => {
    const res = await authService.login({ email, password });
    if (res.success && res.token) {
      setToken(res.token);
      setUser(res.user);
      localStorage.setItem('expiry_token', res.token);
      localStorage.setItem('expiry_user', JSON.stringify(res.user));
    }
    return res;
  };

  const register = async (name, email, password) => {
    const res = await authService.register({ name, email, password });
    if (res.success && res.token) {
      setToken(res.token);
      setUser(res.user);
      localStorage.setItem('expiry_token', res.token);
      localStorage.setItem('expiry_user', JSON.stringify(res.user));
    }
    return res;
  };

  const logout = async () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('expiry_token');
    localStorage.removeItem('expiry_user');
    await signOutSupabase();
  };

  const updateUser = (updatedData) => {
    const updated = { ...user, ...updatedData };
    setUser(updated);
    localStorage.setItem('expiry_user', JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        loading,
        login,
        register,
        loginWithGoogle,
        isSupabaseConfigured,
        saveSupabaseCredentials,
        getSupabaseCredentials,
        isBackendConfigured,
        saveBackendApiUrl,
        getSavedBackendApiUrl,
        syncSessionWithBackend,
        oauthError,
        setOauthError,
        logout,
        updateUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
