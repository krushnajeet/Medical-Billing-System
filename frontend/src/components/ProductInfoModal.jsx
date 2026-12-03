import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { Pill, X, Search, ShieldCheck, Boxes, Tag, AlertTriangle } from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function ProductInfoModal({ isOpen, onClose, initialMedicine }) {
  const [medicines, setMedicines] = useState([]);
  const [selectedMed, setSelectedMed] = useState(initialMedicine || null);
  const [search, setSearch] = useState('');
  const [batches, setBatches] = useState([]);
  const [loadingBatches, setLoadingBatches] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    async function loadMeds() {
      try {
        const res = await api.getMedicines();
        if (res.success) {
          setMedicines(res.medicines || []);
          if (!selectedMed && res.medicines?.length > 0) {
            setSelectedMed(res.medicines[0]);
          }
        }
      } catch (err) {
        console.error('Error loading medicines:', err);
      }
    }
    loadMeds();
  }, [isOpen]);

  useEffect(() => {
    if (initialMedicine) {
      setSelectedMed(initialMedicine);
    }
  }, [initialMedicine]);

  useEffect(() => {
    if (!selectedMed) return;
    async function loadBatches() {
      try {
        setLoadingBatches(true);
        const res = await api.getBatches(selectedMed.id);
        if (res.success) setBatches(res.batches || []);
      } catch (err) {
        console.error('Error loading batches:', err);
      } finally {
        setLoadingBatches(false);
      }
    }
    loadBatches();
  }, [selectedMed]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredMeds = medicines.filter(
    (m) =>
      m.name?.toLowerCase().includes(search.toLowerCase()) ||
      m.genericName?.toLowerCase().includes(search.toLowerCase()) ||
      m.barcode?.includes(search)
  );

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
      <div className="w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh] animate-scale-in">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shadow-inner">
              <Pill className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight text-white">
                {getWindowTitle(WINDOW_IDS.PRODUCT_INFO, 'Product Formulation Information')}
              </h3>
              <p className="text-xs text-slate-300 font-medium mt-0.5">
                Salt formulation, regulatory schedule & batch telemetry
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition btn-tactile"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Split: Search List on Left (1/3), Details on Right (2/3) */}
        <div className="flex-1 flex overflow-hidden">
          {/* Medicine Picker */}
          <div className="w-72 border-r border-slate-200 p-3.5 flex flex-col space-y-2.5 bg-slate-50">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find medicine..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {filteredMeds.map((m) => (
                <div
                  key={m.id}
                  onClick={() => {
                    posSound.playClick();
                    setSelectedMed(m);
                  }}
                  className={`p-3 rounded-2xl text-xs cursor-pointer transition ${
                    selectedMed?.id === m.id
                      ? 'bg-emerald-600 text-white font-bold shadow-xs'
                      : 'hover:bg-slate-200/70 text-slate-700'
                  }`}
                >
                  <div className="truncate font-bold text-sm leading-tight">{m.name}</div>
                  <div className={`text-xs mt-0.5 ${selectedMed?.id === m.id ? 'text-emerald-100' : 'text-slate-400'} truncate`}>
                    {m.genericName}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Product Details Panel */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6 text-xs bg-white">
            {selectedMed ? (
              <>
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-2xl font-black text-slate-900">{selectedMed.name}</h3>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full border uppercase tracking-wider ${
                        selectedMed.scheduleCategory === 'Rx'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : selectedMed.scheduleCategory === 'H1'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {selectedMed.scheduleCategory || 'OTC'}
                    </span>
                  </div>
                  <p className="text-slate-500 font-semibold text-sm mt-1">
                    {selectedMed.genericName}
                  </p>
                </div>

                {/* Specs Grid */}
                <div className="grid grid-cols-2 gap-3.5 font-mono">
                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                    <span className="text-xs text-slate-400 font-sans font-semibold block">Category</span>
                    <span className="font-bold text-slate-800 text-sm">{selectedMed.category}</span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                    <span className="text-xs text-slate-400 font-sans font-semibold block">Manufacturer</span>
                    <span className="font-bold text-slate-800 text-sm">{selectedMed.manufacturer || 'General Pharma'}</span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                    <span className="text-xs text-slate-400 font-sans font-semibold block">Packaging</span>
                    <span className="font-bold text-slate-800 text-sm">{selectedMed.packSize}</span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                    <span className="text-xs text-slate-400 font-sans font-semibold block">GST & HSN</span>
                    <span className="font-bold text-slate-800 text-sm">
                      {selectedMed.gstRate || 12}% • HSN: {selectedMed.hsnCode || '3004'}
                    </span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                    <span className="text-xs text-slate-400 font-sans font-semibold block">Retail MRP</span>
                    <span className="font-extrabold text-slate-900 text-base">
                      ₹{Number(selectedMed.mrp || 0).toFixed(2)}
                    </span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200">
                    <span className="text-xs text-slate-400 font-sans font-semibold block">Selling Price</span>
                    <span className="font-extrabold text-emerald-700 text-base">
                      ₹{Number(selectedMed.sellingPrice || selectedMed.mrp || 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Batches Table */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-800 uppercase tracking-wider text-xs">
                      Registered Batches & Shelf Stock
                    </h4>
                    <span className="text-xs text-slate-400 font-mono">
                      {batches.length} batch(es) logged
                    </span>
                  </div>

                  <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-2xs">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-xs">
                          <th className="py-2.5 px-3.5">Batch</th>
                          <th className="py-2.5 px-3">Expiry</th>
                          <th className="py-2.5 px-3 text-right">Units</th>
                          <th className="py-2.5 px-3.5 text-right">MRP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono text-slate-800">
                        {loadingBatches ? (
                          <tr>
                            <td colSpan="4" className="py-6 text-center text-slate-400 font-sans">
                              Loading batches...
                            </td>
                          </tr>
                        ) : batches.length === 0 ? (
                          <tr>
                            <td colSpan="4" className="py-6 text-center text-slate-400 font-sans">
                              No batch records found.
                            </td>
                          </tr>
                        ) : (
                          batches.map((b) => (
                            <tr key={b.id} className="hover:bg-slate-50">
                              <td className="py-3 px-3.5 font-bold text-slate-900">{b.batchNumber}</td>
                              <td className="py-3 px-3 text-slate-600">{b.expiryDate}</td>
                              <td className="py-3 px-3 text-right font-extrabold text-emerald-700">
                                {b.quantity}
                              </td>
                              <td className="py-3 px-3.5 text-right">₹{Number(b.mrp).toFixed(2)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-20 text-center text-slate-400 text-xs">
                Select a medicine from the list to inspect formulation details.
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-mono">
          <span>Formulation Intelligence & Clinical Database</span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold font-sans transition btn-tactile"
          >
            Close (Esc)
          </button>
        </div>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
