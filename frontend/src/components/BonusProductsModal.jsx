import React, { useEffect } from 'react';
import { X, Gift, Sparkles, Tag, Check } from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function BonusProductsModal({ isOpen, onClose, onApplyScheme }) {
  const bonusSchemes = [
    { id: 1, trigger: "Dolo 650 Tablet (Pack of 15)", deal: "Buy 10 Strips Get 1 Free", bonusItem: "Dolo 650 Tablet", bonusQty: 1, minQty: 10 },
    { id: 2, trigger: "Augmentin 625 Duo", deal: "Buy 5 Strips Get 1 Ascoril LS 50% Off", bonusItem: "Ascoril LS Syrup", bonusQty: 1, minQty: 5 },
    { id: 3, trigger: "Shelcal 500 Tablet", deal: "Buy 3 Strips Get 1 Vitamin C Strip Free", bonusItem: "Limcee 500mg", bonusQty: 1, minQty: 3 },
    { id: 4, trigger: "Pan D Capsule", deal: "Buy 10 Strips Get 1 Pan D Free", bonusItem: "Pan D Capsule", bonusQty: 1, minQty: 10 }
  ];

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
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shadow-inner shrink-0">
                <Gift className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-white tracking-tight flex items-center gap-2">
                  <span>{getWindowTitle(WINDOW_IDS.BONUS_PRODUCTS, 'Active Bonus Schemes & Free Goods')}</span>
                </h3>
                <p className="text-xs text-slate-300 font-medium mt-0.5">
                  Current manufacturer discount deals & free stock incentives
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

          {/* Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-3.5 bg-slate-50">
            {bonusSchemes.map((scheme) => (
              <div
                key={scheme.id}
                className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs hover:border-emerald-300 transition flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                    <Gift className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">{scheme.trigger}</h4>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200/60">
                        {scheme.deal}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="shrink-0 p-4 bg-white border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 font-sans">
            <span>Manufacturer Promotional Schemes</span>
            <span className="text-emerald-700 font-bold">Bonus Manager</span>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
