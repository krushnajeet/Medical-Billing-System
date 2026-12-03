import React, { useState, useEffect } from 'react';
import { api } from '../api';
import {
  Tag,
  X,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Layers
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

export default function MedicineCategoriesModal({
  isOpen,
  onClose,
  categories = [],
  onCategoriesChanged
}) {
  if (!isOpen) return null;

  const [newCatName, setNewCatName] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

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

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    setLoading(true);
    setErrorMsg('');
    try {
      const res = await api.addCategory({
        name: newCatName.trim(),
        description: description.trim()
      });
      if (res.success) {
        posSound.playSuccess();
        setSuccessMsg(res.message || 'Category added successfully!');
        setNewCatName('');
        setDescription('');
        onCategoriesChanged?.();
        setTimeout(() => setSuccessMsg(''), 2500);
      } else {
        throw new Error(res.detail || res.message || 'Failed to add category');
      }
    } catch (err) {
      posSound.playWarning();
      setErrorMsg(err.message || 'Error creating category');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCategory = async (catName) => {
    if (!window.confirm(`Are you sure you want to remove the "${catName}" category?`)) return;
    try {
      await api.deleteCategory(catName);
      posSound.playClick();
      onCategoriesChanged?.();
    } catch (err) {
      alert(err.message || 'Failed to delete category');
    }
  };

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
      <div
        className="relative w-full max-w-lg bg-white rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[88vh] overflow-hidden border border-slate-200"
        style={{
          boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. FIXED HEADER (shrink-0) */}
        <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-5 sm:px-6 py-4 flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold shrink-0">
              <Tag className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-base leading-tight">
                {getWindowTitle(WINDOW_IDS.MEDICINE_CATEGORIES, 'Medicine Categories Manager')}
              </h3>
              <p className="text-[11px] text-blue-100 font-medium">
                Therapeutic classification of drugs &amp; pharmaceuticals
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/20 hover:bg-white/35 text-white flex items-center justify-center transition active:scale-95"
            title="Close (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* NOTIFICATIONS (shrink-0) */}
        {errorMsg && (
          <div className="shrink-0 mx-5 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg('')} className="text-rose-500 hover:text-rose-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {successMsg && (
          <div className="shrink-0 mx-5 mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* 2. SCROLLABLE BODY (flex-1 min-h-0 overflow-y-auto) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4 text-xs text-slate-700">
          {/* Add Category Form */}
          <form onSubmit={handleAddCategory} className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
            <label className="font-bold text-slate-700 block">Add New Category</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g. Ophthalmology, Oncology, Ayurveda"
                className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold text-slate-900 outline-none focus:border-blue-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition flex items-center gap-1 active:scale-95 disabled:opacity-60 shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>
          </form>

          {/* Category List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-700">Existing Categories</span>
              <span className="text-xs text-slate-400 font-semibold">{categories.length} total</span>
            </div>
            <div className="space-y-1.5 p-2 bg-slate-50/70 rounded-2xl border border-slate-200/80">
              {categories.map((cat, idx) => (
                <div
                  key={idx}
                  className="px-3 py-2 bg-white rounded-xl border border-slate-200/60 flex items-center justify-between text-xs hover:border-slate-300 transition shadow-2xs"
                >
                  <span className="font-bold text-slate-800">{cat}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    title="Delete Category"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 3. FIXED STICKY ACTION BAR (shrink-0) */}
        <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-5 sm:px-6 py-3.5 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition active:scale-95 text-xs shadow-2xs"
          >
            Done (Esc)
          </button>
        </div>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
