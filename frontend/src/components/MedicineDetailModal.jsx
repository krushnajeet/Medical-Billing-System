import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  Pill,
  X,
  Boxes,
  Calendar,
  Building2,
  DollarSign,
  Tag,
  MapPin,
  Clock,
  History,
  FileText,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  RotateCcw,
  Edit,
  ShoppingCart
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function MedicineDetailModal({
  isOpen,
  onClose,
  medicine,
  onEdit,
  onAdjustStock
}) {
  if (!isOpen || !medicine) return null;

  const [activeTab, setActiveTab] = useState('batches'); // 'batches', 'history', 'sales'
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);

  // Keyboard navigation: Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!medicine) return;
    setLoading(true);
    const medId = medicine.id || medicine.medicineId;
    api.getMedicine(medId)
      .then((res) => {
        if (res.success) {
          setDetails(res);
        }
      })
      .catch((err) => {
        console.error('Error fetching medicine details:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [medicine]);

  const medData = details?.medicine || medicine;
  const batches = details?.batches || [];
  const ledger = details?.inventoryLedger || [];
  const salesHistory = details?.salesHistory || [];

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
      <div
        className="relative w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
        style={{
          boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. FIXED HEADER (shrink-0) */}
        <div className="shrink-0 bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950 px-5 sm:px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 shrink-0">
              <Pill className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-lg sm:text-xl text-white leading-tight">
                  {medData.name || getWindowTitle(WINDOW_IDS.MEDICINE_DETAILS, 'Medicine Details')}
                </h3>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-bold border border-blue-400/30">
                  {medData.medicineId || medData.id}
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  medData.status === 'ACTIVE' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700 text-slate-300'
                }`}>
                  {medData.status}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                {medData.genericName || 'Pharmaceutical Formulation'} • {medData.category} • {medData.manufacturer || 'Manufacturer unspecified'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/25 text-white flex items-center justify-center transition active:scale-95"
            title="Close (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 2. TAB NAVIGATION STRIP (shrink-0) */}
        <div className="shrink-0 bg-slate-50 border-b border-slate-200 px-5 sm:px-6 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('batches')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 ${
                activeTab === 'batches'
                  ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-600'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>Batches &amp; Inventory ({batches.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 ${
                activeTab === 'history'
                  ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-600'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Stock Ledger ({ledger.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sales')}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1.5 ${
                activeTab === 'sales'
                  ? 'bg-blue-600 text-white shadow-sm ring-1 ring-blue-600'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span>Sales Billing History ({salesHistory.length})</span>
            </button>
          </div>

          <div className="text-[11px] text-slate-500 font-semibold hidden sm:block">
            Storage: <span className="font-bold text-slate-800">{medData.rack || 'Rack A1'}</span>
            {medData.shelfNumber && ` / ${medData.shelfNumber}`}
          </div>
        </div>

        {/* 3. SCROLLABLE BODY (flex-1 min-h-0 overflow-y-auto) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-5 text-xs text-slate-700">
          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
              <span className="text-[10px] text-slate-400 font-bold uppercase block">Available Stock</span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-xl font-black font-mono text-slate-900">
                  {medData.totalStock || 0}
                </span>
                <span className="text-[10px] font-bold text-slate-500">{medData.unit || 'Units'}</span>
              </div>
            </div>

            <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200">
              <span className="text-[10px] text-emerald-700 font-bold uppercase block">Active Retail MRP</span>
              <div className="flex items-baseline gap-0.5 mt-0.5">
                <span className="text-xl font-black font-mono text-emerald-700">
                  ₹{Number((medData.activeBatch || {}).mrp || 0).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="p-3 bg-blue-50 rounded-2xl border border-blue-200">
              <span className="text-[10px] text-blue-700 font-bold uppercase block">Selling Price</span>
              <div className="flex items-baseline gap-0.5 mt-0.5">
                <span className="text-xl font-black font-mono text-blue-700">
                  ₹{Number((medData.activeBatch || {}).sellingPrice || 0).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="p-3 bg-indigo-50 rounded-2xl border border-indigo-200">
              <span className="text-[10px] text-indigo-700 font-bold uppercase block">Tax / GST Rate</span>
              <div className="flex items-baseline gap-1 mt-0.5">
                <span className="text-xl font-black font-mono text-indigo-700">
                  {medData.gstRate ?? 12}%
                </span>
                <span className="text-[10px] text-indigo-500 font-mono font-bold">HSN {medData.hsnCode || '3004'}</span>
              </div>
            </div>
          </div>

          {/* Dossier Specifications Grid */}
          <div className="p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80 space-y-2">
            <span className="font-black text-slate-900 uppercase text-[10px] tracking-wider block">
              Formulation Specifications &amp; Metadata
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Type / Form:</span>
                <span className="font-bold text-slate-800">{medData.medicineType || 'Tablet'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Strength:</span>
                <span className="font-bold text-slate-800">{medData.strength || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Reorder Min:</span>
                <span className="font-bold text-slate-800">{medData.minimumStock || 10} {medData.unit || 'units'}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Prescription Req:</span>
                <span className={`font-bold ${medData.prescriptionRequired ? 'text-amber-600' : 'text-slate-600'}`}>
                  {medData.prescriptionRequired ? 'Yes (Rx Required)' : 'No (OTC)'}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400 block text-[11px]">Composition:</span>
                <span className="font-semibold text-slate-800">{medData.composition || 'Active pharma composition not recorded'}</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400 block text-[11px]">Description &amp; Guidelines:</span>
                <span className="font-semibold text-slate-800">{medData.description || 'Standard administration and shelf storage'}</span>
              </div>
            </div>
          </div>

          {/* TAB CONTENT: BATCHES */}
          {activeTab === 'batches' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">Tracked Physical Batches (FEFO Prioritized)</span>
                <span className="text-xs text-slate-400">Total {batches.length} batch(es)</span>
              </div>

              {batches.length === 0 ? (
                <div className="py-12 text-center text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">
                  No active inventory batches recorded for this medicine.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-2xs">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Batch Number</th>
                        <th className="py-2.5 px-3">Expiry Date</th>
                        <th className="py-2.5 px-3 text-center">Remaining Stock</th>
                        <th className="py-2.5 px-3 text-right">Purchase Price</th>
                        <th className="py-2.5 px-3 text-right">Selling Price</th>
                        <th className="py-2.5 px-3 text-right">MRP</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {batches.map((b, idx) => {
                        const isExpired = new Date(b.expiryDate) < new Date();
                        return (
                          <tr key={idx} className="hover:bg-slate-50 transition">
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                              {b.batchNumber}
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              <span className={isExpired ? 'text-rose-600 font-bold' : 'text-slate-600'}>
                                {b.expiryDate} {isExpired && '(EXPIRED)'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-slate-900 font-mono">
                              {b.quantity}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                              ₹{Number(b.purchasePrice || 0).toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-600">
                              ₹{Number(b.sellingPrice || 0).toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                              ₹{Number(b.mrp || 0).toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isExpired
                                  ? 'bg-rose-100 text-rose-700'
                                  : b.quantity <= 0
                                  ? 'bg-slate-100 text-slate-600'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}>
                                {isExpired ? 'EXPIRED' : b.quantity <= 0 ? 'DEPLETED' : 'ACTIVE'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB CONTENT: STOCK LEDGER */}
          {activeTab === 'history' && (
            <div className="space-y-3">
              <span className="font-bold text-slate-700">Audit Inventory Movement Ledger</span>
              {ledger.length === 0 ? (
                <div className="py-12 text-center text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">
                  No stock adjustments or inventory transactions logged yet.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-2xs">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Timestamp</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Batch</th>
                        <th className="py-2.5 px-3 text-center">Quantity Delta</th>
                        <th className="py-2.5 px-3">Reason / Audit Trail</th>
                        <th className="py-2.5 px-3">Performed By</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {ledger.map((tx, idx) => {
                        const isPlus = tx.type?.includes('ADD') || tx.type?.includes('INWARD') || tx.type?.includes('RETURN');
                        return (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono text-slate-500 text-[11px]">
                              {(tx.timestamp || '').replace('T', ' ').slice(0, 19)}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                {tx.type || tx.adjustmentType}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-800">
                              {tx.batchNumber}
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono font-bold">
                              <span className={isPlus ? 'text-emerald-600' : 'text-rose-600'}>
                                {isPlus ? `+${tx.quantityDelta || tx.quantity}` : `-${Math.abs(tx.quantityDelta || tx.quantity)}`}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-700">
                              {tx.reason || 'General inventory update'}
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">
                              {tx.performedBy || 'System Administrator'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB CONTENT: SALES HISTORY */}
          {activeTab === 'sales' && (
            <div className="space-y-3">
              <span className="font-bold text-slate-700">Patient Billing Invoices</span>
              {salesHistory.length === 0 ? (
                <div className="py-12 text-center text-slate-400 bg-slate-50 rounded-2xl border border-slate-200">
                  No sales bills on record containing this medicine.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-2xs">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Invoice #</th>
                        <th className="py-2.5 px-3">Date</th>
                        <th className="py-2.5 px-3">Customer / Patient</th>
                        <th className="py-2.5 px-3">Batch Sold</th>
                        <th className="py-2.5 px-3 text-center">Quantity</th>
                        <th className="py-2.5 px-3 text-right">Unit Price</th>
                        <th className="py-2.5 px-3 text-right">Total Amount (₹)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {salesHistory.map((s, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-blue-600">
                            #{s.invoiceNumber}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 font-mono">
                            {(s.saleDate || '').split('T')[0]}
                          </td>
                          <td className="py-2.5 px-3 text-slate-800 font-bold">
                            {s.customerName}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">
                            {s.batchNumber}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-slate-900">
                            {s.quantity}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                            ₹{Number(s.unitPrice || 0).toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                            ₹{Number(s.totalAmount || 0).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. FIXED STICKY ACTION BAR (shrink-0) */}
        <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-200 transition active:scale-95 shadow-2xs"
          >
            Close (Esc)
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onAdjustStock?.(medData);
              }}
              className="px-4 py-2 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 hover:border-emerald-300 font-bold text-xs rounded-xl transition active:scale-95 shadow-2xs flex items-center gap-1.5"
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>Adjust Stock</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onEdit?.(medData);
              }}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs rounded-xl transition active:scale-95 shadow-md shadow-blue-600/25 flex items-center gap-1.5"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>Edit Medicine Profile</span>
            </button>
          </div>
        </div>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
