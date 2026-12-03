import React, { useState, useEffect } from 'react';
import {
  Link,
  Search,
  X,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  User,
  Calendar,
  DollarSign
} from 'lucide-react';
import { api } from '../api';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function LinkUnregisteredBillModal({
  isOpen,
  onClose,
  customer,
  onSuccess
}) {
  const [search, setSearch] = useState('');
  const [bills, setBills] = useState([]);
  const [selectedBill, setSelectedBill] = useState(null);
  const [loading, setLoading] = useState(false);
  const [notes, setNotes] = useState('Patient identified loyalty account post-sale');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      // Pre-populate search with customer's mobile or name if available
      const initQuery = customer?.mobile || customer?.phone || '';
      setSearch(initQuery);
      fetchWalkInBills(initQuery);
    } else {
      setSelectedBill(null);
      setBills([]);
      setSearch('');
    }
  }, [isOpen, customer]);

  const fetchWalkInBills = async (query = '') => {
    setLoading(true);
    try {
      const res = await api.searchBills({
        patient_type: 'WALK_IN',
        search: query,
        limit: 20
      });
      if (res.success && res.sales) {
        setBills(res.sales);
      }
    } catch (err) {
      console.error('Failed to search walk-in bills:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchWalkInBills(search);
  };

  const handleConfirmLink = async () => {
    if (!selectedBill || !customer) return;
    setSubmitting(true);
    try {
      const saleId = selectedBill.id || selectedBill._id || selectedBill.invoiceNumber;
      const cid = customer.customerId || customer.id;
      const res = await api.linkBillToPatient(saleId, cid, notes);
      if (res.success) {
        posSound.playSuccess();
        alert(`Invoice #${selectedBill.invoiceNumber} successfully linked to ${customer.name}!`);
        onSuccess?.();
        onClose();
      } else {
        alert(res.error || 'Failed to link bill');
      }
    } catch (err) {
      posSound.playWarning();
      alert(`Error linking bill: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-2xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
          style={{ boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 bg-gradient-to-r from-teal-800 to-emerald-800 px-6 py-4 flex items-center justify-between text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center font-bold">
                <Receipt className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-black text-base">
                  {getWindowTitle(WINDOW_IDS.LINK_UNREGISTERED_BILL, 'Link Unregistered Bill to Patient')}
                </h3>
                <p className="text-xs text-teal-100">
                  Target Patient: <span className="font-bold">{customer?.name}</span> ({customer?.customerId})
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50">
            {/* Search Bar */}
            <form onSubmit={handleSearchSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by Invoice #, walk-in patient name, or phone..."
                  className="w-full pl-9 pr-3 py-2.5 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs rounded-xl transition"
              >
                Search
              </button>
            </form>

            {/* List of Walk-in Bills */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
              <div className="px-4 py-2.5 bg-slate-100/70 border-b border-slate-200 flex justify-between items-center text-xs text-slate-600 font-bold">
                <span>Select Walk-in Bill ({bills.length} found)</span>
                {loading && <span className="text-teal-600 font-normal">Loading bills...</span>}
              </div>

              {bills.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  {loading ? 'Searching walk-in bills...' : 'No unlinked walk-in bills found matching your query.'}
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                  {bills.map((bill) => {
                    const isSelected = selectedBill?.id === bill.id || selectedBill?._id === bill._id;
                    return (
                      <div
                        key={bill.id || bill._id}
                        onClick={() => setSelectedBill(bill)}
                        className={`p-3 text-xs cursor-pointer flex justify-between items-center transition ${
                          isSelected ? 'bg-teal-50/90 border-l-4 border-teal-600' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-teal-800 font-mono">{bill.invoiceNumber}</span>
                            <span className="text-slate-400 font-mono text-[11px]">
                              {bill.createdAt ? bill.createdAt.slice(0, 10) : ''}
                            </span>
                          </div>
                          <p className="text-slate-700 mt-0.5">
                            Customer: <span className="font-semibold">{bill.customerName || 'Walk-in'}</span>
                            {bill.customerPhone ? ` • Phone: ${bill.customerPhone}` : ''}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {bill.items?.length || 0} items dispensed • Mode: {bill.paymentMode || 'Cash'}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="font-black text-slate-900 font-mono text-sm block">
                            ₹{parseFloat(bill.grandTotal || 0).toFixed(2)}
                          </span>
                          {isSelected && (
                            <span className="text-[10px] font-bold text-teal-700 flex items-center gap-1 justify-end mt-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Selected
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Selected Bill Overview & Notes */}
            {selectedBill && (
              <div className="p-4 bg-teal-50/60 border border-teal-200 rounded-2xl space-y-3">
                <div className="flex items-center justify-between text-xs font-bold text-teal-950">
                  <span>Confirm Linking Invoice #{selectedBill.invoiceNumber}</span>
                  <span className="font-mono text-sm">₹{parseFloat(selectedBill.grandTotal || 0).toFixed(2)}</span>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Audit Notes / Reason for Retroactive Link:
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Customer provided loyalty mobile number after billing"
                    className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 p-4 bg-white border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmLink}
              disabled={submitting || !selectedBill}
              className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs disabled:opacity-50"
            >
              {submitting ? 'Linking...' : 'Confirm & Link to Patient'}
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
