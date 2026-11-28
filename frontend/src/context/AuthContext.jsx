import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext();

function isValidJwtFormat(token) {
  return typeof token === 'string' && token.split('.').length === 3 && !token.startsWith('local_token_');
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const savedToken = localStorage.getItem('expiry_token');
      if (!isValidJwtFormat(savedToken)) {
        localStorage.removeItem('expiry_token');
        localStorage.removeItem('expiry_user');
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
      return isValidJwtFormat(savedToken) ? savedToken : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(true);

  // Load and verify session on initial mount
  useEffect(() => {
    let isMounted = true;

    async function loadUser() {
      if (token) {
        if (!isValidJwtFormat(token)) {
          localStorage.removeItem('expiry_token');
          localStorage.removeItem('expiry_user');
          if (isMounted) {
            setToken(null);
            setUser(null);
            setLoading(false);
          }
          return;
        }

        try {
          const res = await authService.getProfile();
          if (isMounted && res?.success && res?.user) {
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
      }
      if (isMounted) {
        setLoading(false);
      }
    }

    loadUser();

    return () => {
      isMounted = false;
    };
  }, [token]);

  // Register with Name, Email, and Password via backend API (receives signed JWT)
  const register = async (name, email, password) => {
    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').toLowerCase().trim();

    if (!cleanName || !cleanEmail || !password) {
      throw new Error('Name, email, and password are required.');
    }

    const res = await authService.register({
      name: cleanName,
      email: cleanEmail,
      password
    });

    if (!res?.success || !res?.token || !res?.user) {
      throw new Error(res?.message || 'Registration failed. Please try again.');
    }

    setToken(res.token);
    setUser(res.user);
    localStorage.setItem('expiry_token', res.token);
    localStorage.setItem('expiry_user', JSON.stringify(res.user));

    return { success: true, user: res.user, token: res.token };
  };

  // Login with Email and Password via backend API (receives signed JWT)
  const login = async (email, password) => {
    const cleanEmail = (email || '').toLowerCase().trim();

    if (!cleanEmail || !password) {
      throw new Error('Please enter both email and password.');
    }

    const res = await authService.login({ email: cleanEmail, password });

    if (!res?.success || !res?.token || !res?.user) {
      throw new Error(res?.message || 'Invalid email or password.');
    }

    setToken(res.token);
    setUser(res.user);
    localStorage.setItem('expiry_token', res.token);
    localStorage.setItem('expiry_user', JSON.stringify(res.user));

    return { success: true, user: res.user, token: res.token };
  };

  const logout = () => {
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
