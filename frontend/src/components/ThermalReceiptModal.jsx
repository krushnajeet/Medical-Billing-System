import React, { useState, useEffect } from 'react';
import { Printer, Download, X, CheckCircle2, QrCode, RotateCcw, Layers, AlertCircle, FileText, Eye } from 'lucide-react';
import { api } from '../api';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import { generateQRCodeSVG } from '../utils/qr';
import GlobalModalPortal from './GlobalModalPortal';
import FullBillReturnModal from './FullBillReturnModal';
import PartialBillReturnModal from './PartialBillReturnModal';

export default function ThermalReceiptModal({ sale, onClose, onInitiateReturn }) {
  const [paperWidth, setPaperWidth] = useState('80mm'); // 80mm or 58mm
  const [storeSettings, setStoreSettings] = useState(null);
  const [appSettings, setAppSettings] = useState(null);
  const [returnState, setReturnState] = useState(null);
  const [activeLocalModal, setActiveLocalModal] = useState(null);

  const invoiceNumber = sale?.invoiceNumber || sale?.id || 'INV-000000';

  useEffect(() => {
    async function loadSettings() {
      try {
        const [res, appRes] = await Promise.all([
          api.getSettings().catch(() => ({})),
          api.getAppSettings().catch(() => ({}))
        ]);
        if (res.success && res.settings) setStoreSettings(res.settings);
        if (appRes.success && appRes.settings) setAppSettings(appRes.settings);
      } catch (err) {
        console.error('Failed to load store settings for receipt:', err);
      }
    }
    loadSettings();
  }, []);

  useEffect(() => {
    if (!invoiceNumber || invoiceNumber === 'INV-000000') return;
    api.getOriginalSale(invoiceNumber)
      .then((res) => {
        if (res.success && res.bill) {
          setReturnState(res.bill);
        }
      })
      .catch((err) => {
        // Safe to ignore if bill not found
      });
  }, [invoiceNumber]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const handlePrint = () => {
    window.print();
  };

  if (!sale) return null;

  const gen = appSettings?.general || {};
  const bil = appSettings?.billing || {};
  const pdfCfg = appSettings?.pdf || {};
  const storeName = pdfCfg.businessName || gen.shopName || storeSettings?.shopName || storeSettings?.storeName || 'AAROGYAM PHARMACY & CLINIC';
  const tagline = pdfCfg.businessTagline || gen.shopTagline || storeSettings?.tagline || 'Retail Pharmacy & Surgical Care';
  const address = pdfCfg.businessAddress || gen.shopAddress || storeSettings?.shopAddress || storeSettings?.address || 'Shop #4, Galaxy Complex, Station Road';
  const phone = pdfCfg.businessPhone || gen.shopPhone || storeSettings?.shopPhone || storeSettings?.phone || '+91 98765 43210';
  const gstin = pdfCfg.businessGstin || gen.shopGstin || storeSettings?.shopGstin || storeSettings?.gstin || '27AAAAA0000A1Z5';
  const dlNumber = pdfCfg.businessDrugLicense || gen.shopDrugLicense || storeSettings?.shopDrugLicense || storeSettings?.drugLicense || 'MH-MZ4-142857 / 142858';
  const upiVpa = bil.upiVpa || storeSettings?.upiVpa || 'aarogyam@upi';

  const items = sale.items || [];
  const subtotal = Number(sale.subtotal || 0);
  const discount = Number(sale.discountAmount || sale.discount || 0);
  const tax = Number(sale.taxAmount || sale.tax || 0);
  const grandTotal = Number(sale.grandTotal || sale.totalAmount || 0);
  const roundOff = Number(sale.roundOff || 0);
  const paymentMode = sale.paymentMode || 'Cash';
  const saleDate = sale.createdAt
    ? new Date(sale.createdAt).toLocaleString('en-IN')
    : new Date().toLocaleString('en-IN');

  const upiQrString = `upi://pay?pa=${encodeURIComponent(upiVpa)}&pn=${encodeURIComponent(storeName)}&am=${grandTotal.toFixed(2)}&cu=INR&tn=${encodeURIComponent(invoiceNumber)}`;
  const qrSvg = generateQRCodeSVG(upiQrString, 90);

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-md bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header Controls (No-Print) */}
          <div className="shrink-0 p-4 bg-slate-900 text-white flex items-center justify-between no-print">
            <div className="flex items-center gap-2">
              <Printer className="w-5 h-5 text-emerald-400" />
              <h3 className="font-bold text-sm">
                {getWindowTitle(WINDOW_IDS.PRINT_BILL, 'Print Bill')}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              {/* 80mm vs 58mm Switcher */}
              <div className="flex bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => setPaperWidth('80mm')}
                  className={`px-2.5 py-1 rounded-md transition ${
                    paperWidth === '80mm'
                      ? 'bg-emerald-600 text-white font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  80mm
                </button>
                <button
                  type="button"
                  onClick={() => setPaperWidth('58mm')}
                  className={`px-2.5 py-1 rounded-md transition ${
                    paperWidth === '58mm'
                      ? 'bg-emerald-600 text-white font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  58mm
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Receipt Container */}
          <div className="p-6 overflow-y-auto flex-1 bg-slate-100 flex justify-center">
            <div
              id="printable-receipt"
              style={{ width: paperWidth === '80mm' ? '320px' : '240px' }}
              className="thermal-paper p-4 bg-white shadow-md border border-slate-200 text-black text-[11px] leading-tight select-text"
            >
              {/* Store Header */}
              <div className="text-center space-y-0.5 border-b border-dashed border-black pb-2.5 mb-2.5">
                <div className="font-black text-sm tracking-tight uppercase">
                  {storeName}
                </div>
                <div className="text-[10px] font-medium">{tagline}</div>
                <div className="text-[9px] text-gray-700">{address}</div>
                <div className="text-[9px] text-gray-700">Ph: {phone}</div>
                <div className="text-[9px] font-mono pt-1">
                  <span>GSTIN: {gstin}</span>
                </div>
                <div className="text-[9px] font-mono">
                  <span>D.L. No: {dlNumber}</span>
                </div>
              </div>

              {/* Invoice Meta */}
              <div className="border-b border-dashed border-black pb-2 mb-2 font-mono text-[10px] space-y-0.5">
                <div className="flex justify-between">
                  <span>Invoice: {invoiceNumber}</span>
                  <span>{paymentMode}</span>
                </div>
                <div className="flex justify-between text-gray-700">
                  <span>Date: {saleDate}</span>
                </div>
                {sale.customer && (
                  <div className="pt-1 text-[9px] border-t border-dotted border-gray-400">
                    <div>Patient: {sale.customer.name}</div>
                    {sale.customer.mobile && <div>Mob: {sale.customer.mobile}</div>}
                    {sale.doctor && <div>Doctor: Dr. {sale.doctor}</div>}
                  </div>
                )}
              </div>

              {/* Items Table */}
              <table className="w-full text-left border-collapse mb-2 font-mono text-[10px]">
                <thead>
                  <tr className="border-b border-black">
                    <th className="py-1">Item</th>
                    <th className="py-1 text-center">Qty</th>
                    <th className="py-1 text-right">Price</th>
                    <th className="py-1 text-right">Amt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-dotted divide-gray-300">
                  {items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-1 pr-1 font-sans">
                        <div className="font-bold leading-none">{item.name}</div>
                        <div className="text-[8px] text-gray-500 font-mono">
                          B:{item.batch_number || 'NA'} E:{item.expiry_date || 'NA'}
                        </div>
                      </td>
                      <td className="py-1 text-center align-top">{item.quantity}</td>
                      <td className="py-1 text-right align-top">
                        {(item.selling_price || 0).toFixed(2)}
                      </td>
                      <td className="py-1 text-right align-top font-bold">
                        {(item.total || (item.selling_price * item.quantity) || 0).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Total Calculation */}
              <div className="border-t border-dashed border-black pt-2 mb-2 font-mono text-[10px] space-y-1">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>₹{subtotal.toFixed(2)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-800">
                    <span>Discount:</span>
                    <span>-₹{discount.toFixed(2)}</span>
                  </div>
                )}
                {tax > 0 && (
                  <div className="flex justify-between">
                    <span>GST:</span>
                    <span>₹{tax.toFixed(2)}</span>
                  </div>
                )}
                {roundOff !== 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>Round Off:</span>
                    <span>{roundOff > 0 ? `+₹${roundOff.toFixed(2)}` : `-₹${Math.abs(roundOff).toFixed(2)}`}</span>
                  </div>
                )}
                <div className="flex justify-between text-xs font-black border-t border-b border-black py-1 my-1">
                  <span>GRAND TOTAL:</span>
                  <span>₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>

              {/* UPI QR Payment Block */}
              <div className="text-center py-2 border-b border-dashed border-black mb-2 flex flex-col items-center">
                <div
                  className="bg-white p-1 rounded border border-gray-300 mb-1"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
                <span className="font-mono text-[8px] text-gray-600 uppercase">
                  Scan &amp; Pay via Any UPI App
                </span>
                <span className="font-mono text-[8px] font-bold text-gray-800">
                  {upiVpa}
                </span>
              </div>

              {/* Footer Notice */}
              <div className="text-center text-[9px] space-y-0.5 leading-tight">
                <p className="font-bold">Thank You! Get Well Soon!</p>
                <p>Medicines once sold cannot be returned without bill.</p>
                <p className="font-mono text-[8px] text-gray-600 pt-1">
                  * Computer Generated Tax Invoice *
                </p>
              </div>
            </div>

            {/* Return History Section (No-Print) */}
            {returnState?.returnHistory && returnState.returnHistory.length > 0 && (
              <div className="no-print mt-3 mx-2 p-3 bg-amber-50 rounded-2xl border border-amber-200 text-xs space-y-2">
                <div className="flex items-center justify-between text-amber-900 font-extrabold text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                    <span>Return History ({returnState.returnHistory.length} returns)</span>
                  </div>
                  <span className="font-mono text-amber-800">
                    Total Refunded: ₹{Number(returnState.totalReturnedAmount || 0).toFixed(2)}
                  </span>
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {returnState.returnHistory.map((rh, idx) => (
                    <div
                      key={idx}
                      className="p-2 bg-white rounded-xl border border-amber-200/80 flex items-center justify-between text-[11px]"
                    >
                      <div>
                        <div className="font-mono font-bold text-slate-800">{rh.returnNumber}</div>
                        <div className="text-[10px] text-slate-500">
                          {rh.returnDate} • {rh.returnType?.replace(/_/g, ' ')}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono font-bold text-amber-900">
                          ₹{Number(rh.returnAmount || 0).toFixed(2)}
                        </div>
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                          {rh.refundStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quick Return Actions Bar (No-Print) */}
          <div className="no-print px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center gap-2">
            {returnState?.fullyReturned ? (
              <div className="flex-1 py-2 px-3 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold text-center flex items-center justify-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-700" />
                <span>Invoice Fully Returned (No Remaining Items)</span>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (onInitiateReturn) {
                      onInitiateReturn('full_bill_return', invoiceNumber);
                    } else {
                      setActiveLocalModal('full_bill_return');
                    }
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
                  title="Return all remaining medicines from this bill"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Full Bill Return</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (onInitiateReturn) {
                      onInitiateReturn('partial_bill_return', invoiceNumber);
                    } else {
                      setActiveLocalModal('partial_bill_return');
                    }
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 shadow-sm"
                  title="Select specific medicines to return"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Select Medicines to Return</span>
                </button>
              </>
            )}
          </div>

          {/* Footer Actions (No-Print) */}
          <div className="shrink-0 p-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between no-print gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition"
            >
              Close
            </button>

            <button
              type="button"
              onClick={() => api.openPdfDirect(api.getSalePdfUrl(invoiceNumber, false), `Tax_Invoice_${invoiceNumber}.pdf`).catch((err) => alert('PDF open failed: ' + err.message))}
              className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-sm"
              title="Open Official A4 Tax Invoice PDF"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>A4 Bill PDF</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const w = paperWidth === '58mm' ? 58 : 80;
                const url = `${api.getSaleThermalPdfUrl(invoiceNumber, false)}?width=${w}`;
                api.openPdfDirect(url, `Thermal_${paperWidth}_${invoiceNumber}.pdf`).catch((err) => alert('Thermal PDF failed: ' + err.message));
              }}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs rounded-xl transition flex items-center gap-1.5 shadow-sm"
              title="Open Thermal PDF"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{paperWidth} PDF</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Print Slip</span>
            </button>
          </div>
        </div>
      </div>

      {/* Local Modals fallback if onInitiateReturn is not handled by parent */}
      {activeLocalModal === 'full_bill_return' && (
        <FullBillReturnModal
          initialInvoiceNumber={invoiceNumber}
          onClose={() => setActiveLocalModal(null)}
          onSuccess={() => {
            setActiveLocalModal(null);
            onClose();
          }}
        />
      )}

      {activeLocalModal === 'partial_bill_return' && (
        <PartialBillReturnModal
          initialInvoiceNumber={invoiceNumber}
          onClose={() => setActiveLocalModal(null)}
          onSuccess={() => {
            setActiveLocalModal(null);
            onClose();
          }}
        />
      )}
    </GlobalModalPortal>
  );
}
