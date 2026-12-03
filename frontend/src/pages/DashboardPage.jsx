import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { useModules } from '../context/ModuleContext';
import { MENU_IDS, getMenuName } from '../config/kmenu';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import {
  TrendingUp,
  DollarSign,
  Package,
  AlertTriangle,
  ShoppingCart,
  Plus,
  RefreshCw,
  Printer,
  Calendar,
  Clock,
  ArrowUpRight,
  ShieldAlert,
  Boxes,
  FileText,
  Truck,
  Users,
  Building2,
  Percent,
  CheckCircle2,
  CreditCard,
  QrCode,
  Layers,
  Activity,
  Flame,
  ArrowRight
} from 'lucide-react';

export default function DashboardPage({ setTab, onSelectSaleForPrint }) {
  const { canViewMenu, canOpenWindow } = useModules();
  const [data, setData] = useState(null);
  const [topSelling, setTopSelling] = useState([]);
  const [lowStockList, setLowStockList] = useState([]);
  const [expiringList, setExpiringList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchSale, setSearchSale] = useState('');

  const fetchAllDashboardData = async () => {
    try {
      setRefreshing(true);
      const [dashRes, topRes, lowRes, expRes] = await Promise.all([
        api.getDashboardSummary(),
        api.getTopSelling(5),
        api.getLowStock(),
        api.getExpiringStock(60)
      ]);

      if (dashRes.success) setData(dashRes);
      if (topRes.success) setTopSelling(topRes.topSelling || []);
      if (lowRes.success) setLowStockList(lowRes.lowStock || []);
      if (expRes.success) setExpiringList(expRes.expiring || []);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAllDashboardData();
  }, []);

  const handleRefresh = () => {
    posSound.playClick();
    fetchAllDashboardData();
  };

  if (loading) {
    return (
      <div className="p-12 flex items-center justify-center min-h-[70vh] text-slate-400 select-none animate-fade-in">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          <p className="font-bold text-sm tracking-widest uppercase text-slate-500 font-mono">
            Aggregating Live Pharmacy Telemetry...
          </p>
        </div>
      </div>
    );
  }

  const metrics = data?.metrics || {};
  const salesTrend = data?.salesTrend || [];
  const recentSales = data?.recentSales || [];

  // Financial margin calculations
  const totalRetail = Number(metrics.totalRetailValue || 0);
  const totalCost = Number(metrics.totalCostValue || 0);
  const unrealizedProfit = Math.max(0, totalRetail - totalCost);
  const marginPercent = totalRetail > 0 ? ((unrealizedProfit / totalRetail) * 100).toFixed(1) : '0.0';

  const todaySales = Number(metrics.todaySalesTotal || 0);
  const todayCount = metrics.todaySalesCount || 0;
  const avgBasket = todayCount > 0 ? (todaySales / todayCount).toFixed(2) : '0.00';

  // Sales trend calculations
  const maxSalesInTrend = Math.max(...salesTrend.map((d) => d.total || 0), 1);
  const avgDailySales = (
    salesTrend.reduce((sum, d) => sum + (d.total || 0), 0) / Math.max(salesTrend.length, 1)
  ).toFixed(2);

  // Filter recent sales
  const filteredSales = recentSales.filter((s) => {
    const q = searchSale.toLowerCase();
    return (
      (s.invoiceNumber || s.id || '').toLowerCase().includes(q) ||
      (s.customerName || '').toLowerCase().includes(q) ||
      (s.paymentMode || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-7xl mx-auto select-none animate-fade-in font-sans">
      {/* Top Banner & Quick Command Station */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-5 md:p-6 text-white shadow-elevated border border-slate-700/80 flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden">
        {/* Ambient Glow Decoration */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="absolute bottom-0 left-1/3 w-56 h-56 bg-teal-500/10 rounded-full blur-3xl pointer-events-none -mb-20"></div>

        <div className="space-y-2 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-400 flex items-center justify-center shadow-inner">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                  {getWindowTitle(WINDOW_IDS.DASHBOARD, 'Dashboard')} — Telemetry Command
                </h2>
                <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 uppercase tracking-wide">
                  Live POS Core
                </span>
              </div>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Real-time dispensing metrics, inventory valuation, FEFO expiry surveillance, and statutory GST compliance monitoring.
          </p>
        </div>

        {/* Quick Operational Actions */}
        <div className="flex items-center gap-2.5 flex-wrap relative z-10">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="p-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700 transition btn-tactile shadow-sm"
            title="Refresh Telemetry"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-emerald-400' : ''}`} />
          </button>

          {canViewMenu(MENU_IDS.PURCHASES) && (
            <button
              onClick={() => {
                posSound.playClick();
                setTab('purchases');
              }}
              className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition flex items-center gap-2 btn-tactile shadow-sm"
            >
              <Truck className="w-4 h-4 text-blue-400" />
              <span>{getMenuName(MENU_IDS.PURCHASES, 'Purchases')}</span>
            </button>
          )}

          {canOpenWindow(WINDOW_IDS.ADD_MEDICINE) && (
            <button
              onClick={() => {
                posSound.playClick();
                setTab('medicines', 'add');
              }}
              className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition flex items-center gap-2 btn-tactile shadow-sm"
            >
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>{getWindowTitle(WINDOW_IDS.ADD_MEDICINE, 'Add Medicine')}</span>
            </button>
          )}

          {canViewMenu(MENU_IDS.BILLING) && (
            <button
              onClick={() => {
                posSound.playClick();
                setTab('billing');
              }}
              className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-md shadow-emerald-500/25 transition flex items-center gap-2 btn-tactile"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>{getWindowTitle(WINDOW_IDS.CREATE_BILL, 'Create Bill')}</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 Elevated Hero KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Today's Gross Turnover */}
        <div className="bg-white rounded-2xl p-4.5 border border-slate-200/90 shadow-2xs card-hover-lift space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Today's Gross Turnover
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
              ₹{todaySales.toFixed(2)}
            </div>
            <div className="flex items-center gap-2 mt-1.5 text-xs">
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold font-mono text-[11px]">
                {todayCount} Bills Dispensed
              </span>
              <span className="text-slate-500 font-mono text-[11px]">
                Avg: ₹{avgBasket}
              </span>
            </div>
          </div>
        </div>

        {/* KPI 2: Live Stock Asset Valuation */}
        <div className="bg-white rounded-2xl p-4.5 border border-slate-200/90 shadow-2xs card-hover-lift space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Stock Retail Asset Value
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Boxes className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
              ₹{totalRetail.toFixed(2)}
            </div>
            <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-600 font-mono">
              <span className="text-[11px]">Cost: ₹{totalCost.toFixed(2)}</span>
              <span className="text-emerald-700 font-bold font-sans text-[11px]">
                +{marginPercent}% Margin
              </span>
            </div>
          </div>
        </div>

        {/* KPI 3: Total Inventory Volume */}
        <div className="bg-white rounded-2xl p-4.5 border border-slate-200/90 shadow-2xs card-hover-lift space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Inventory Holding Units
            </span>
            <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 font-mono tracking-tight">
              {metrics.totalStockUnits || 0}
            </div>
            <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-600 font-semibold">
              <span>Across {metrics.totalMedicines || 0} Formulations</span>
            </div>
          </div>
        </div>

        {/* KPI 4: Critical Attention Center */}
        <div className="bg-white rounded-2xl p-4.5 border border-slate-200/90 shadow-2xs card-hover-lift space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Critical Surveillance
            </span>
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-rose-600 font-mono tracking-tight">
              {lowStockList.length + expiringList.length} Alerts
            </div>
            <div className="flex items-center gap-2 mt-1.5 text-[11px] text-slate-600 font-bold">
              <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200/60">
                {expiringList.length} Near Expiry
              </span>
              <span>•</span>
              <span className="text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200/60">
                {lowStockList.length} Low Stock
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Interactive Sales Trend & Velocity Hotlist */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 7-Day Revenue Trend (2 Columns) */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">7-Day Turnover Trajectory</h3>
              <p className="text-xs text-slate-500 mt-0.5">Daily gross retail sales volume & transaction density</p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="text-slate-500">Daily Average:</span>
              <span className="font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                ₹{avgDailySales}
              </span>
            </div>
          </div>

          <div className="h-52 flex items-end gap-3 pt-4 pb-2 px-2">
            {salesTrend.length === 0 ? (
              <div className="w-full text-center text-xs text-slate-400 self-center">
                No past billing records in the 7-day window.
              </div>
            ) : (
              salesTrend.map((day, idx) => {
                const heightPercent = Math.max(Math.round((day.total / maxSalesInTrend) * 100), 10);
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-2 group relative">
                    {/* Hover Tooltip */}
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-10 text-xs bg-slate-900 text-white px-2.5 py-1 rounded-lg font-mono whitespace-nowrap shadow-elevated pointer-events-none z-20">
                      ₹{day.total.toFixed(2)} ({day.invoices || day.count || 0} bills)
                    </div>

                    {/* Bar Column */}
                    <div className="w-full max-w-[50px] bg-slate-100 rounded-xl overflow-hidden flex flex-col justify-end h-32 p-1">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className="w-full bg-gradient-to-t from-emerald-600 via-emerald-500 to-teal-400 group-hover:from-emerald-500 group-hover:to-teal-300 rounded-lg transition-all duration-300 shadow-xs"
                      ></div>
                    </div>

                    {/* Day Label */}
                    <span className="text-[11px] font-bold text-slate-600 group-hover:text-slate-900 transition font-mono">
                      {day.label || day.date?.slice(5)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Hot Velocity Medicines (1 Column) */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center">
                <Flame className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">Fast-Moving Medicines</h3>
                <p className="text-[11px] text-slate-400">High velocity dispensing</p>
              </div>
            </div>
            <button
              onClick={() => {
                posSound.playClick();
                setTab('reports');
              }}
              className="text-xs text-emerald-600 hover:text-emerald-700 font-bold transition flex items-center gap-1.5 hover:underline"
            >
              <span>View All</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2.5">
            {topSelling.length === 0 ? (
              <div className="text-xs text-slate-400 text-center py-10">
                Product velocity calculations will populate as bills are dispensed.
              </div>
            ) : (
              topSelling.slice(0, 5).map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 hover:bg-emerald-50/50 transition-colors text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-white border border-slate-200 text-slate-700 font-mono font-bold flex items-center justify-center text-[11px] shadow-2xs">
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="font-bold text-slate-900 text-xs sm:text-sm">{item.name}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {item.unitsSold} units dispensed
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono font-extrabold text-emerald-700 text-xs sm:text-sm">
                    ₹{Number(item.revenue || 0).toFixed(2)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Split Urgency Watch Panels: Reorder vs Expiry */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Low Stock Reorder Radar */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-500 flex items-center justify-center">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">Low Stock Reorder Alerts</h3>
                <p className="text-[11px] text-slate-400">Stock counts under minimum threshold</p>
              </div>
            </div>
            <button
              onClick={() => {
                posSound.playClick();
                setTab('purchases');
              }}
              className="text-xs text-emerald-600 hover:text-emerald-700 font-bold transition flex items-center gap-1 hover:underline"
            >
              <span>Draft PO</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {lowStockList.length === 0 ? (
              <div className="text-xs text-slate-400 text-center py-8">
                All medicine formulation stocks are comfortably above reorder thresholds.
              </div>
            ) : (
              lowStockList.slice(0, 6).map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50/50 border border-rose-100 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 text-xs sm:text-sm">{item.name}</div>
                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                      Category: {item.category || 'General'}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-mono font-bold text-[11px] border border-rose-200">
                      {item.stock} left (Min: {item.reorderLevel || 10})
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Near Expiry Batch Watch (< 60 Days) */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-500 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">Near Expiry Watch (&lt; 60 Days)</h3>
                <p className="text-[11px] text-slate-400">FEFO batches needing prioritized dispensing</p>
              </div>
            </div>
            <button
              onClick={() => {
                posSound.playClick();
                setTab('inventory');
              }}
              className="text-xs text-emerald-600 hover:text-emerald-700 font-bold transition flex items-center gap-1 hover:underline"
            >
              <span>Audit Inventory</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {expiringList.length === 0 ? (
              <div className="text-xs text-slate-400 text-center py-8">
                No active medicine batches expiring within the 60-day horizon.
              </div>
            ) : (
              expiringList.slice(0, 6).map((b, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/50 border border-amber-100 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900 text-xs sm:text-sm">{b.medicineName}</div>
                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                      Batch: {b.batchNumber} • Stock: {b.quantity} units
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-mono font-bold text-[11px] border border-amber-200">
                      Exp: {b.expiryDate}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent POS Sales Feed with Quick Receipt Reprint */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">Point-of-Sale Register Stream</h3>
            <p className="text-xs text-slate-500 mt-0.5">Chronological transaction record & thermal receipt reprinting</p>
          </div>

          <div className="flex items-center gap-2.5">
            <input
              type="text"
              value={searchSale}
              onChange={(e) => setSearchSale(e.target.value)}
              placeholder="Search invoice or customer..."
              className="px-3.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:border-emerald-600 focus:bg-white transition"
            />
            <button
              onClick={() => {
                posSound.playClick();
                setTab('reports');
              }}
              className="text-xs text-emerald-600 hover:text-emerald-700 font-bold transition whitespace-nowrap hover:underline"
            >
              Full Ledger →
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-4">Invoice No</th>
                <th className="py-2.5 px-4">Patient / Customer</th>
                <th className="py-2.5 px-3">Date & Time</th>
                <th className="py-2.5 px-3 text-center">Items</th>
                <th className="py-2.5 px-3">Payment Mode</th>
                <th className="py-2.5 px-3 text-right">Net Total</th>
                <th className="py-2.5 px-4 text-center">Print Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan="7" className="text-center py-10 text-slate-400 text-xs">
                    No matching sales records found.
                  </td>
                </tr>
              ) : (
                filteredSales.map((s, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80 transition table-row-hover">
                    <td className="py-2.5 px-4 font-mono font-extrabold text-slate-900 text-xs sm:text-sm">
                      {s.invoiceNumber || s.id}
                    </td>

                    <td className="py-2.5 px-4 font-bold text-slate-800 text-xs sm:text-sm">
                      {s.customerName || 'Walk-in Customer'}
                    </td>

                    <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">
                      {s.createdAt ? new Date(s.createdAt).toLocaleString('en-IN') : '-'}
                    </td>

                    <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-700 text-xs">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[11px]">
                        {s.items?.length || 0}
                      </span>
                    </td>

                    <td className="py-2.5 px-3">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold uppercase font-mono border border-slate-200/60">
                        {s.paymentMode || 'Cash'}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-right font-mono font-extrabold text-slate-900 text-xs sm:text-sm">
                      ₹{Number(s.grandTotal || s.totalAmount || 0).toFixed(2)}
                    </td>

                    <td className="py-2.5 px-4 text-center">
                      <button
                        onClick={() => {
                          posSound.playClick();
                          onSelectSaleForPrint(s);
                        }}
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 transition btn-tactile"
                        title="Reprint Thermal Receipt"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
