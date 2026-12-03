import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getToken, setToken, getCurrentUserFromStorage, setCurrentUserInStorage } from '../api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getCurrentUserFromStorage() || null);
  const [token, setAuthToken] = useState(() => getToken() || '');
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getToken() && getCurrentUserFromStorage()));
  const [effectivePermissions, setEffectivePermissions] = useState({});
  const [loading, setLoading] = useState(true);

  // Auto-login as Admin helper for default application workstation session
  const autoLoginAsAdmin = useCallback(async () => {
    try {
      const res = await api.login('admin', 'admin123');
      if (res.success && res.token) {
        setToken(res.token);
        setAuthToken(res.token);
        const adminUser = res.user || {
          username: 'admin',
          fullName: 'System Administrator',
          role: 'ADMIN',
          isActive: true
        };
        setUser(adminUser);
        setCurrentUserInStorage(adminUser);
        setIsAuthenticated(true);
        setEffectivePermissions(res.session?.assignedPermissions || {});
        return true;
      }
    } catch (err) {
      console.warn('Auto-admin login error:', err.message);
    }
    return false;
  }, []);

  // Validate active session against backend on load
  const validateSession = useCallback(async () => {
    const existingToken = getToken();
    if (!existingToken) {
      // Default workstation session: Auto-authenticate as Admin
      const autoOk = await autoLoginAsAdmin();
      if (!autoOk) {
        setUser(null);
        setIsAuthenticated(false);
        setEffectivePermissions({});
      }
      setLoading(false);
      return;
    }

    try {
      const res = await api.getMyEffectivePermissions();
      if (res.success && res.user) {
        setUser(res.user);
        setCurrentUserInStorage(res.user);
        setIsAuthenticated(true);
        setEffectivePermissions(res.effectivePermissions || {});
      } else {
        throw new Error('Session validation failed');
      }
    } catch {
      // If stored token expired or invalidated, fallback to default Admin session
      const autoOk = await autoLoginAsAdmin();
      if (!autoOk) {
        setToken('');
        setCurrentUserInStorage(null);
        setAuthToken('');
        setUser(null);
        setIsAuthenticated(false);
        setEffectivePermissions({});
      }
    } finally {
      setLoading(false);
    }
  }, [autoLoginAsAdmin]);

  useEffect(() => {
    validateSession();
  }, [validateSession]);

  /**
   * Main Login Integration Contract Interface
   * Called by the user's separately developed login module to supply an authenticated session.
   *
   * @param {Object} sessionPayload
   *   @param {string} sessionPayload.token - JWT Bearer token
   *   @param {Object} sessionPayload.user - User details { userId, username, fullName, role, isActive }
   *   @param {Object} [sessionPayload.session] - Optional session contract details
   */
  const setSession = (sessionPayload) => {
    if (!sessionPayload || !sessionPayload.token) {
      console.error('Invalid session payload supplied to setSession');
      return false;
    }

    const authToken = sessionPayload.token;
    const userData = sessionPayload.user || sessionPayload.session || {};

    setToken(authToken);
    setAuthToken(authToken);
    setUser(userData);
    setCurrentUserInStorage(userData);
    setIsAuthenticated(true);

    if (sessionPayload.session?.assignedPermissions) {
      setEffectivePermissions(sessionPayload.session.assignedPermissions);
    } else {
      validateSession();
    }
    return true;
  };

  /**
   * Log in with username and password
   */
  const login = async (username, password) => {
    const res = await api.login(username, password);
    if (res.success && res.token) {
      setToken(res.token);
      setAuthToken(res.token);
      const userData = res.user || res.session || {};
      setUser(userData);
      setCurrentUserInStorage(userData);
      setIsAuthenticated(true);
      if (res.session?.assignedPermissions) {
        setEffectivePermissions(res.session.assignedPermissions);
      } else {
        try {
          const permRes = await api.getMyEffectivePermissions();
          if (permRes.success) setEffectivePermissions(permRes.effectivePermissions || {});
        } catch {}
      }
      return userData;
    }
    throw new Error(res.error || res.detail || 'Login failed');
  };

  /**
   * Invalidate and clear current session
   */
  const clearSession = () => {
    setToken('');
    setCurrentUserInStorage(null);
    setAuthToken('');
    setUser(null);
    setIsAuthenticated(false);
    setEffectivePermissions({});
  };

  const logout = () => {
    clearSession();
  };

  const refreshSession = async () => {
    await validateSession();
  };

  // Global window bridge for external or separately bundled login components
  useEffect(() => {
    window.AarogyamSession = {
      setSession,
      clearSession,
      login,
      logout,
      getSession: () => ({ user, token, isAuthenticated, effectivePermissions }),
      refreshSession
    };
    return () => {
      delete window.AarogyamSession;
    };
  }, [user, token, isAuthenticated, effectivePermissions]);

  // Architectural Query Interfaces
  const getCurrentUser = () => user;
  const getUserRole = () => (user?.role || '').toUpperCase().trim() || null;
  const isUserAuthenticated = () => Boolean(isAuthenticated && user);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: isUserAuthenticated(),
        effectivePermissions,
        loading,
        login,
        logout,
        setSession,
        clearSession,
        refreshSession,
        getCurrentUser,
        getUserRole,
        isUserAuthenticated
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
