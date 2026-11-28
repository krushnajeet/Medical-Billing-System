import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getToken, setToken, getCurrentUserFromStorage, setCurrentUserInStorage } from '../api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getCurrentUserFromStorage() || null);
  const [token, setAuthToken] = useState(() => getToken() || '');
  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(getToken() && getCurrentUserFromStorage()));
  const [effectivePermissions, setEffectivePermissions] = useState({});
  const [loading, setLoading] = useState(true);

  // Validate active session against backend on load
  const validateSession = useCallback(async () => {
    const existingToken = getToken();
    if (!existingToken) {
      setUser(null);
      setIsAuthenticated(false);
      setEffectivePermissions({});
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
      // Token is invalid, expired, or account deactivated -> clear session
      setToken('');
      setCurrentUserInStorage(null);
      setAuthToken('');
      setUser(null);
      setIsAuthenticated(false);
      setEffectivePermissions({});
    } finally {
      setLoading(false);
    }
  }, []);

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

  const refreshSession = async () => {
    await validateSession();
  };

  // Global window bridge for external or separately bundled login components
  useEffect(() => {
    window.AarogyamSession = {
      setSession,
      clearSession,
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
