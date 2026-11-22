import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext();

function getLocalUsers() {
  try {
    return JSON.parse(localStorage.getItem('local_registered_users') || '[]');
  } catch {
    return [];
  }
}

function saveLocalUsers(users) {
  try {
    localStorage.setItem('local_registered_users', JSON.stringify(users));
  } catch (err) {
    console.error('Failed to save to localStorage:', err);
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('expiry_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => {
    try {
      return localStorage.getItem('expiry_token');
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
        // If connected to a backend server and not using a local-only token, refresh profile
        if (!token.startsWith('local_token_')) {
          try {
            const res = await authService.getProfile();
            if (isMounted && res?.success && res?.user) {
              setUser(res.user);
              localStorage.setItem('expiry_user', JSON.stringify(res.user));
            }
          } catch (err) {
            console.warn('Backend profile refresh skipped, using saved local user session.');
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

  // Register with Name, Email, and Password (Saved in localStorage & synced with DB if connected)
  const register = async (name, email, password) => {
    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').toLowerCase().trim();

    if (!cleanName || !cleanEmail || !password) {
      throw new Error('Name, email, and password are required.');
    }

    // 1. Check local users
    const localUsers = getLocalUsers();
    if (localUsers.some(u => u.email === cleanEmail)) {
      throw new Error('An account with this email already exists.');
    }

    // 2. Prepare local user entry
    const newLocalUser = {
      id: Date.now(),
      name: cleanName,
      email: cleanEmail,
      password: password,
      createdAt: new Date().toISOString()
    };

    localUsers.push(newLocalUser);
    saveLocalUsers(localUsers);

    let sessionToken = `local_token_${newLocalUser.id}_${Date.now()}`;
    let sessionUser = {
      id: newLocalUser.id,
      name: newLocalUser.name,
      email: newLocalUser.email,
      createdAt: newLocalUser.createdAt
    };

    // 3. Try registering with backend database API if available
    try {
      const res = await authService.register({
        name: cleanName,
        email: cleanEmail,
        password
      });

      if (res?.success && res?.token) {
        sessionToken = res.token;
        if (res.user) {
          sessionUser = res.user;
        }
      }
    } catch (apiErr) {
      console.warn('Backend API unavailable or slow, saved session locally:', apiErr.message);
      if (apiErr.response?.data?.message?.toLowerCase().includes('already exists')) {
        saveLocalUsers(localUsers.filter(u => u.email !== cleanEmail));
        throw new Error('An account with this email already exists.');
      }
    }

    // 4. Save session to localStorage
    setToken(sessionToken);
    setUser(sessionUser);
    localStorage.setItem('expiry_token', sessionToken);
    localStorage.setItem('expiry_user', JSON.stringify(sessionUser));

    return { success: true, user: sessionUser, token: sessionToken };
  };

  // Login with Email and Password (Checks backend DB or local storage)
  const login = async (email, password) => {
    const cleanEmail = (email || '').toLowerCase().trim();

    if (!cleanEmail || !password) {
      throw new Error('Please enter both email and password.');
    }

    let sessionToken = null;
    let sessionUser = null;

    // 1. Try backend API login
    try {
      const res = await authService.login({ email: cleanEmail, password });
      if (res?.success && res?.token) {
        sessionToken = res.token;
        sessionUser = res.user;
      }
    } catch (apiErr) {
      console.warn('Backend API login skipped/failed, verifying locally:', apiErr.message);
    }

    // 2. Fall back to local registered users if backend is asleep or offline
    if (!sessionToken || !sessionUser) {
      const localUsers = getLocalUsers();
      const localMatch = localUsers.find(
        u => u.email === cleanEmail && u.password === password
      );

      if (!localMatch) {
        throw new Error('Invalid email or password.');
      }

      sessionToken = `local_token_${localMatch.id}`;
      sessionUser = {
        id: localMatch.id,
        name: localMatch.name,
        email: localMatch.email,
        createdAt: localMatch.createdAt
      };
    }

    // 3. Save active session to localStorage
    setToken(sessionToken);
    setUser(sessionUser);
    localStorage.setItem('expiry_token', sessionToken);
    localStorage.setItem('expiry_user', JSON.stringify(sessionUser));

    return { success: true, user: sessionUser, token: sessionToken };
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

    // Update in local registered users array as well
    const localUsers = getLocalUsers();
    const updatedUsers = localUsers.map(u =>
      u.email === user?.email ? { ...u, ...updatedData } : u
    );
    saveLocalUsers(updatedUsers);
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
