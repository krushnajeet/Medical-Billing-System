import React, { useState, useEffect } from 'react';
import { Lock, AlertCircle, HelpCircle } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

/**
 * DynamicFormRenderer renders an application form dynamically according to the
 * administrator's published form layout, sections, active fields, and field-level permissions.
 */
export default function DynamicFormRenderer({
  formCode,
  values = {},
  onChange,
  errors = {},
  disabled = false,
  readOnly = false
}) {
  const { user } = useAuth();
  const [formDetail, setFormDetail] = useState(null);
  const [effectivePerms, setEffectivePerms] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!formCode) return;
    let isMounted = true;

    async function loadForm() {
      try {
        setLoading(true);
        const [detailRes, permsRes] = await Promise.all([
          api.getFormDetail(formCode),
          api.getEffectiveFieldPermissions(formCode, user?.role || 'PHARMACIST', user?.userId)
        ]);

        if (isMounted) {
          if (detailRes && detailRes.form) {
            setFormDetail(detailRes.form);
          }
          if (permsRes && permsRes.effectivePermissions) {
            setEffectivePerms(permsRes.effectivePermissions);
          }
        }
      } catch (err) {
        console.error(`Failed to load form definition for ${formCode}:`, err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadForm();
    return () => { isMounted = false; };
  }, [formCode, user?.role, user?.userId]);

  if (loading) {
    return (
      <div className="py-6 text-center text-xs text-slate-400 animate-pulse">
        Loading form fields…
      </div>
    );
  }

  if (!formDetail || !formDetail.sections) {
    return null;
  }

  const handleFieldChange = (fld, val) => {
    if (disabled || readOnly) return;
    if (onChange) {
      onChange(fld.fieldKey, val, fld.isCustom);
    }
  };

  const getFieldValue = (fld) => {
    if (fld.isCustom) {
      const customObj = values.customFields || values.custom_fields || {};
      return customObj[fld.fieldKey] !== undefined ? customObj[fld.fieldKey] : (fld.defaultValue ?? '');
    }
    return values[fld.fieldKey] !== undefined ? values[fld.fieldKey] : (fld.defaultValue ?? '');
  };

  return (
    <div className="space-y-6">
      {formDetail.sections.map((section, sIdx) => {
        // Filter to only fields that are active in the current layout
        const activeFields = (section.fields || []).filter(fld =>
          fld.isActive !== false && fld.isInLayout !== false
        );

        if (activeFields.length === 0) return null;

        return (
          <div key={section.id || sIdx} className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-1.5 flex items-center justify-between">
              <span>{section.sectionName}</span>
              <span className="text-[10px] text-slate-400 lowercase font-normal">{activeFields.length} fields</span>
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {activeFields.map((fld) => {
                const perm = effectivePerms[fld.fieldKey] || {};
                const canView = perm.canView !== false && !fld.isRestricted && fld.isVisible !== false;
                const isFieldReadOnly = readOnly || disabled || fld.isReadOnly || perm.isReadOnly || fld.isLocked;
                const isFieldRequired = fld.isRequired || perm.isRequired;
                const val = getFieldValue(fld);
                const err = errors[fld.fieldKey];

                if (!canView) return null;

                const colClass = fld.columnWidth === 'full' ? 'md:col-span-2' : '';

                return (
                  <div key={fld.id || fld.fieldKey} className={`space-y-1 ${colClass}`}>
                    <label className="block text-xs font-semibold text-slate-700 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        {fld.fieldLabel}
                        {isFieldRequired && <span className="text-red-500 font-bold">*</span>}
                        {fld.isLocked && (
                          <span title={fld.lockReason || 'Protected primary key'} className="text-slate-400">
                            <Lock className="w-2.5 h-2.5 inline ml-0.5" />
                          </span>
                        )}
                      </span>
                      {fld.isCustom && (
                        <span className="text-[9px] font-bold text-teal-700 bg-teal-50 px-1 py-0.2 rounded border border-teal-200">
                          Custom
                        </span>
                      )}
                    </label>

                    {/* ── Dynamic Input Controls by Field Type ── */}
                    {['single_select', 'radio'].includes(fld.fieldType) ? (
                      <select
                        disabled={isFieldReadOnly}
                        value={val || ''}
                        onChange={(e) => handleFieldChange(fld, e.target.value)}
                        className={`w-full px-3 py-2 text-xs border rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-500 transition ${
                          err ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-teal-500'
                        }`}
                      >
                        <option value="">-- Select {fld.fieldLabel} --</option>
                        {fld.options?.map((opt, oIdx) => (
                          <option key={oIdx} value={opt.value || opt.label}>
                            {opt.label || opt.value}
                          </option>
                        ))}
                      </select>
                    ) : fld.fieldType === 'checkbox' || fld.fieldType === 'toggle' ? (
                      <label className="flex items-center gap-2 text-xs py-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={isFieldReadOnly}
                          checked={Boolean(val)}
                          onChange={(e) => handleFieldChange(fld, e.target.checked)}
                          className="rounded text-teal-600 focus:ring-teal-500 disabled:opacity-50"
                        />
                        <span className="text-slate-600">{fld.placeholder || 'Enable'}</span>
                      </label>
                    ) : fld.fieldType === 'long_text' ? (
                      <textarea
                        rows={2}
                        disabled={isFieldReadOnly}
                        placeholder={fld.placeholder || ''}
                        value={val || ''}
                        onChange={(e) => handleFieldChange(fld, e.target.value)}
                        className={`w-full px-3 py-1.5 text-xs border rounded-lg disabled:bg-slate-100 disabled:text-slate-500 transition ${
                          err ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-teal-500'
                        }`}
                      />
                    ) : (
                      <input
                        type={
                          fld.fieldType === 'date' ? 'date' :
                          fld.fieldType === 'time' ? 'time' :
                          fld.fieldType === 'datetime' ? 'datetime-local' :
                          fld.fieldType === 'email' ? 'email' :
                          fld.fieldType === 'phone' ? 'tel' :
                          ['integer', 'decimal', 'currency'].includes(fld.fieldType) ? 'number' :
                          'text'
                        }
                        step={fld.fieldType === 'decimal' || fld.fieldType === 'currency' ? '0.01' : '1'}
                        disabled={isFieldReadOnly}
                        placeholder={fld.placeholder || (fld.fieldType === 'currency' ? '0.00' : '')}
                        value={val !== null && val !== undefined ? val : ''}
                        onChange={(e) => handleFieldChange(fld, e.target.value)}
                        className={`w-full px-3 py-2 text-xs border rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-500 transition ${
                          err ? 'border-red-400 focus:ring-red-200' : 'border-slate-300 focus:ring-teal-500'
                        }`}
                      />
                    )}

                    {err && (
                      <p className="text-[11px] text-red-600 flex items-center gap-1 mt-0.5">
                        <AlertCircle className="w-3 h-3" />
                        <span>{err}</span>
                      </p>
                    )}

                    {fld.helpText && !err && (
                      <p className="text-[10px] text-slate-400 mt-0.5">{fld.helpText}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
