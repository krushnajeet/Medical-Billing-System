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

export default function BillingSettings() {
  const { settings, updateCategory } = useSettings();
  const [local, setLocal] = useState(() => settings?.billing || {});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const field = (key, label, type = 'text', options = null) => (
    <div>
      <label className="block text-xs font-bold text-slate-700 mb-1">{label}</label>
      {options ? (
        <select value={local[key] ?? ''} onChange={(e) => setLocal({ ...local, [key]: e.target.value })}
          className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-xs font-medium">
          {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      ) : (
        <input type={type} value={local[key] ?? ''} onChange={(e) => {
          const val = type === 'number' ? (parseFloat(e.target.value) || 0) : e.target.value;
          setLocal({ ...local, [key]: val });
        }} className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs" />
      )}
    </div>
  );

  const toggle = (key, label, desc) => (
    <Toggle key={key} label={label} desc={desc} checked={!!local[key]}
      onChange={(v) => setLocal({ ...local, [key]: v })} />
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateCategory('billing', local);
      posSound.playSuccess();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) { alert('Save failed: ' + err.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-2">Invoice Numbering</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          {field('invoicePrefix', 'Invoice Prefix')}
          {field('invoiceStartNumber', 'Starting Number', 'number')}
          {field('returnVoucherPrefix', 'Return Voucher Prefix')}
          {field('debitNotePrefix', 'Debit Note Prefix')}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-2">Tax & Pricing</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          {field('defaultGstRate', 'Default GST Rate (%)', 'number')}
          {field('defaultDiscount', 'Default Discount (%)', 'number')}
          {field('roundOffMethod', 'Round-off Method', 'text', [
            ['nearest','Round to Nearest'],['up','Always Round Up'],['down','Always Round Down']
          ])}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {toggle('enableRoundOff','Enable Round-off','Round the final bill total')}
          {toggle('enableCreditSales','Allow Credit Sales','Let customers pay later')}
          {toggle('enableMultiplePaymentModes','Multiple Payment Modes','Cash + UPI + Card split payments')}
          {toggle('requireDoctorForScheduleH','Require Doctor for Schedule H','Mandate doctor name for restricted medicines')}
          {toggle('requirePrescriptionScan','Require Prescription Scan','Ask for uploaded prescription image')}
          {toggle('printDuplicate','Print Duplicate Copy','Print two copies automatically')}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-2">Credit Limits</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {field('maxCreditDays', 'Max Credit Days', 'number')}
          {field('maxCreditAmount', 'Max Credit Amount (₹)', 'number')}
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-2">Receipt & Printer</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          {field('thermalPrinterWidth', 'Thermal Paper Width', 'text', [['80mm','80mm (Standard)'],['58mm','58mm (Compact)']])}
          {field('paperSize', 'Paper Size', 'text', [['A4','A4'],['A5','A5'],['Letter','Letter']])}
          {field('upiVpa', 'UPI VPA (for QR Code)')}
          {toggle('showUpiQr','Show UPI QR on Receipt','')}
          <div className="sm:col-span-2">{field('printHeader', 'Receipt Header (optional)')}</div>
          <div className="sm:col-span-2">{field('printFooter', 'Receipt Footer Note')}</div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition">
          <Save className="w-4 h-4" />
          {saving ? 'Saving…' : 'Save Billing Settings'}
        </button>
        {saved && <span className="text-xs text-emerald-600 font-bold">✓ Saved!</span>}
      </div>
    </div>
  );
}
