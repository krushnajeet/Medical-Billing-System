import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api';
import {
  Sparkles,
  Send,
  X,
  Bot,
  User,
  Check,
  RotateCcw,
  Copy,
  Printer,
  ShoppingCart,
  FileText,
  AlertTriangle,
  Lightbulb,
  ArrowRight
} from 'lucide-react';
import { posSound } from '../utils/sound';
import { WINDOW_IDS, getWindowTitle } from '../config/mmenu';
import GlobalModalPortal from './GlobalModalPortal';

function parseInlineMarkdown(text) {
  if (!text) return text;
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-2 py-0.5 rounded-lg bg-slate-100 font-mono text-emerald-800 text-xs font-semibold border border-slate-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={i} className="italic text-slate-600">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
}

function renderFormattedMarkdown(text) {
  if (!text) return null;
  const rawLines = text.split('\n');
  const elements = [];
  let tableBuffer = [];

  const flushTable = (key) => {
    if (tableBuffer.length === 0) return;
    const rows = tableBuffer
      .map((r) => r.trim())
      .filter((r) => r.startsWith('|') && r.endsWith('|'))
      .map((r) => r.split('|').slice(1, -1).map((c) => c.trim()));

    if (rows.length >= 2) {
      const headers = rows[0];
      const dataRows = rows.slice(1).filter((r) => !r.every((c) => c.replace(/[-:\s]/g, '') === ''));
      elements.push(
        <div key={key} className="my-3 overflow-x-auto rounded-2xl border border-slate-200 shadow-sm bg-white">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/90 border-b border-slate-200 text-slate-700 font-bold">
                {headers.map((h, hi) => (
                  <th key={hi} className="px-4 py-2.5 text-xs uppercase tracking-wider font-extrabold font-mono text-slate-800">
                    {parseInlineMarkdown(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dataRows.map((dr, ri) => (
                <tr key={ri} className="hover:bg-emerald-50/40 transition">
                  {dr.map((c, ci) => (
                    <td key={ci} className="px-4 py-2.5 text-slate-700 text-xs font-medium">
                      {parseInlineMarkdown(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    } else {
      tableBuffer.forEach((tblLine, ti) => {
        elements.push(
          <div key={`${key}-${ti}`} className="font-mono text-xs text-slate-700 whitespace-pre overflow-x-auto my-1">
            {tblLine}
          </div>
        );
      });
    }
    tableBuffer = [];
  };

  rawLines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      tableBuffer.push(trimmed);
      return;
    }
    if (tableBuffer.length > 0) {
      flushTable(`tbl-${idx}`);
    }

    if (trimmed.startsWith('### ')) {
      elements.push(
        <h4 key={idx} className="font-extrabold text-slate-900 text-base mt-4 mb-2 flex items-center gap-2">
          {parseInlineMarkdown(trimmed.replace('### ', ''))}
        </h4>
      );
      return;
    }

    if (trimmed.startsWith('#### ')) {
      elements.push(
        <h5 key={idx} className="font-bold text-slate-800 text-sm mt-3 mb-1.5">
          {parseInlineMarkdown(trimmed.replace('#### ', ''))}
        </h5>
      );
      return;
    }

    if (trimmed === '---') {
      elements.push(<hr key={idx} className="my-3 border-slate-200" />);
      return;
    }

    if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      elements.push(
        <div key={idx} className="flex gap-3 pl-2 my-1.5 text-sm text-slate-700">
          <span className="text-emerald-600 font-bold text-base leading-none mt-0.5">•</span>
          <div className="flex-1 leading-relaxed">{parseInlineMarkdown(trimmed.replace(/^[•\-\*]\s*/, ''))}</div>
        </div>
      );
      return;
    }

    if (trimmed) {
      elements.push(
        <p key={idx} className="text-sm text-slate-700 leading-relaxed my-2">
          {parseInlineMarkdown(trimmed)}
        </p>
      );
    }
  });

  if (tableBuffer.length > 0) {
    flushTable('tbl-end');
  }

  return elements;
}

export default function AICopilotModal({ isOpen, onClose, onApplyBillItems, onSelectSaleForPrint, setTab }) {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: "Hello! I am your **Aarogyam Pharmacy AI Copilot** (ChatGPT Clinical NLP). I can answer your questions with detailed clinical facts, generic salt substitutes, and live inventory lookups:\n\n• **💊 Drug Monographs**: *\"What is Paracetamol?\"*, *\"What is Augmentin 625 used for?\"*\n• **🔄 Generic Substitutes**: *\"What are generic substitutes for Augmentin 625?\"*\n• **⚠️ Safety & Interactions**: *\"Can I take Dolo with alcohol?\"*, *\"Is Augmentin safe in pregnancy?\"*\n• **🩺 OTC Symptom Triage**: *\"What to take for headache?\"*, *\"Medicine for wet cough\"*\n• **🧾 Instant Billing**: *\"Bill 2 strips of Dolo 650 to Ramesh in Cash\"*\n• **📊 Sales & Stock**: *\"How much sale today happen?\"*, *\"Which medicines are out of stock?\"*",
      actions: [
        { label: "🔍 Augmentin Substitutes", type: "PROMPT", payload: "What are generic substitutes for Augmentin 625?" },
        { label: "⚠️ Dolo with Alcohol?", type: "PROMPT", payload: "Can I take Dolo with alcohol?" },
        { label: "💊 Paracetamol Dosage", type: "PROMPT", payload: "What is Paracetamol and its dosage?" },
        { label: "💰 Today's Sales", type: "PROMPT", payload: "How much sale today happen?" }
      ]
    }
  ]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSend = async (customPrompt) => {
    const promptToSend = customPrompt || query;
    if (!promptToSend.trim() || loading) return;

    posSound.playClick();
    const userMsg = { role: 'user', text: promptToSend };
    setMessages((prev) => [...prev, userMsg]);
    setQuery('');
    setLoading(true);

    try {
      const res = await api.askAI(promptToSend);
      if (res.success) {
        const assistantMsg = {
          role: 'assistant',
          text: res.answer || res.message || 'No response returned from copilot.',
          actions: res.actions || [],
          billData: res.billData || null,
          intent: res.intent || null
        };
        posSound.playSuccess();
        setMessages((prev) => [...prev, assistantMsg]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: `⚠️ **Notice**: ${res.message || 'Unable to process query.'}`
          }
        ]);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `⚠️ **Connection Error**: ${err.message || 'Could not communicate with the pharmacy intelligence engine.'}`
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearChat = () => {
    posSound.playClick();
    setMessages([
      {
        role: 'assistant',
        text: "Conversation reset. How can I assist you with clinical facts, substitutions, or pharmacy operations today?",
        actions: [
          { label: "🔍 Augmentin Substitutes", type: "PROMPT", payload: "What are generic substitutes for Augmentin 625?" },
          { label: "⚠️ Dolo with Alcohol?", type: "PROMPT", payload: "Can I take Dolo with alcohol?" },
          { label: "💊 Paracetamol Dosage", type: "PROMPT", payload: "What is Paracetamol and its dosage?" },
          { label: "💰 Today's Sales", type: "PROMPT", payload: "How much sale today happen?" }
        ]
      }
    ]);
  };

  const handleApplyItemsToCart = (items) => {
    if (!items || items.length === 0) return;
    posSound.playSuccess();
    onApplyBillItems(items);
    onClose();
  };

  const quickPrompts = [
    "Augmentin Substitutes",
    "Can I take Dolo with alcohol?",
    "Paracetamol Monograph",
    "Today's Sales Summary",
    "Low Stock Medicines",
    "Bill 2 Dolo 650 to Ramesh in Cash"
  ];

  return (
    <GlobalModalPortal>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-sm select-none"
        style={{ margin: 0, top: 0, left: 0, right: 0, bottom: 0, width: '100vw', height: '100vh' }}
        onClick={onClose}
      >
        <div
          className="relative w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]"
          style={{
            boxShadow: '0 25px 70px -10px rgba(0,0,0,0.3), 0 0 0 1px rgba(0,0,0,0.06)'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* ChatGPT Style Top Header */}
          <div className="shrink-0 p-5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-indigo-600 flex items-center justify-center shadow-md shadow-emerald-500/25 ring-2 ring-emerald-500/30">
              <Bot className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="font-extrabold text-base tracking-tight text-white">
                  {getWindowTitle(WINDOW_IDS.AI_COPILOT, 'Medical AI Copilot')}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-mono font-bold border border-emerald-500/40 uppercase tracking-wide">
                  Clinical NLP & Telemetry
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Natural language billing, salt substitutions, interactions & analytics
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleClearChat}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition btn-tactile"
              title="Reset Conversation"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition btn-tactile"
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ChatGPT Messages Stream */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-50">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex gap-3.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}
            >
              {m.role === 'assistant' && (
                <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-1 shadow-sm">
                  <Bot className="w-5 h-5" />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-3xl p-5 shadow-soft ${
                  m.role === 'user'
                    ? 'bg-slate-900 text-white rounded-br-none'
                    : 'bg-white text-slate-800 border border-slate-200/90 rounded-bl-none'
                }`}
              >
                {m.role === 'user' ? (
                  <p className="text-sm font-medium leading-relaxed">{m.text}</p>
                ) : (
                  <div>
                    {renderFormattedMarkdown(m.text)}

                    {/* Action Pills */}
                    {m.actions && m.actions.length > 0 && (
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2.5 flex-wrap">
                        {m.actions.map((act, actIdx) => (
                          <button
                            key={actIdx}
                            onClick={() => {
                              if (act.type === 'PROMPT') {
                                handleSend(act.payload);
                              } else if (act.type === 'NAVIGATE') {
                                setTab && setTab(act.payload);
                                onClose();
                              } else if (act.type === 'OPEN_INVOICE' || act.type === 'PRINT_INVOICE') {
                                onSelectSaleForPrint && onSelectSaleForPrint({ invoiceNumber: act.payload });
                              }
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold border border-emerald-200/80 shadow-xs hover:shadow-sm transition flex items-center gap-2 btn-tactile"
                          >
                            <span>{act.label}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* If Bill was synthesized by AI, show direct 1-click Action button */}
                    {m.billData && m.billData.items && (
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
                        <span className="text-xs font-mono text-emerald-700 font-bold">
                          {m.billData.items.length} item(s) prepared via FEFO
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleApplyItemsToCart(m.billData.items)}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md transition flex items-center gap-2 btn-tactile"
                          >
                            <ShoppingCart className="w-4 h-4" />
                            <span>Load into Cart & Checkout</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {m.role === 'user' && (
                <div className="w-9 h-9 rounded-2xl bg-slate-800 text-white flex items-center justify-center shrink-0 mt-1 shadow-sm">
                  <User className="w-5 h-5" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex gap-3.5 items-center text-sm text-slate-500 italic py-2 animate-fade-in">
              <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 animate-pulse shadow-sm">
                <Sparkles className="w-5 h-5 text-amber-300" />
              </div>
              <span>ChatGPT Copilot is analyzing clinical pharmacology & live FEFO stock...</span>
            </div>
          )}
          <div ref={scrollRef} />
        </div>

        {/* Quick Suggestion Chips */}
        <div className="p-3 bg-white border-t border-slate-100 flex items-center gap-2.5 overflow-x-auto no-scrollbar">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider pl-2 shrink-0">
            Suggested Prompts:
          </span>
          {quickPrompts.map((qp, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(qp)}
              className="px-3.5 py-1.5 rounded-xl bg-slate-50 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 text-slate-600 text-xs font-semibold whitespace-nowrap transition border border-slate-200 btn-tactile"
            >
              {qp}
            </button>
          ))}
        </div>

        {/* Bottom Input Field */}
        <div className="shrink-0 p-4 bg-white border-t border-slate-200">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2.5 bg-slate-50 border border-slate-300 rounded-2xl p-2 focus-within:border-emerald-600 focus-within:bg-white focus-within:ring-4 focus-within:ring-emerald-500/10 transition"
          >
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask anything (e.g. 'Substitutes for Augmentin', 'Dolo with alcohol?', 'Bill 2 Dolo')..."
              className="flex-1 px-3 py-2 bg-transparent text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="p-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white rounded-xl transition shadow-sm btn-tactile"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
          <div className="flex items-center justify-between text-xs text-slate-400 mt-2.5 px-2">
            <span>AI Clinical & Inventory Assistant</span>
            <span>Natural language search & recommendations</span>
          </div>
        </div>
      </div>
    </div>
    </GlobalModalPortal>
  );
}
