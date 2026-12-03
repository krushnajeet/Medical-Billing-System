import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api';

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.getAppSettings();
      if (res?.success) {
        setSettings(res.settings);
      }
    } catch (err) {
      console.warn('Failed to load app settings:', err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const updateCategory = useCallback(async (category, updates) => {
    try {
      const res = await api.updateAppSettingsCategory(category, updates);
      if (res?.success) {
        setSettings((prev) => ({
          ...prev,
          [category]: { ...(prev?.[category] || {}), ...updates },
        }));
        return true;
      }
    } catch (err) {
      console.error(`Failed to update settings category '${category}':`, err.message);
      throw err;
    }
    return false;
  }, []);

  const updateAll = useCallback(async (data) => {
    try {
      const res = await api.updateAppSettings(data);
      if (res?.success) {
        setSettings(res.settings);
        return true;
      }
    } catch (err) {
      console.error('Failed to update all settings:', err.message);
      throw err;
    }
    return false;
  }, []);

  const resetCategory = useCallback(async (category) => {
    try {
      const res = await api.resetAppSettings(category);
      if (res?.success) {
        setSettings(res.settings);
        return true;
      }
    } catch (err) {
      console.error(`Failed to reset settings category '${category}':`, err.message);
      throw err;
    }
    return false;
  }, []);

  // Dot-notation getter: useSetting('billing.invoicePrefix')
  const getSetting = useCallback((dotKey, defaultValue = null) => {
    if (!settings) return defaultValue;
    const parts = dotKey.split('.');
    let node = settings;
    for (const part of parts) {
      if (node == null) return defaultValue;
      node = node[part];
    }
    return node ?? defaultValue;
  }, [settings]);

  return (
    <SettingsContext.Provider value={{
      settings,
      loading,
      error,
      loadSettings,
      updateCategory,
      updateAll,
      resetCategory,
      getSetting,
    }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}

export function useSetting(dotKey, defaultValue = null) {
  const { getSetting } = useSettings();
  return getSetting(dotKey, defaultValue);
}
