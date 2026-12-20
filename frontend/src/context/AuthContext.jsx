import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { authService } from '../services/authService';
import { supabase, getSupabaseClient } from '../services/supabase';

const AuthContext = createContext();

function isValidJwtFormat(token) {
  return typeof token === 'string' && token.split('.').length === 3 && !token.startsWith('local_token_');
}

function isJwtUnexpired(token) {
  if (!isValidJwtFormat(token)) return false;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    if (typeof payload.exp === 'number') {
      return payload.exp * 1000 > Date.now();
    }
    return true;
  } catch {
    return false;
  }
}

function hasStoredSupabaseSession() {
  try {
    return Object.keys(localStorage).some(
      (k) => k.startsWith('sb-') && k.endsWith('-auth-token') && Boolean(localStorage.getItem(k))
    );
  } catch {
    return false;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const savedToken = localStorage.getItem('expiry_token');
      if (!isJwtUnexpired(savedToken)) {
        if (savedToken && !isValidJwtFormat(savedToken)) {
          localStorage.removeItem('expiry_token');
          localStorage.removeItem('expiry_user');
        }
        return null;
      }
      const saved = localStorage.getItem('expiry_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => {
    try {
      const savedToken = localStorage.getItem('expiry_token');
      return isJwtUnexpired(savedToken) ? savedToken : null;
    } catch {
      return null;
    }
  });

  // Do not block UI if we already have a non-expired JWT + user, or if the user is clearly logged out
  const [loading, setLoading] = useState(() => {
    try {
      const savedToken = localStorage.getItem('expiry_token');
      const savedUser = localStorage.getItem('expiry_user');
      if (isJwtUnexpired(savedToken) && savedUser) {
        return false;
      }
      return Boolean(savedToken) || hasStoredSupabaseSession();
    } catch {
      return false;
    }
  });

  const syncInFlightRef = useRef(null);
  const syncAccessTokenRef = useRef(null);

  const syncSessionWithBackend = async (session, fallbackName = '') => {
    if (!session?.access_token || !session?.user) {
      throw new Error('Authentication session is missing.');
    }

    if (syncInFlightRef.current && syncAccessTokenRef.current === session.access_token) {
      return syncInFlightRef.current;
    }

    const sbUser = session.user;
    const nameFromMeta =
      sbUser.user_metadata?.full_name ||
      sbUser.user_metadata?.name ||
      fallbackName ||
      sbUser.email?.split('@')[0] ||
      'User';

    syncAccessTokenRef.current = session.access_token;
    const syncPromise = (async () => {
      let syncRes;
      try {
        syncRes = await authService.syncSupabaseUser(session.access_token, {
          name: nameFromMeta,
          email: sbUser.email
        });
      } catch (syncErr) {
        const syncMsg =
          syncErr?.response?.data?.message ||
          syncErr?.message ||
          'Unable to reach backend server to synchronize your account.';
        const err = new Error(`Backend account sync failed: ${syncMsg}`);
        err.status = syncErr?.response?.status;
        throw err;
      }

      if (!syncRes?.success || !syncRes?.token || !syncRes?.user) {
        throw new Error(
          syncRes?.message || 'Backend account sync failed. Please try logging in again.'
        );
      }

      const sessionToken = syncRes.token;
      const sessionUser = syncRes.user;

      setToken(sessionToken);
      setUser(sessionUser);
      localStorage.setItem('expiry_token', sessionToken);
      localStorage.setItem('expiry_user', JSON.stringify(sessionUser));

      return { token: sessionToken, user: sessionUser };
    })().finally(() => {
      if (syncInFlightRef.current === syncPromise) {
        syncInFlightRef.current = null;
        syncAccessTokenRef.current = null;
      }
    });

    syncInFlightRef.current = syncPromise;
    return syncPromise;
  };

  // Load and verify session on initial mount + listen for Supabase auth state changes
  useEffect(() => {
    let isMounted = true;

    async function initAuth() {
      try {
        if (supabase) {
          const { data: { session } } = await supabase.auth.getSession();
          if (session && isMounted) {
            const existingToken = localStorage.getItem('expiry_token');
            const needsBackendSync =
              !isJwtUnexpired(existingToken) || existingToken === session.access_token;

            if (needsBackendSync) {
              try {
                await syncSessionWithBackend(session);
              } catch (syncErr) {
                console.warn('Initial backend session sync failed:', syncErr.message);
                const status = syncErr?.status ?? syncErr?.response?.status;
                if (isMounted && (status === 401 || status === 403 || !isJwtUnexpired(existingToken))) {
                  localStorage.removeItem('expiry_token');
                  localStorage.removeItem('expiry_user');
                  setToken(null);
                  setUser(null);
                }
              }
            } else {
              try {
                const res = await authService.getProfile();
                if (isMounted && res?.success && res?.user) {
                  setUser(res.user);
                  localStorage.setItem('expiry_user', JSON.stringify(res.user));
                }
              } catch (err) {
                if (err.response?.status === 401 && isMounted) {
                  try {
                    await syncSessionWithBackend(session);
                  } catch (syncErr) {
                    console.warn('Backend session re-sync failed:', syncErr.message);
                    const status = syncErr?.status ?? syncErr?.response?.status;
                    if (isMounted && (status === 401 || status === 403)) {
                      localStorage.removeItem('expiry_token');
                      localStorage.removeItem('expiry_user');
                      setToken(null);
                      setUser(null);
                    }
                  }
                }
              }
            }
          } else if (isMounted) {
            // Fallback: if a valid backend JWT exists in localStorage, validate it before clearing
            const existingToken = localStorage.getItem('expiry_token');
            if (isJwtUnexpired(existingToken)) {
              try {
                const res = await authService.getProfile();
                if (isMounted && res?.success && res?.user) {
                  setToken(existingToken);
                  setUser(res.user);
                  localStorage.setItem('expiry_user', JSON.stringify(res.user));
                }
              } catch (err) {
                if (err.response?.status === 401 && isMounted) {
                  localStorage.removeItem('expiry_token');
                  localStorage.removeItem('expiry_user');
                  setToken(null);
                  setUser(null);
                }
              }
            } else {
              localStorage.removeItem('expiry_token');
              localStorage.removeItem('expiry_user');
              setToken(null);
              setUser(null);
            }
          }
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    initAuth();

    let subscription = null;
    if (supabase) {
      const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (!isMounted) return;
        if (event === 'SIGNED_OUT') {
          setToken(null);
          setUser(null);
          localStorage.removeItem('expiry_token');
          localStorage.removeItem('expiry_user');
        } else if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session) {
          const existingToken = localStorage.getItem('expiry_token');
          if (!isJwtUnexpired(existingToken) || existingToken === session.access_token || event === 'TOKEN_REFRESHED') {
            try {
              await syncSessionWithBackend(session);
            } catch (syncErr) {
              console.warn('Auth state backend sync warning:', syncErr.message);
            }
          }
        }
      });
      subscription = data?.subscription;
    }

    return () => {
      isMounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  // Register with Name, Email, and Password using Supabase Auth
  const register = async (name, email, password) => {
    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').toLowerCase().trim();

    if (!cleanName || !cleanEmail || !password) {
      throw new Error('Name, email, and password are required.');
    }

    const client = getSupabaseClient();
    const { data, error } = await client.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: cleanName
        }
      }
    });

    if (error) {
      throw new Error(error.message);
    }

    if (data?.session) {
      const synced = await syncSessionWithBackend(data.session, cleanName);
      return {
        success: true,
        requiresEmailConfirmation: false,
        user: synced.user,
        token: synced.token
      };
    }

    return {
      success: true,
      requiresEmailConfirmation: true,
      message: 'Account created! Please check your email to confirm your account before signing in.'
    };
  };

  // Login with Email and Password using Supabase Auth
  const login = async (email, password) => {
    const cleanEmail = (email || '').toLowerCase().trim();

    if (!cleanEmail || !password) {
      throw new Error('Please enter both email and password.');
    }

    const client = getSupabaseClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: cleanEmail,
      password
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data?.session) {
      throw new Error('Unable to establish an active session. Please check if your email is confirmed.');
    }

    const synced = await syncSessionWithBackend(data.session);
    return { success: true, user: synced.user, token: synced.token };
  };

  // Logout without deleting any user product data
  const logout = async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.warn('Supabase signOut warning:', err.message);
      }
    }
    setToken(null);
    setUser(null);
    localStorage.removeItem('expiry_token');
    localStorage.removeItem('expiry_user');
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
