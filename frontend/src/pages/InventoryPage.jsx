import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import { useContextShortcuts } from '../context/ShortcutContext';
import {
  PackageSearch,
  AlertTriangle,
  History,
  SlidersHorizontal,
  Search,
  CheckCircle2,
  Clock,
  Layers,
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  FileSpreadsheet
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { useModules } from '../context/ModuleContext';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';

export default function InventoryPage({ initialTab = null, navTs = 0 }) {
  const { canOpenWindow, hasPermission } = useModules();
  const canAdjustStock = canOpenWindow(WINDOW_IDS.STOCK_ADJUSTMENT) && hasPermission('inventory', 'edit');
  const canExport = hasPermission('inventory', 'export');
  const [activeTab, setActiveTab] = useState(initialTab || 'stock'); // 'stock' | 'expiring' | 'ledger' | 'adjust'

  useEffect(() => {
    if (initialTab && ['stock', 'expiring', 'ledger', 'adjust'].includes(initialTab)) {
      if (initialTab === 'adjust' && !canAdjustStock) return;
      if (initialTab === 'expiring' && !canOpenWindow(WINDOW_IDS.EXPIRY_DETAILS)) return;
      setActiveTab(initialTab);
    }
  }, [initialTab, navTs, canAdjustStock, canOpenWindow]);
  const [stockList, setStockList] = useState([]);
  const [expiringList, setExpiringList] = useState([]);
  const [ledgerList, setLedgerList] = useState([]);
  const [metrics, setMetrics] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Stock Adjustment Form
  const [adjustMedId, setAdjustMedId] = useState('');
  const [adjustType, setAdjustType] = useState('ADJUSTMENT_IN'); // 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'DAMAGED' | 'EXPIRED'
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustBatchNo, setAdjustBatchNo] = useState('');
  const searchInputRef = useRef(null);

  // Centralized Shortcuts Registration for Inventory & Expiry
  useContextShortcuts(
    'inventory',
    {
      'inventory.search': () => {
        posSound.playClick();
        searchInputRef.current?.focus();
      },
      'inventory.filter_low_stock': () => {
        posSound.playClick();
        setActiveTab('stock');
      },
      'inventory.filter_expired': () => {
        posSound.playClick();
        setActiveTab('expiring');
      },
      'inventory.filter_all': () => {
        posSound.playClick();
        setActiveTab('stock');
        setSearch('');
      },
      'inventory.export': () => {
        posSound.playClick();
        if (!stockList.length) return;
        const headers = ['Medicine', 'Generic', 'Batch', 'Stock', 'MRP', 'Cost', 'Expiry'];
        const rows = stockList.map((s) => [
          `"${s.name || ''}"`,
          `"${s.genericName || ''}"`,
          s.batchNumber || 'N/A',
          s.stockQuantity || s.currentStock || 0,
          s.mrp || 0,
          s.purchaseCost || 0,
          s.expiryDate || ''
        ]);
        const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement('a');
        link.setAttribute('href', encodedUri);
        link.setAttribute('download', `Aarogyam_Inventory_Valuation_${new Date().toISOString().slice(0, 10)}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      },
      'inventory.refresh': () => {
        posSound.playClick();
        loadData();
      }
    },
    [stockList]
  );

  const loadData = async () => {
    try {
      setLoading(true);
      const [metricsRes, stockRes, expRes, ledgRes] = await Promise.all([
        api.getInventoryMetrics(),
        api.getStock(),
        api.getExpiringStock(90),
        api.getInventoryLedger(100)
      ]);
      if (metricsRes.success) setMetrics(metricsRes.metrics || {});
      if (stockRes.success) setStockList(stockRes.stock || []);
      if (expRes.success) setExpiringList(expRes.expiring || []);
      if (ledgRes.success) setLedgerList(ledgRes.ledger || []);
    } catch (err) {
      console.error('Error loading inventory data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAdjustSubmit = async (e) => {
    e.preventDefault();
    if (!adjustMedId || !adjustQty) return;
    try {
      await api.adjustStock({
        medicineId: adjustMedId,
        adjustmentType: adjustType,
        quantity: parseInt(adjustQty),
        reason: adjustReason,
        batchNumber: adjustBatchNo
      });
      posSound.playSuccess();
      alert('Stock adjustment logged to double-entry ledger successfully!');
      setAdjustQty('');
      setAdjustReason('');
      setAdjustBatchNo('');
      loadData();
      setActiveTab('ledger');
    } catch (err) {
      alert(`Adjustment failed: ${err.message || 'Server error'}`);
    }
  };

  const filteredStock = stockList.filter(
    (s) =>
      s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.genericName?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto select-none animate-fade-in">
      {/* Header & Valuation Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>{getWindowTitle(WINDOW_IDS.STOCK_LIST, 'Stock List')} &amp; Audit Valuation</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold uppercase">
              FEFO Managed
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Double-entry stock audit trail, batch life-cycle & live asset valuation
          </p>
        </div>

        {/* Valuation Summary Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-xs font-mono text-xs">
            <span className="text-slate-400 font-sans text-[11px] block">Retail Valuation</span>
            <span className="font-extrabold text-slate-900 text-sm">
              ₹{Number(metrics.totalRetailValue || 0).toFixed(2)}
            </span>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-xs font-mono text-xs">
            <span className="text-slate-400 font-sans text-[11px] block">Cost Valuation</span>
            <span className="font-extrabold text-emerald-700 text-sm">
              ₹{Number(metrics.totalCostValue || 0).toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'stock', label: getWindowTitle(WINDOW_IDS.STOCK_LIST, 'Stock List'), icon: Boxes, allowed: canOpenWindow(WINDOW_IDS.STOCK_LIST) },
          { id: 'expiring', label: getWindowTitle(WINDOW_IDS.EXPIRY_DETAILS, 'Expiry Details'), icon: Clock, count: expiringList.length, allowed: canOpenWindow(WINDOW_IDS.EXPIRY_DETAILS) },
          { id: 'ledger', label: getWindowTitle(WINDOW_IDS.BATCH_DETAILS, 'Batch Details'), icon: History, allowed: canOpenWindow(WINDOW_IDS.BATCH_DETAILS) },
          { id: 'adjust', label: getWindowTitle(WINDOW_IDS.STOCK_ADJUSTMENT, 'Stock Adjustment'), icon: SlidersHorizontal, allowed: canAdjustStock }
        ].filter((t) => t.allowed).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                posSound.playClick();
                setActiveTab(tab.id);
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.count !== undefined && tab.count > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-mono">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: LIVE STOCK */}
      {activeTab === 'stock' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search stock by brand or formula... [/]"
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-emerald-600 transition shadow-xs"
              />
            </div>
            <div className="text-xs text-slate-500 font-mono">
              Showing {filteredStock.length} items
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-soft overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                  <th className="py-3 px-4">Medicine Name</th>
                  <th className="py-3 px-4">Category & Formula</th>
                  <th className="py-3 px-3 text-center">In Stock Units</th>
                  <th className="py-3 px-3 text-right">Unit Cost</th>
                  <th className="py-3 px-3 text-right">Retail MRP</th>
                  <th className="py-3 px-3 text-right">Total Stock Value</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredStock.map((med) => {
                  const stock = med.stock || 0;
                  const unitCost = Number(med.costPrice || 0);
                  const mrp = Number(med.mrp || 0);
                  const totalVal = stock * mrp;
                  const isLow = stock <= (med.reorderLevel || 10);
                  const isOut = stock === 0;

                  return (
                    <tr key={med.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-bold text-slate-900">{med.name}</td>
                      <td className="py-3 px-4 text-slate-500">
                        {med.genericName} • {med.category}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-extrabold text-slate-900">
                        {stock}
                      </td>
                      <td className="py-3 px-3 text-right font-mono">₹{unitCost.toFixed(2)}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold">₹{mrp.toFixed(2)}</td>
                      <td className="py-3 px-3 text-right font-mono font-extrabold text-emerald-700">
                        ₹{totalVal.toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase ${
                            isOut
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : isLow
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {isOut ? 'Out of Stock' : isLow ? 'Low Stock' : 'Optimal'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: EXPIRY WATCH CENTER */}
      {activeTab === 'expiring' && (
        <div className="space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <p className="font-bold">FEFO Expiry Alert Engine</p>
              <p className="text-amber-800 text-[11px] mt-0.5">
                Batches expiring within 90 days. Return near-expiry stocks to suppliers or expedite sales.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-soft overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Medicine Name</th>
                  <th className="py-3 px-4">Batch Number</th>
                  <th className="py-3 px-3 text-center">Expiry Date</th>
                  <th className="py-3 px-3 text-center">Remaining Qty</th>
                  <th className="py-3 px-3 text-right">Batch Value</th>
                  <th className="py-3 px-4 text-center">Urgency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {expiringList.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-12 text-center text-slate-400">
                      No batches expiring within the selected window.
                    </td>
                  </tr>
                ) : (
                  expiringList.map((b, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-bold text-slate-900">{b.medicineName}</td>
                      <td className="py-3 px-4 font-mono font-semibold">{b.batchNumber}</td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-rose-700">
                        {b.expiryDate}
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-extrabold text-slate-900">
                        {b.quantity}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold">
                        ₹{(b.quantity * (b.mrp || 0)).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                          Near Expiry
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: AUDIT TRAIL LEDGER */}
      {activeTab === 'ledger' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-soft overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-slate-900 text-sm">Double-Entry Stock Audit Trail</h3>
            <span className="text-xs text-slate-400 font-mono">Last 100 Transactions</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Medicine</th>
                  <th className="py-3 px-3">Movement Type</th>
                  <th className="py-3 px-3 text-center">Before</th>
                  <th className="py-3 px-3 text-center">Delta (Change)</th>
                  <th className="py-3 px-3 text-center">After</th>
                  <th className="py-3 px-4">Reference / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {ledgerList.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-12 text-center text-slate-400">
                      No stock movement audit records yet.
                    </td>
                  </tr>
                ) : (
                  ledgerList.map((entry, idx) => {
                    const isPositive = (entry.quantityChange || 0) > 0;
                    return (
                      <tr key={idx} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                          {entry.timestamp ? new Date(entry.timestamp).toLocaleString('en-IN') : '-'}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {entry.medicineName || entry.medicineId}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase font-mono ${
                              entry.movementType === 'SALE'
                                ? 'bg-blue-50 text-blue-700'
                                : entry.movementType === 'PURCHASE'
                                ? 'bg-emerald-50 text-emerald-700'
                                : entry.movementType === 'RETURN'
                                ? 'bg-purple-50 text-purple-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {entry.movementType}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono">{entry.stockBefore ?? '-'}</td>
                        <td className="py-3 px-3 text-center font-mono font-bold">
                          <span className={isPositive ? 'text-emerald-600' : 'text-rose-600'}>
                            {isPositive ? `+${entry.quantityChange}` : entry.quantityChange}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono font-extrabold text-slate-900">
                          {entry.stockAfter ?? '-'}
                        </td>
                        <td className="py-3 px-4 text-slate-500 text-[11px] truncate max-w-[200px]">
                          {entry.reason || entry.referenceId || 'POS Transaction'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: STOCK ADJUSTMENT */}
      {activeTab === 'adjust' && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-soft max-w-xl mx-auto space-y-4">
          <div>
            <h3 className="font-extrabold text-slate-900 text-base">Reconcile Physical Stock</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Adjust discrepancies found during physical audit. Writes a permanent audit ledger entry.
            </p>
          </div>

          <form onSubmit={handleAdjustSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Select Medicine *</label>
              <select
                required
                value={adjustMedId}
                onChange={(e) => setAdjustMedId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-medium"
              >
                <option value="">-- Choose Medicine --</option>
                {stockList.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} (Current Stock: {m.stock || 0})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Adjustment Type *</label>
              <select
                value={adjustType}
                onChange={(e) => setAdjustType(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
              >
                <option value="ADJUSTMENT_IN">Adjustment IN (Stock Found / Surplus)</option>
                <option value="ADJUSTMENT_OUT">Adjustment OUT (Stock Shortage)</option>
                <option value="DAMAGED">Damaged / Broken Vials</option>
                <option value="EXPIRED">Expired Stock Write-Off</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Quantity Units *</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                  placeholder="e.g. 5"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Batch Number (Optional)</label>
                <input
                  type="text"
                  value={adjustBatchNo}
                  onChange={(e) => setAdjustBatchNo(e.target.value)}
                  placeholder="e.g. B-9401"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Audit Reason / Justification</label>
              <input
                type="text"
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="e.g. Monthly physical stock verification recount"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition shadow-md"
              >
                Commit Stock Adjustment & Log Audit
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
