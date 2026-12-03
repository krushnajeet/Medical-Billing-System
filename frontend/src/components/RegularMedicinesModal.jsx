import React, { useState, useEffect } from 'react';
import { Bookmark, Plus, Trash2, X, Play, Check } from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function RegularMedicinesModal({
  isOpen,
  mode = 'load', // 'load' | 'save'
  onClose,
  cartItems,
  onLoadKit
}) {
  const [kits, setKits] = useState([]);
  const [kitName, setKitName] = useState('');

  useEffect(() => {
    const raw = localStorage.getItem('aarogyam_regular_kits');
    if (raw) {
      try {
        setKits(JSON.parse(raw));
      } catch {
        setKits([]);
      }
    } else {
      // Default common kits for pharmacy counter
      const defaults = [
        {
          id: 'kit-fever',
          name: 'Viral Fever & Bodyache Kit',
          items: [
            { name: 'Dolo 650 Tablet', genericName: 'Paracetamol 650mg', quantity: 10, unitPrice: 32 },
            { name: 'Pan 40 Tablet', genericName: 'Pantoprazole 40mg', quantity: 10, unitPrice: 95 }
          ]
        },
        {
          id: 'kit-cold',
          name: 'Allergy & Cold Relief Kit',
          items: [
            { name: 'Cetirizine 10mg', genericName: 'Cetirizine HCl', quantity: 10, unitPrice: 18 },
            { name: 'Dolo 650 Tablet', genericName: 'Paracetamol 650mg', quantity: 10, unitPrice: 32 }
          ]
        }
      ];
      setKits(defaults);
      localStorage.setItem('aarogyam_regular_kits', JSON.stringify(defaults));
    }
  }, []);

  const saveKitsToStorage = (updated) => {
    setKits(updated);
    localStorage.setItem('aarogyam_regular_kits', JSON.stringify(updated));
  };

  const handleSaveCurrentKit = (e) => {
    e.preventDefault();
    if (!kitName.trim()) return;

    if (cartItems.length === 0) {
      alert('Cart is empty. Add medicines to cart first to save as a kit.');
      return;
    }

    const newKit = {
      id: `kit-${Date.now()}`,
      name: kitName.trim(),
      items: cartItems.map((item) => ({
        name: item.name,
        genericName: item.composition || item.generic_name || '',
        quantity: item.quantity,
        unitPrice: item.selling_price
      }))
    };

    const updated = [newKit, ...kits];
    saveKitsToStorage(updated);
    posSound.playSuccess();
    setKitName('');
    onClose();
  };

  const handleDeleteKit = (id, e) => {
    e.stopPropagation();
    posSound.playWarning();
    const updated = kits.filter((k) => k.id !== id);
    saveKitsToStorage(updated);
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-lg bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shadow-inner shrink-0">
                <Bookmark className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-white tracking-tight">
                  {mode === 'save'
                    ? getWindowTitle(WINDOW_IDS.REGULAR_MEDICINES_SAVE, 'Save Regular Medicine Bundle')
                    : getWindowTitle(WINDOW_IDS.REGULAR_MEDICINES_LOAD, 'Load Regular Medicine Bundle')}
                </h3>
                <p className="text-xs text-slate-300 font-medium mt-0.5">
                  {mode === 'save' ? 'Save current cart as a reusable quick bundle' : 'One-click load saved clinical therapy bundles'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition btn-tactile"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 bg-slate-50">
            {mode === 'save' ? (
              <form onSubmit={handleSaveCurrentKit} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-2">
                    Bundle / Prescription Name:
                  </label>
                  <input
                    type="text"
                    value={kitName}
                    onChange={(e) => setKitName(e.target.value)}
                    placeholder="e.g. Typhoid 5-Day Course, Post-Op Care"
                    className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-2xl text-sm font-semibold focus:outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/10 transition"
                    autoFocus
                  />
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
                  <div className="text-xs font-bold text-slate-500 uppercase">Items to be Saved ({cartItems.length}):</div>
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 font-mono text-xs">
                    {cartItems.map((item, idx) => (
                      <div key={idx} className="py-1.5 flex justify-between items-center">
                        <span className="font-sans font-medium text-slate-800">{item.name}</span>
                        <span className="text-slate-500">Qty: {item.quantity}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!kitName.trim()}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-sm rounded-2xl transition shadow-md shadow-emerald-600/20 btn-tactile"
                >
                  Save Regular Bundle
                </button>
              </form>
            ) : (
              <div className="space-y-3">
                {kits.length === 0 ? (
                  <div className="text-center py-10 text-slate-400 text-xs font-medium">
                    No regular bundles saved yet. You can save common combos with Alt+F+G.
                  </div>
                ) : (
                  kits.map((kit) => (
                    <div
                      key={kit.id}
                      onClick={() => {
                        posSound.playClick();
                        onLoadKit(kit);
                        onClose();
                      }}
                      className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:border-emerald-300 hover:shadow-xs transition flex items-center justify-between group cursor-pointer"
                    >
                      <div>
                        <div className="font-bold text-sm text-slate-900 group-hover:text-emerald-700 transition">
                          {kit.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-1 font-mono">
                          {kit.items.map((i) => `${i.name} (x${i.quantity})`).join(', ')}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleDeleteKit(kit.id, e)}
                          className="p-2 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition"
                          title="Delete Bundle"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <span className="p-2 rounded-xl bg-emerald-50 text-emerald-700 font-bold text-xs flex items-center gap-1 group-hover:bg-emerald-600 group-hover:text-white transition">
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Load</span>
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="shrink-0 p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-sans">
            <span>Counter Medicine Bundles</span>
            <span className="text-emerald-700 font-bold">Clinical Care Kits</span>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
