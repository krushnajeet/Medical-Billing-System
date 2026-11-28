import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { useContextShortcuts } from '../context/ShortcutContext';
import {
  Settings,
  Building2,
  Printer,
  ShieldCheck,
  Database,
  Download,
  Upload,
  CheckCircle2,
  QrCode,
  Save,
  Server,
  Palette,
  Shield
} from 'lucide-react';
import { posSound } from '../utils/sound';
import AppearanceSettingsPage from './AppearanceSettingsPage';
import ModuleManagementPage from './ModuleManagementPage';

export default function SettingsPage() {
  const [subTab, setSubTab] = useState('general');
  const [settings, setSettings] = useState({
    storeName: 'Aarogyam Pharmacy & Clinic',
    tagline: 'Retail Pharmacy & Healthcare Solutions',
    address: 'Shop #4, Galaxy Medical Complex, Main Road',
    phone: '+91 98765 43210',
    email: 'contact@aarogyampharmacy.com',
    gstin: '27AAAAA0000A1Z5',
    drugLicense: 'MH-MZ4-142857 / 142858',
    receiptFooter: 'Medicines once sold cannot be returned without bill.',
    printerWidth: '80mm',
    upiVpa: 'aarogyam@upi',
    defaultDiscount: 0,
    enableRoundOff: true
  });
  const [loading, setLoading] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const res = await api.getSettings();
        if (res.success && res.settings) {
          setSettings(res.settings);
        }
      } catch (err) {
        console.error('Failed to load settings:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSave = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    try {
      await api.updateSettings(settings);
      posSound.playSuccess();
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err) {
      alert(`Failed to save settings: ${err.message || 'Server error'}`);
    }
  };

  const handleExportJSON = async () => {
    posSound.playClick();
    try {
      const res = await api.exportDatabase();
      const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Aarogyam_DB_Snapshot_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      alert('Export failed: ' + err.message);
    }
  };

  const handleCreateServerBackup = async () => {
    setBackupLoading(true);
    posSound.playClick();
    try {
      const res = await api.createLocalBackup();
      posSound.playSuccess();
      alert(`Server backup archived successfully: ${res.backupFile || 'Complete'}`);
    } catch (err) {
      alert('Backup failed: ' + err.message);
    } finally {
      setBackupLoading(false);
    }
  };

  // Centralized Shortcuts Registration for Settings
  useContextShortcuts(
    'settings',
    {
      'settings.save': (e) => {
        handleSave(e);
      },
      'settings.backup': () => {
        handleCreateServerBackup();
      },
      'settings.refresh': () => {
        posSound.playClick();
        load();
      }
    },
    [settings]
  );

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto select-none animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>Pharmacy Settings & Governance</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold uppercase">
              System Config
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Store identity, drug license registration, appearance themes & database backups
          </p>
        </div>

        {savedSuccess && subTab === 'general' && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold border border-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Settings Saved!</span>
          </div>
        )}
      </div>

      {/* Settings Sub-Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => {
            posSound.playClick();
            setSubTab('general');
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
            subTab === 'general'
              ? 'bg-slate-900 text-white shadow-md'
              : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Store Profile & Hardware</span>
        </button>

        <button
          type="button"
          onClick={() => {
            posSound.playClick();
            setSubTab('appearance');
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
            subTab === 'appearance'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Palette className="w-4 h-4" />
          <span>Appearance & Customization</span>
        </button>

        <button
          type="button"
          onClick={() => {
            posSound.playClick();
            setSubTab('modules');
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
            subTab === 'modules'
              ? 'bg-indigo-600 text-white shadow-md'
              : 'bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Modules & Access Control</span>
        </button>
      </div>

      {subTab === 'appearance' ? (
        <AppearanceSettingsPage />
      ) : subTab === 'modules' ? (
        <ModuleManagementPage />
      ) : (
        <div className="space-y-6 max-w-5xl">
          <form onSubmit={handleSave} className="space-y-6">
        {/* Pharmacy Profile */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-soft space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Building2 className="w-5 h-5 text-emerald-600" />
            <h3 className="font-extrabold text-slate-900 text-sm">Pharmacy Store Profile</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Pharmacy / Trade Name *</label>
              <input
                type="text"
                required
                value={settings.storeName || ''}
                onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Tagline / Subheading</label>
              <input
                type="text"
                value={settings.tagline || ''}
                onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">GSTIN Number</label>
              <input
                type="text"
                value={settings.gstin || ''}
                onChange={(e) => setSettings({ ...settings, gstin: e.target.value })}
                placeholder="27AAAAA0000A1Z5"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono uppercase"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Drug License Numbers (DL 20B/21B)</label>
              <input
                type="text"
                value={settings.drugLicense || ''}
                onChange={(e) => setSettings({ ...settings, drugLicense: e.target.value })}
                placeholder="MH-MZ4-142857 / 142858"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Contact Phone</label>
              <input
                type="text"
                value={settings.phone || ''}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Store Email Address</label>
              <input
                type="email"
                value={settings.email || ''}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Premises Address</label>
              <input
                type="text"
                value={settings.address || ''}
                onChange={(e) => setSettings({ ...settings, address: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* POS & Thermal Hardware Settings */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-soft space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Printer className="w-5 h-5 text-blue-600" />
            <h3 className="font-extrabold text-slate-900 text-sm">Hardware & Receipt Layout</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Default Paper Roll Width</label>
              <select
                value={settings.printerWidth || '80mm'}
                onChange={(e) => setSettings({ ...settings, printerWidth: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
              >
                <option value="80mm">80mm (Standard Desktop Thermal Printer)</option>
                <option value="58mm">58mm (Compact / Handheld Roll)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Store UPI VPA (for Dynamic QR)</label>
              <input
                type="text"
                value={settings.upiVpa || 'aarogyam@upi'}
                onChange={(e) => setSettings({ ...settings, upiVpa: e.target.value })}
                placeholder="pharmacy@okaxis"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Receipt Footer Note</label>
              <input
                type="text"
                value={settings.receiptFooter || ''}
                onChange={(e) => setSettings({ ...settings, receiptFooter: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>
          </div>
        </div>

        {/* Save Changes Button */}
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-600/30 transition flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>Save All System Configurations</span>
          </button>
        </div>
      </form>

      {/* Database Safety & Snapshot Archive */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/90 shadow-soft space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Database className="w-5 h-5 text-indigo-600" />
          <h3 className="font-extrabold text-slate-900 text-sm">Database Resilience & Disaster Recovery</h3>
        </div>

        <div className="text-xs text-slate-500">
          The database is stored with transactional atomic writes. You can trigger an instant snapshot or download a portable JSON dump for off-site backup.
        </div>

        <div className="flex items-center gap-3 flex-wrap pt-2">
          <button
            onClick={handleExportJSON}
            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition flex items-center gap-2"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Export Portable JSON Backup</span>
          </button>

          <button
            onClick={handleCreateServerBackup}
            disabled={backupLoading}
            className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition flex items-center gap-2"
          >
            <Server className="w-4 h-4 text-slate-600" />
            <span>{backupLoading ? 'Archiving...' : 'Create Server Snapshot'}</span>
          </button>
        </div>
      </div>
      </div>
      )}
    </div>
  );
}
