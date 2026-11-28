import React, { useEffect } from 'react';
import {
  FileText,
  FileSpreadsheet,
  Download,
  X,
  Users,
  IndianRupee,
  Clock,
  Award,
  AlertTriangle
} from 'lucide-react';
import { posSound } from '../utils/sound';
import GlobalModalPortal from './GlobalModalPortal';

export default function CustomerReportsModal({
  isOpen,
  onClose
}) {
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

  if (!isOpen) return null;

  const triggerExport = (format, reportType) => {
    posSound.playClick();
    let url = `/api/customers/export/${format}?`;
    if (reportType === 'due') {
      url += 'has_due=true';
    } else if (reportType === 'inactive') {
      url += 'status=INACTIVE';
    } else if (reportType === 'medical') {
      url += 'include_medical=true';
    }

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', '');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const REPORTS = [
    {
      id: 'full',
      title: 'Complete Customer Directory & Roster',
      desc: 'All registered customers with contact info, categories, and account status',
      icon: Users,
      color: 'blue'
    },
    {
      id: 'due',
      title: 'Outstanding Dues & Udhaar Ledger Report',
      desc: 'Audit list of all patients with pending balances, credit limits, and contact numbers',
      icon: IndianRupee,
      color: 'rose'
    },
    {
      id: 'medical',
      title: 'Clinical Summary & Chronic Patients List',
      desc: 'Specialized report including documented allergies, chronic conditions, and preferred doctors',
      icon: Award,
      color: 'indigo'
    },
    {
      id: 'inactive',
      title: 'Dormant & Inactive Patient Accounts',
      desc: 'Accounts flagged as inactive or requiring patient re-engagement outreach',
      icon: Clock,
      color: 'amber'
    }
  ];

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden border border-slate-200"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="shrink-0 bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-700 px-6 py-4 flex items-center justify-between text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center font-bold shrink-0">
                <FileText className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="font-black text-base leading-tight">Customer &amp; Patient Reports</h3>
                <p className="text-[11px] text-blue-100 font-medium mt-0.5">
                  Generate accounting ledgers, pending due audits, and registry summaries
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

          {/* Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-3.5 text-xs text-slate-700">
            {REPORTS.map((rep) => {
              const Icon = rep.icon;
              return (
                <div
                  key={rep.id}
                  className="p-4 bg-slate-50 hover:bg-slate-100/70 rounded-2xl border border-slate-200 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-xs">{rep.title}</h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">{rep.desc}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => triggerExport('xlsx', rep.id)}
                      className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl font-bold text-[11px] transition flex items-center gap-1"
                      title="Download as Excel (.xlsx)"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Excel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerExport('csv', rep.id)}
                      className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-xl font-bold text-[11px] transition flex items-center gap-1"
                      title="Download as CSV"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-600" />
                      <span>CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerExport('pdf', rep.id)}
                      className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl font-bold text-[11px] transition flex items-center gap-1"
                      title="Download Official PDF"
                    >
                      <FileText className="w-3.5 h-3.5 text-rose-600" />
                      <span>PDF</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="shrink-0 bg-slate-50 border-t border-slate-200 px-6 py-3.5 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </GlobalModalPortal>
  );
}
