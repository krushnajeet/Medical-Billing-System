import React, { useState } from 'react';
import { Save, RotateCcw } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { posSound } from '../../utils/sound';

export default function GeneralSettings() {
  const { settings, updateCategory } = useSettings();
  const [local, setLocal] = useState(() => settings?.general || {});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const field = (key, label, type = 'text', options = null) => (
    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>
      {options ? (
        <select
          value={local[key] || ''}
          onChange={(e) => setLocal({ ...local, [key]: e.target.value })}
          className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-xs font-medium"
        >
          {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      ) : (
        <input
          type={type}
          value={local[key] || ''}
          onChange={(e) => setLocal({ ...local, [key]: e.target.value })}
          className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
        />
      )}
    </div>
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateCategory('general', local);
      posSound.playSuccess();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      alert('Failed to save: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-100 pb-2">Store Identity</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {field('shopName', 'Store / Pharmacy Name')}
          {field('shopTagline', 'Tagline')}
          {field('shopPhone', 'Primary Phone', 'tel')}
          {field('shopAlternatePhone', 'Alternate Phone', 'tel')}
          {field('shopEmail', 'Email Address', 'email')}
          {field('shopWebsite', 'Website URL', 'url')}
          <div className="sm:col-span-2">{field('shopAddress', 'Full Premises Address')}</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-100 pb-2">Regulatory Licenses</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {field('shopGstin', 'GSTIN')}
          {field('shopDrugLicense', 'Drug License Number')}
          {field('shopFssaiLicense', 'FSSAI License')}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-slate-900 text-sm border-b border-slate-100 pb-2">Regional Settings</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          {field('currency', 'Currency Code', 'text')}
          {field('currencySymbol', 'Currency Symbol')}
          {field('dateFormat', 'Date Format', 'text', [['DD/MM/YYYY', 'DD/MM/YYYY'], ['MM/DD/YYYY', 'MM/DD/YYYY'], ['YYYY-MM-DD', 'YYYY-MM-DD']])}
          {field('timeFormat', 'Time Format', 'text', [['12h', '12-hour (AM/PM)'], ['24h', '24-hour']])}
          {field('language', 'Interface Language', 'text', [['en', 'English'], ['hi', 'Hindi']])}
          {field('fiscalYearStart', 'Fiscal Year Start Month', 'text', [
            ['04','April (Indian FY)'], ['01','January'], ['07','July']
          ])}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition">
          <Save className="w-4 h-4" />
          {saving ? 'Saving…' : 'Save General Settings'}
        </button>
        {saved && <span className="text-xs text-emerald-600 font-bold">✓ Saved!</span>}
      </div>
    </div>
  );
}
