import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';
import { posSound } from '../../utils/sound';

function Toggle({ label, desc, checked, onChange }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer">
      <div className="relative mt-0.5">
        <input type="checkbox" className="sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <div className={`w-10 h-5 rounded-full transition-colors ${checked ? 'bg-emerald-500' : 'bg-slate-300'}`}></div>
        <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${checked ? 'translate-x-5' : ''}`}></div>
      </div>
      <div>
        <div className="text-xs font-bold text-slate-800">{label}</div>
        {desc && <div className="text-xs text-slate-500">{desc}</div>}
      </div>
    </label>
  );
}

export default function InventorySettings() {
  const { settings, updateCategory } = useSettings();
  const [local, setLocal] = useState(() => settings?.inventory || {});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const numField = (key, label) => (
    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>
      <input type="number" value={local[key] ?? 0} onChange={(e) => setLocal({ ...local, [key]: parseFloat(e.target.value) || 0 })}
        className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs" />
    </div>
  );

  const toggle = (key, label, desc) => (
    <Toggle key={key} label={label} desc={desc} checked={!!local[key]}
      onChange={(v) => setLocal({ ...local, [key]: v })} />
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateCategory('inventory', local);
      posSound.playSuccess();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) { alert('Save failed: ' + err.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-2">Stock Thresholds</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          {numField('lowStockThreshold', 'Low Stock Alert (units)')}
          {numField('criticalStockThreshold', 'Critical Stock (units)')}
          {numField('reorderQuantityMultiplier', 'Reorder Qty Multiplier (×)')}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-2">Expiry Alerts</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          {numField('expiryWarningDays', 'Early Warning (days)')}
          {numField('expiryAlertDays', 'Alert (days)')}
          {numField('expiryCriticalDays', 'Critical (days)')}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-2">Stock Method & Rules</h3>
        <div className="mb-3 text-xs">
          <label className="block font-bold text-slate-700 mb-1">Default Stock Issue Method</label>
          <select value={local.defaultStockMethod || 'FEFO'}
            onChange={(e) => setLocal({ ...local, defaultStockMethod: e.target.value })}
            className="px-3 py-2 border border-slate-300 rounded-xl bg-white text-xs font-medium w-48">
            <option value="FEFO">FEFO (Expiry First)</option>
            <option value="FIFO">FIFO (First In First Out)</option>
            <option value="LIFO">LIFO (Last In First Out)</option>
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {toggle('enableBatchTracking', 'Enable Batch Tracking', 'Track individual batch numbers')}
          {toggle('allowNegativeStock', 'Allow Negative Stock', 'Let stock go below zero')}
          {toggle('autoDeductStock', 'Auto-deduct on Sale', 'Automatically reduce stock on each sale')}
          {toggle('enableRackManagement', 'Enable Rack Management', 'Track shelf/rack locations')}
          {toggle('reorderAlertEnabled', 'Reorder Alerts', 'Show alerts when stock reaches reorder level')}
          {toggle('trackOpenedPacks', 'Track Opened Packs', 'Track partially used pack quantities')}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition">
          <Save className="w-4 h-4" />
          {saving ? 'Saving…' : 'Save Inventory Settings'}
        </button>
        {saved && <span className="text-xs text-emerald-600 font-bold">✓ Saved!</span>}
      </div>
    </div>
  );
}
