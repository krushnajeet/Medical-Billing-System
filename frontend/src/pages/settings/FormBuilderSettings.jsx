import React, { useState, useEffect } from 'react';
import {
  Layers, Plus, Edit3, Trash2, Eye, RotateCcw, Save, Check, X,
  AlertTriangle, Shield, CheckCircle2, ChevronDown, ChevronRight,
  Sliders, Grid, Move, HelpCircle, User, Users, Lock, Unlock, FileText,
  ArrowUp, ArrowDown, History, CheckCircle, RefreshCw, Undo2, LayoutList,
  Columns, ExternalLink, ShieldCheck, EyeOff, LayoutGrid, Info
} from 'lucide-react';
import { api } from '../../api';
import { WINDOW_IDS, getWindowTitle } from '../../config/mmenu';
import { posSound } from '../../utils/sound';

const FIELD_TYPES = [
  { value: 'short_text', label: '1. Short Text (Single Line)' },
  { value: 'long_text', label: '2. Long Text / Textarea' },
  { value: 'integer', label: '3. Integer (Whole Number)' },
  { value: 'decimal', label: '4. Decimal Number' },
  { value: 'currency', label: '5. Currency (₹ Rupee)' },
  { value: 'date', label: '6. Date Picker' },
  { value: 'time', label: '7. Time Picker' },
  { value: 'datetime', label: '8. Date & Time' },
  { value: 'email', label: '9. Email Address' },
  { value: 'phone', label: '10. Phone / Mobile Number' },
  { value: 'single_select', label: '11. Single Select Dropdown' },
  { value: 'multi_select', label: '12. Multi-Select Dropdown' },
  { value: 'radio', label: '13. Radio Buttons' },
  { value: 'checkbox', label: '14. Checkbox (Yes/No)' },
  { value: 'toggle', label: '15. Switch / Toggle' },
  { value: 'file', label: '16. File Attachment' },
  { value: 'image', label: '17. Image Upload' },
  { value: 'url', label: '18. Web URL' },
  { value: 'auto_number', label: '19. Auto-generated Display ID' },
  { value: 'calculated', label: '20. Calculated Field' },
  { value: 'linked_record', label: '21. Linked Reference Record' }
];

export default function FormBuilderSettings() {
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'editor'
  const [forms, setForms] = useState([]);
  const [selectedFormCode, setSelectedFormCode] = useState('patient_form');
  const [formDetail, setFormDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [notification, setNotification] = useState(null);

  // Modals
  const [showAddFieldModal, setShowAddFieldModal] = useState(false);
  const [showAddSectionModal, setShowAddSectionModal] = useState(false);
  const [showEditFieldModal, setShowEditFieldModal] = useState(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [previewRole, setPreviewRole] = useState('ADMIN');
  const [previewData, setPreviewData] = useState(null);
  const [versionHistory, setVersionHistory] = useState([]);

  // Field Form State
  const [fieldForm, setFieldForm] = useState({
    fieldLabel: '',
    fieldKey: '',
    fieldType: 'short_text',
    sectionId: '',
    description: '',
    placeholder: '',
    defaultValue: '',
    helpText: '',
    isRequired: false,
    isVisible: true,
    isReadOnly: false,
    isRestricted: false,
    columnWidth: 'half',
    optionsText: ''
  });

  // Section Form State
  const [sectionForm, setSectionForm] = useState({
    sectionName: '',
    sectionCode: ''
  });

  const notify = (msg, type = 'success') => {
    setNotification({ msg, type });
    if (type === 'success') posSound.playSuccess();
    else posSound.playError();
    setTimeout(() => setNotification(null), 5000);
  };

  const fetchForms = async () => {
    try {
      setLoading(true);
      const res = await api.getForms();
      if (res && res.forms) {
        setForms(res.forms);
      }
    } catch (err) {
      notify(err.message || 'Failed to load forms list', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchFormDetail = async (code) => {
    try {
      setLoading(true);
      const res = await api.getFormDetail(code);
      if (res && res.form) {
        setFormDetail(res.form);
      }
    } catch (err) {
      notify(err.message || 'Failed to load form details', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchForms();
  }, []);

  useEffect(() => {
    if (selectedFormCode) {
      fetchFormDetail(selectedFormCode);
    }
  }, [selectedFormCode]);

  const handleSelectFormToEdit = (code) => {
    posSound.playClick();
    setSelectedFormCode(code);
    setActiveTab('editor');
  };

  // Section management
  const handleAddSection = async (e) => {
    e.preventDefault();
    if (!sectionForm.sectionName.trim()) return;
    try {
      setActionLoading(true);
      await api.createFormSection(selectedFormCode, {
        sectionName: sectionForm.sectionName.trim(),
        sectionCode: sectionForm.sectionCode.trim() || undefined
      });
      notify('Section added successfully');
      setShowAddSectionModal(false);
      setSectionForm({ sectionName: '', sectionCode: '' });
      await fetchFormDetail(selectedFormCode);
      await fetchForms();
    } catch (err) {
      notify(err.message || 'Failed to create section', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Add Field
  const handleAddField = async (e) => {
    e.preventDefault();
    if (!fieldForm.fieldLabel.trim()) return;
    try {
      setActionLoading(true);
      let options = undefined;
      if (['single_select', 'multi_select', 'radio'].includes(fieldForm.fieldType) && fieldForm.optionsText) {
        options = fieldForm.optionsText
          .split('\n')
          .map(o => o.trim())
          .filter(Boolean)
          .map(val => ({ label: val, value: val }));
      }

      await api.createFormField(selectedFormCode, {
        fieldLabel: fieldForm.fieldLabel.trim(),
        fieldKey: fieldForm.fieldKey.trim() || undefined,
        fieldType: fieldForm.fieldType,
        sectionId: fieldForm.sectionId || undefined,
        description: fieldForm.description,
        placeholder: fieldForm.placeholder,
        defaultValue: fieldForm.defaultValue,
        helpText: fieldForm.helpText,
        isRequired: fieldForm.isRequired,
        isVisible: fieldForm.isVisible,
        isReadOnly: fieldForm.isReadOnly,
        isRestricted: fieldForm.isRestricted,
        columnWidth: fieldForm.columnWidth,
        options: options
      });

      notify(`Custom field "${fieldForm.fieldLabel}" added successfully`);
      setShowAddFieldModal(false);
      await fetchFormDetail(selectedFormCode);
      await fetchForms();
    } catch (err) {
      notify(err.message || 'Failed to add custom field', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Update Field
  const handleUpdateField = async (e) => {
    e.preventDefault();
    if (!showEditFieldModal) return;
    try {
      setActionLoading(true);
      let options = undefined;
      if (['single_select', 'multi_select', 'radio'].includes(showEditFieldModal.fieldType) && showEditFieldModal.optionsText) {
        options = showEditFieldModal.optionsText
          .split('\n')
          .map(o => o.trim())
          .filter(Boolean)
          .map(val => ({ label: val, value: val }));
      }

      await api.updateFormField(selectedFormCode, showEditFieldModal.id, {
        fieldLabel: showEditFieldModal.fieldLabel,
        fieldType: showEditFieldModal.fieldType,
        sectionId: showEditFieldModal.sectionId,
        description: showEditFieldModal.description,
        placeholder: showEditFieldModal.placeholder,
        defaultValue: showEditFieldModal.defaultValue,
        helpText: showEditFieldModal.helpText,
        isRequired: showEditFieldModal.isRequired,
        isVisible: showEditFieldModal.isVisible,
        isReadOnly: showEditFieldModal.isReadOnly,
        isRestricted: showEditFieldModal.isRestricted,
        columnWidth: showEditFieldModal.columnWidth,
        options: options
      });

      notify(`Field "${showEditFieldModal.fieldLabel}" updated`);
      setShowEditFieldModal(null);
      await fetchFormDetail(selectedFormCode);
      await fetchForms();
    } catch (err) {
      notify(err.message || 'Failed to update field', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Remove from Form Layout (Preserves historical data)
  const handleRemoveFromLayout = async (fieldKey, fieldLabel) => {
    if (!window.confirm(`Remove "${fieldLabel}" from visible form layout?\n\n• The field will be hidden from the active form.\n• All existing historical records and database values remain safely preserved.\n• You can restore this field back into the form at any time.`)) {
      return;
    }
    try {
      setActionLoading(true);
      await api.removeFormFieldFromLayout(selectedFormCode, fieldKey);
      notify(`"${fieldLabel}" removed from active form layout (data preserved)`);
      await fetchFormDetail(selectedFormCode);
      await fetchForms();
    } catch (err) {
      notify(err.message || 'Failed to remove field from layout', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Restore Field to Layout
  const handleRestoreToLayout = async (fieldKey, fieldLabel) => {
    try {
      setActionLoading(true);
      await api.restoreFormFieldToLayout(selectedFormCode, fieldKey);
      notify(`"${fieldLabel}" restored to active form layout`);
      await fetchFormDetail(selectedFormCode);
      await fetchForms();
    } catch (err) {
      notify(err.message || 'Failed to restore field to layout', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Permanently Delete Custom Field (Only for custom fields, strictly blocked for system)
  const handlePermanentDelete = async (fieldKey, fieldLabel) => {
    if (!window.confirm(`⚠️ PERMANENTLY DELETE CUSTOM FIELD "${fieldLabel}"?\n\nThis will remove the custom field definition permanently.\nBuilt-in system fields cannot be deleted.\n\nAre you sure you want to proceed?`)) {
      return;
    }
    try {
      setActionLoading(true);
      await api.permanentlyDeleteFormField(selectedFormCode, fieldKey);
      notify(`Custom field "${fieldLabel}" permanently deleted`);
      await fetchFormDetail(selectedFormCode);
      await fetchForms();
    } catch (err) {
      notify(err.message || 'Failed to delete custom field', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Reorder field within section
  const handleMoveField = async (section, fldIndex, direction) => {
    const fields = [...(section.fields || [])];
    const targetIndex = direction === 'up' ? fldIndex - 1 : fldIndex + 1;
    if (targetIndex < 0 || targetIndex >= fields.length) return;

    const temp = fields[fldIndex];
    fields[fldIndex] = fields[targetIndex];
    fields[targetIndex] = temp;

    const fieldOrders = fields.map((f, idx) => ({ id: f.id, displayOrder: idx + 1 }));

    try {
      setActionLoading(true);
      await api.reorderFormFields(selectedFormCode, { fieldOrders });
      await fetchFormDetail(selectedFormCode);
    } catch (err) {
      notify(err.message || 'Failed to reorder fields', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Save Draft
  const handleSaveDraft = async () => {
    try {
      setActionLoading(true);
      await api.saveFormDraft(selectedFormCode, {
        notes: `Draft saved on ${new Date().toLocaleTimeString()}`
      });
      notify('Form draft configuration saved successfully');
    } catch (err) {
      notify(err.message || 'Failed to save draft', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Publish Changes
  const handlePublishChanges = async () => {
    if (!window.confirm(`Publish changes to "${formDetail?.formName || selectedFormCode}"?\n\n• Form version will increment to v${(formDetail?.version || 1) + 1}.\n• System validates primary keys and layout integrity.\n• Audit snapshot will be archived with full rollback support.\n• Live application forms will update immediately.`)) {
      return;
    }
    try {
      setActionLoading(true);
      const res = await api.publishFormChanges(selectedFormCode);
      notify(`✓ Form published successfully! Now active as v${res.version || (formDetail?.version || 1) + 1}`);
      await fetchFormDetail(selectedFormCode);
      await fetchForms();
    } catch (err) {
      notify(err.message || 'Publish validation failed', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Reset Form
  const handleResetForm = async () => {
    if (!window.confirm(`Reset "${formDetail?.formName || selectedFormCode}" to factory defaults?\nAll custom sections and custom fields will be reset.`)) {
      return;
    }
    try {
      setActionLoading(true);
      await api.resetFormToFactory(selectedFormCode);
      notify('Form reset to factory default layout');
      await fetchFormDetail(selectedFormCode);
      await fetchForms();
    } catch (err) {
      notify(err.message || 'Failed to reset form', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  // Preview Form
  const handleOpenPreview = async (role = previewRole) => {
    try {
      setPreviewRole(role);
      const res = await api.previewForm(selectedFormCode, role);
      if (res && res.preview) {
        setPreviewData(res.preview);
        setShowPreviewModal(true);
      }
    } catch (err) {
      notify(err.message || 'Failed to load preview', 'error');
    }
  };

  // Version History
  const handleOpenHistory = async () => {
    try {
      setActionLoading(true);
      const res = await api.getFormHistory(selectedFormCode);
      setVersionHistory(res.history || []);
      setShowHistoryModal(true);
    } catch (err) {
      notify(err.message || 'Failed to fetch version history', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleRollbackVersion = async (historyId, versionNum) => {
    if (!window.confirm(`Roll back to published Version v${versionNum}?\n\nThis will restore the form layout snapshot while safely preserving any new custom field definitions.`)) {
      return;
    }
    try {
      setActionLoading(true);
      await api.restoreFormVersion(selectedFormCode, historyId);
      notify(`✓ Form rolled back to v${versionNum}`);
      setShowHistoryModal(false);
      await fetchFormDetail(selectedFormCode);
      await fetchForms();
    } catch (err) {
      notify(err.message || 'Rollback failed', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const currentSummary = forms.find(f => f.formCode === selectedFormCode) || {};

  // Extract all inactive/removed fields across sections
  const removedFields = [];
  if (formDetail && formDetail.sections) {
    formDetail.sections.forEach(sec => {
      (sec.fields || []).forEach(fld => {
        if (fld.isInLayout === false) {
          removedFields.push({ ...fld, sectionName: sec.sectionName });
        }
      });
    });
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in text-slate-800">
      {/* ── Top Notification Banner ── */}
      {notification && (
        <div className={`p-3.5 rounded-xl flex items-center justify-between text-xs font-semibold shadow-sm transition ${
          notification.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
        }`}>
          <div className="flex items-center gap-2">
            {notification.type === 'error' ? <AlertTriangle className="w-4 h-4 flex-shrink-0" /> : <CheckCircle2 className="w-4 h-4 flex-shrink-0" />}
            <span>{notification.msg}</span>
          </div>
          <button onClick={() => setNotification(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── Header with View Switcher ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2.5">
            <Sliders className="w-6 h-6 text-teal-600" />
            {getWindowTitle(WINDOW_IDS.FORM_BUILDER)}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Administer form structure, add/remove fields, manage sections, and rearrange layout with primary key safety.
          </p>
        </div>

        {/* View Tabs */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
          <button
            onClick={() => { posSound.playClick(); setActiveTab('dashboard'); }}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition ${
              activeTab === 'dashboard' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5 text-blue-600" />
            All Forms Overview ({forms.length})
          </button>
          <button
            onClick={() => { posSound.playClick(); setActiveTab('editor'); }}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg transition ${
              activeTab === 'editor' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5 text-teal-600" />
            Form Structure Editor
          </button>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════════════ */}
      {/* TAB 1: FORM MANAGEMENT DASHBOARD (ALL FORMS TABLE)                      */}
      {/* ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'dashboard' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="font-bold text-sm text-slate-900">Application Forms Registry</h2>
                <p className="text-xs text-slate-500">Manage structure, custom fields, and versions across all application modules</p>
              </div>
              <span className="text-xs font-mono font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-lg">
                {forms.length} Forms Supported
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50/75 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Form Name & Code</th>
                    <th className="py-3 px-4">Module</th>
                    <th className="py-3 px-4 text-center">Version</th>
                    <th className="py-3 px-4 text-center">Total Fields</th>
                    <th className="py-3 px-4 text-center">Active Fields</th>
                    <th className="py-3 px-4 text-center">Custom</th>
                    <th className="py-3 px-4 text-center">Locked Keys</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {forms.map(form => (
                    <tr key={form.formCode} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                          {form.formName}
                        </div>
                        <code className="text-[10px] text-slate-400 font-mono">{form.formCode}</code>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 capitalize">
                          {form.moduleCode}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-50 text-purple-700 border border-purple-200">
                          v{form.version || 1}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-700">
                        {form.totalFields || 0}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                          {form.activeFields ?? form.totalFields ?? 0}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        {form.customFields > 0 ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800">
                            +{form.customFields}
                          </span>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                          <Lock className="w-2.5 h-2.5" /> {form.lockedFields || 1}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleSelectFormToEdit(form.formCode)}
                            className="px-2.5 py-1 text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white rounded-lg shadow-sm flex items-center gap-1 transition"
                            title="Edit form fields, layout, and sections"
                          >
                            <Edit3 className="w-3 h-3" /> Edit Form
                          </button>
                          <button
                            onClick={async () => {
                              setSelectedFormCode(form.formCode);
                              await handleOpenPreview('ADMIN');
                            }}
                            className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                            title="Preview form"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════ */}
      {/* TAB 2: FORM STRUCTURE EDITOR                                           */}
      {/* ════════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'editor' && (
        <div className="space-y-6">
          {/* Top Form Selection & Publishing Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <button
                onClick={() => { posSound.playClick(); setActiveTab('dashboard'); }}
                className="px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg shadow-sm flex items-center gap-1 transition"
              >
                ← Back to All Forms
              </button>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-700 whitespace-nowrap">Editing Form:</label>
                <select
                  value={selectedFormCode}
                  onChange={(e) => {
                    posSound.playClick();
                    setSelectedFormCode(e.target.value);
                  }}
                  className="bg-white border border-slate-300 text-slate-800 text-xs font-bold rounded-lg px-3 py-1.5 shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-500 min-w-[240px]"
                >
                  {forms.map(f => (
                    <option key={f.formCode} value={f.formCode}>
                      {f.formName} (v{f.version || 1})
                    </option>
                  ))}
                </select>
              </div>

              <span className="px-2.5 py-1 rounded-md bg-purple-50 border border-purple-200 text-purple-800 text-xs font-mono font-bold">
                Published: v{formDetail?.version || 1}
              </span>
            </div>

            {/* Workflow Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleSaveDraft}
                disabled={actionLoading}
                className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg shadow-sm flex items-center gap-1.5 transition"
                title="Save draft without publishing live"
              >
                <Save className="w-3.5 h-3.5 text-slate-600" /> Save Draft
              </button>

              <button
                onClick={() => handleOpenPreview('ADMIN')}
                className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg shadow-sm flex items-center gap-1.5 transition"
              >
                <Eye className="w-3.5 h-3.5 text-blue-600" /> Live Preview
              </button>

              <button
                onClick={handleOpenHistory}
                className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg shadow-sm flex items-center gap-1.5 transition"
                title="View version history and rollback"
              >
                <History className="w-3.5 h-3.5 text-purple-600" /> Version History
              </button>

              <button
                onClick={handleResetForm}
                disabled={actionLoading}
                className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-red-50 hover:text-red-700 text-slate-600 rounded-lg shadow-sm flex items-center gap-1.5 transition"
                title="Reset to factory default fields"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>

              <button
                onClick={handlePublishChanges}
                disabled={actionLoading}
                className="px-4 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow flex items-center gap-1.5 transition"
                title="Validate integrity and deploy live to production"
              >
                <CheckCircle2 className="w-4 h-4" /> Publish Changes
              </button>
            </div>
          </div>

          {/* KPI Stat Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-sm">
              <span className="text-slate-500 font-semibold block">Total Fields</span>
              <strong className="text-lg font-bold text-slate-900">{formDetail?.totalFields || currentSummary.totalFields || 0}</strong>
            </div>
            <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-sm">
              <span className="text-emerald-600 font-semibold block">Active in Form Layout</span>
              <strong className="text-lg font-bold text-emerald-700">
                {(formDetail?.totalFields || currentSummary.totalFields || 0) - removedFields.length}
              </strong>
            </div>
            <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-sm">
              <span className="text-teal-600 font-semibold block">Custom Fields</span>
              <strong className="text-lg font-bold text-teal-700">{currentSummary.customFields || 0}</strong>
            </div>
            <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-sm">
              <span className="text-amber-600 font-semibold block flex items-center gap-1">
                <Lock className="w-3 h-3" /> Protected Primary Keys
              </span>
              <strong className="text-lg font-bold text-amber-700">{currentSummary.lockedFields || 1}</strong>
            </div>
          </div>

          {/* Builder Action Toolbar */}
          <div className="flex items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Form Structure:</span>
              <span className="text-xs text-slate-500">
                Arrange fields, set widths, or remove non-essential fields to simplify data entry.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setSectionForm({ sectionName: '', sectionCode: '' });
                  setShowAddSectionModal(true);
                }}
                className="px-3.5 py-1.5 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg shadow-sm flex items-center gap-1.5 transition"
              >
                <Layers className="w-3.5 h-3.5 text-blue-600" /> + Add Section
              </button>
              <button
                onClick={() => {
                  setFieldForm({
                    fieldLabel: '',
                    fieldKey: '',
                    fieldType: 'short_text',
                    sectionId: formDetail?.sections?.[0]?.id || '',
                    description: '',
                    placeholder: '',
                    defaultValue: '',
                    helpText: '',
                    isRequired: false,
                    isVisible: true,
                    isReadOnly: false,
                    isRestricted: false,
                    columnWidth: 'half',
                    optionsText: ''
                  });
                  setShowAddFieldModal(true);
                }}
                className="px-4 py-1.5 text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white rounded-lg shadow flex items-center gap-1.5 transition"
              >
                <Plus className="w-4 h-4" /> + Add New Field
              </button>
            </div>
          </div>

          {/* ── Active Form Sections & Fields ── */}
          {loading ? (
            <div className="p-16 text-center text-xs text-slate-400">Loading form architecture…</div>
          ) : formDetail ? (
            <div className="space-y-6">
              {formDetail.sections?.map((section, sIdx) => {
                const activeFields = (section.fields || []).filter(f => f.isInLayout !== false);
                return (
                  <div key={section.id || sIdx} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                    {/* Section Header */}
                    <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-md bg-teal-600 text-white font-bold text-xs flex items-center justify-center shadow-xs">
                          {sIdx + 1}
                        </span>
                        <div>
                          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                            {section.sectionName}
                            {section.isCustom && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800">
                                Custom Section
                              </span>
                            )}
                          </h3>
                          <p className="text-[11px] text-slate-500">
                            Key: <code className="font-mono text-slate-600">{section.sectionCode}</code> • {activeFields.length} active fields
                          </p>
                        </div>
                      </div>

                      {/* Section Actions */}
                      <div className="flex items-center gap-1">
                        {section.isCustom && (
                          <button
                            onClick={async () => {
                              if (window.confirm(`Delete custom section "${section.sectionName}"? Any fields will be moved to default.`)) {
                                await api.deleteFormSection(selectedFormCode, section.id);
                                await fetchFormDetail(selectedFormCode);
                              }
                            }}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition"
                            title="Delete section"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Section Fields Grid */}
                    <div className="p-5">
                      {activeFields.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                          No active fields in this section. All fields may be hidden or moved.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {activeFields.map((fld, fIdx) => (
                            <div
                              key={fld.id || fld.fieldKey}
                              className={`p-4 rounded-xl border transition flex flex-col justify-between ${
                                fld.isPrimaryKey || fld.isLocked
                                  ? 'bg-amber-50/40 border-amber-300'
                                  : fld.isCustom
                                  ? 'bg-teal-50/30 border-teal-200 hover:border-teal-300'
                                  : 'bg-white border-slate-200 hover:border-slate-300'
                              } ${fld.columnWidth === 'full' ? 'md:col-span-2' : ''}`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-xs text-slate-900">{fld.fieldLabel}</span>
                                    {fld.isPrimaryKey ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded">
                                        <Lock className="w-2.5 h-2.5" /> Primary Key (Locked)
                                      </span>
                                    ) : fld.isLocked ? (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                                        <Lock className="w-2.5 h-2.5" /> System Field
                                      </span>
                                    ) : null}

                                    {fld.isRequired && !fld.isPrimaryKey && (
                                      <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.2 rounded">
                                        Required
                                      </span>
                                    )}
                                    {fld.isCustom && (
                                      <span className="text-[10px] font-bold text-teal-700 bg-teal-100 px-1.5 py-0.2 rounded">
                                        Custom
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-[11px] text-slate-500 flex items-center gap-2 flex-wrap">
                                    <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-slate-700">{fld.fieldKey}</code>
                                    <span>•</span>
                                    <span className="capitalize">{fld.fieldType.replace('_', ' ')}</span>
                                    <span>•</span>
                                    <span>Width: {fld.columnWidth || 'half'}</span>
                                  </div>

                                  {fld.helpText && (
                                    <p className="text-[11px] text-slate-400 italic">{fld.helpText}</p>
                                  )}
                                </div>

                                {/* Field Reorder & Actions */}
                                <div className="flex items-center gap-1">
                                  {/* Move Up */}
                                  <button
                                    onClick={() => handleMoveField(section, fIdx, 'up')}
                                    disabled={fIdx === 0}
                                    className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-25 rounded hover:bg-slate-100"
                                    title="Move field up"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  {/* Move Down */}
                                  <button
                                    onClick={() => handleMoveField(section, fIdx, 'down')}
                                    disabled={fIdx === activeFields.length - 1}
                                    className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-25 rounded hover:bg-slate-100"
                                    title="Move field down"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>

                                  {/* Edit Field */}
                                  <button
                                    onClick={() => {
                                      const copy = { ...fld };
                                      if (fld.options && fld.options.length > 0) {
                                        copy.optionsText = fld.options.map(o => o.label || o.value).join('\n');
                                      }
                                      setShowEditFieldModal(copy);
                                    }}
                                    className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
                                    title="Edit field settings"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>

                                  {/* Remove from Form Layout */}
                                  {!fld.isPrimaryKey && !fld.isLocked ? (
                                    <button
                                      onClick={() => handleRemoveFromLayout(fld.fieldKey, fld.fieldLabel)}
                                      className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition"
                                      title="Remove from visible form layout (preserves historical data)"
                                    >
                                      <EyeOff className="w-3.5 h-3.5" />
                                    </button>
                                  ) : (
                                    <span className="p-1.5 text-slate-300" title="Protected Primary Key cannot be removed">
                                      <Lock className="w-3.5 h-3.5" />
                                    </span>
                                  )}

                                  {/* Permanently Delete (Only for custom fields) */}
                                  {fld.isCustom && (
                                    <button
                                      onClick={() => handlePermanentDelete(fld.fieldKey, fld.fieldLabel)}
                                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                      title="Permanently delete custom field"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* ── Removed Fields / Available to Restore Tray ── */}
              {removedFields.length > 0 && (
                <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                      <EyeOff className="w-4 h-4 text-amber-700" />
                      <span>Hidden Fields Tray ({removedFields.length} removed from active form layout)</span>
                    </div>
                    <span className="text-[11px] text-amber-700">Historical database values remain safely preserved</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {removedFields.map(fld => (
                      <div key={fld.fieldKey} className="p-3 bg-white border border-amber-200 rounded-xl flex items-center justify-between shadow-xs">
                        <div>
                          <p className="font-bold text-xs text-slate-800">{fld.fieldLabel}</p>
                          <code className="text-[10px] text-slate-500 font-mono">{fld.fieldKey}</code>
                          <span className="block text-[10px] text-slate-400 capitalize">{fld.fieldType.replace('_', ' ')}</span>
                        </div>
                        <button
                          onClick={() => handleRestoreToLayout(fld.fieldKey, fld.fieldLabel)}
                          className="px-2.5 py-1 text-xs font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg shadow-xs flex items-center gap-1 transition"
                          title="Restore back into active form"
                        >
                          <Plus className="w-3 h-3" /> Restore to Form
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════ */}
      {/* MODAL: ADD NEW FIELD                                                   */}
      {/* ════════════════════════════════════════════════════════════════════════ */}
      {showAddFieldModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden animate-scale-up max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-teal-600" />
                Add New Field to {formDetail?.formName}
              </h3>
              <button onClick={() => setShowAddFieldModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddField} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Field Label *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Emergency Contact, Insurance ID, Doctor Notes"
                  value={fieldForm.fieldLabel}
                  onChange={(e) => {
                    const label = e.target.value;
                    const autoKey = 'cf_' + label.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 30);
                    setFieldForm({ ...fieldForm, fieldLabel: label, fieldKey: fieldForm.fieldKey ? fieldForm.fieldKey : autoKey });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Internal Key *</label>
                  <input
                    type="text"
                    required
                    placeholder="cf_field_key"
                    value={fieldForm.fieldKey}
                    onChange={(e) => setFieldForm({ ...fieldForm, fieldKey: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Field Type *</label>
                  <select
                    value={fieldForm.fieldType}
                    onChange={(e) => setFieldForm({ ...fieldForm, fieldType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    {FIELD_TYPES.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Assign to Section *</label>
                  <select
                    value={fieldForm.sectionId}
                    onChange={(e) => setFieldForm({ ...fieldForm, sectionId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    {formDetail?.sections?.map(s => (
                      <option key={s.id} value={s.id}>{s.sectionName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Column Width</label>
                  <select
                    value={fieldForm.columnWidth}
                    onChange={(e) => setFieldForm({ ...fieldForm, columnWidth: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="half">Half Width (2 Columns)</option>
                    <option value="full">Full Width (1 Column)</option>
                    <option value="third">One-Third Width (3 Columns)</option>
                  </select>
                </div>
              </div>

              {['single_select', 'multi_select', 'radio'].includes(fieldForm.fieldType) && (
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Dropdown Options (one per line) *</label>
                  <textarea
                    rows={3}
                    placeholder="Option 1&#10;Option 2&#10;Option 3"
                    value={fieldForm.optionsText}
                    onChange={(e) => setFieldForm({ ...fieldForm, optionsText: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Placeholder Text</label>
                  <input
                    type="text"
                    placeholder="e.g. Enter details..."
                    value={fieldForm.placeholder}
                    onChange={(e) => setFieldForm({ ...fieldForm, placeholder: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Default Value</label>
                  <input
                    type="text"
                    placeholder="Optional default"
                    value={fieldForm.defaultValue}
                    onChange={(e) => setFieldForm({ ...fieldForm, defaultValue: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">Help Text / Tooltip</label>
                <input
                  type="text"
                  placeholder="Informative guidance displayed below field"
                  value={fieldForm.helpText}
                  onChange={(e) => setFieldForm({ ...fieldForm, helpText: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              {/* Toggles */}
              <div className="flex items-center gap-4 pt-2 border-t border-slate-100 flex-wrap">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fieldForm.isRequired}
                    onChange={(e) => setFieldForm({ ...fieldForm, isRequired: e.target.checked })}
                    className="w-4 h-4 text-teal-600 rounded"
                  />
                  <span className="font-semibold text-slate-700">Mandatory / Required</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fieldForm.isReadOnly}
                    onChange={(e) => setFieldForm({ ...fieldForm, isReadOnly: e.target.checked })}
                    className="w-4 h-4 text-teal-600 rounded"
                  />
                  <span className="font-semibold text-slate-700">Read-Only</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fieldForm.isRestricted}
                    onChange={(e) => setFieldForm({ ...fieldForm, isRestricted: e.target.checked })}
                    className="w-4 h-4 text-teal-600 rounded"
                  />
                  <span className="font-semibold text-slate-700">Role Restricted (Confidential)</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddFieldModal(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 font-bold bg-teal-600 hover:bg-teal-700 text-white rounded-lg shadow"
                >
                  {actionLoading ? 'Saving…' : 'Add Field'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════ */}
      {/* MODAL: EDIT FIELD                                                      */}
      {/* ════════════════════════════════════════════════════════════════════════ */}
      {showEditFieldModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden animate-scale-up max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-teal-600" />
                Edit Field: {showEditFieldModal.fieldLabel}
              </h3>
              <button onClick={() => setShowEditFieldModal(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateField} className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Display Label *</label>
                <input
                  type="text"
                  required
                  value={showEditFieldModal.fieldLabel}
                  onChange={(e) => setShowEditFieldModal({ ...showEditFieldModal, fieldLabel: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Internal Key</label>
                  <input
                    type="text"
                    disabled
                    value={showEditFieldModal.fieldKey}
                    className="w-full px-3 py-2 border border-slate-200 bg-slate-100 rounded-lg font-mono text-slate-500 cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Field Type</label>
                  <select
                    disabled={showEditFieldModal.isPrimaryKey || showEditFieldModal.isLocked}
                    value={showEditFieldModal.fieldType}
                    onChange={(e) => setShowEditFieldModal({ ...showEditFieldModal, fieldType: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    {FIELD_TYPES.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Move to Section</label>
                  <select
                    value={showEditFieldModal.sectionId}
                    onChange={(e) => setShowEditFieldModal({ ...showEditFieldModal, sectionId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    {formDetail?.sections?.map(s => (
                      <option key={s.id} value={s.id}>{s.sectionName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Column Width</label>
                  <select
                    value={showEditFieldModal.columnWidth || 'half'}
                    onChange={(e) => setShowEditFieldModal({ ...showEditFieldModal, columnWidth: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="half">Half Width (2 Columns)</option>
                    <option value="full">Full Width (1 Column)</option>
                    <option value="third">One-Third Width (3 Columns)</option>
                  </select>
                </div>
              </div>

              {['single_select', 'multi_select', 'radio'].includes(showEditFieldModal.fieldType) && (
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Dropdown Options (one per line)</label>
                  <textarea
                    rows={3}
                    value={showEditFieldModal.optionsText || ''}
                    onChange={(e) => setShowEditFieldModal({ ...showEditFieldModal, optionsText: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Placeholder Text</label>
                  <input
                    type="text"
                    value={showEditFieldModal.placeholder || ''}
                    onChange={(e) => setShowEditFieldModal({ ...showEditFieldModal, placeholder: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Default Value</label>
                  <input
                    type="text"
                    value={showEditFieldModal.defaultValue || ''}
                    onChange={(e) => setShowEditFieldModal({ ...showEditFieldModal, defaultValue: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">Help Text / Tooltip</label>
                <input
                  type="text"
                  value={showEditFieldModal.helpText || ''}
                  onChange={(e) => setShowEditFieldModal({ ...showEditFieldModal, helpText: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              {/* Toggles */}
              <div className="flex items-center gap-4 pt-2 border-t border-slate-100 flex-wrap">
                {!showEditFieldModal.isPrimaryKey && (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showEditFieldModal.isRequired}
                      onChange={(e) => setShowEditFieldModal({ ...showEditFieldModal, isRequired: e.target.checked })}
                      className="w-4 h-4 text-teal-600 rounded"
                    />
                    <span className="font-semibold text-slate-700">Mandatory / Required</span>
                  </label>
                )}
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showEditFieldModal.isReadOnly}
                    onChange={(e) => setShowEditFieldModal({ ...showEditFieldModal, isReadOnly: e.target.checked })}
                    className="w-4 h-4 text-teal-600 rounded"
                  />
                  <span className="font-semibold text-slate-700">Read-Only</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showEditFieldModal.isRestricted}
                    onChange={(e) => setShowEditFieldModal({ ...showEditFieldModal, isRestricted: e.target.checked })}
                    className="w-4 h-4 text-teal-600 rounded"
                  />
                  <span className="font-semibold text-slate-700">Role Restricted</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditFieldModal(null)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 font-bold bg-teal-600 hover:bg-teal-700 text-white rounded-lg shadow"
                >
                  {actionLoading ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════ */}
      {/* MODAL: ADD SECTION                                                     */}
      {/* ════════════════════════════════════════════════════════════════════════ */}
      {showAddSectionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-scale-up">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600" />
                Add Custom Section
              </h3>
              <button onClick={() => setShowAddSectionModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddSection} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Section Display Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Additional Clinical Details, Insurance Info"
                  value={sectionForm.sectionName}
                  onChange={(e) => setSectionForm({ ...sectionForm, sectionName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Section Code (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. clinical_details (auto-generated if empty)"
                  value={sectionForm.sectionCode}
                  onChange={(e) => setSectionForm({ ...sectionForm, sectionCode: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddSectionModal(false)}
                  className="px-3.5 py-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-1.5 font-bold bg-teal-600 hover:bg-teal-700 text-white rounded-lg shadow"
                >
                  {actionLoading ? 'Creating…' : 'Create Section'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════ */}
      {/* MODAL: LIVE FORM PREVIEW                                               */}
      {/* ════════════════════════════════════════════════════════════════════════ */}
      {showPreviewModal && previewData && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden animate-scale-up max-h-[90vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-3">
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <Eye className="w-4 h-4 text-teal-600" />
                  Live Preview: {previewData.formName}
                </h3>
                <span className="text-xs text-slate-500 font-mono">v{formDetail?.version || 1}</span>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs font-semibold text-slate-600">Preview as Role:</label>
                <select
                  value={previewRole}
                  onChange={(e) => handleOpenPreview(e.target.value)}
                  className="text-xs font-bold border border-slate-300 rounded-lg px-2 py-1 bg-white"
                >
                  <option value="ADMIN">Admin (Full Access)</option>
                  <option value="PHARMACIST">Pharmacist</option>
                  <option value="CASHIER">Cashier (Masked Financials)</option>
                  <option value="RECEPTIONIST">Receptionist</option>
                  <option value="DOCTOR">Doctor</option>
                  <option value="NURSE">Nurse</option>
                </select>
                <button onClick={() => setShowPreviewModal(false)} className="p-1 text-slate-400 hover:text-slate-600">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6 overflow-y-auto flex-1 bg-slate-50/50">
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 flex items-center gap-2">
                <Info className="w-4 h-4 flex-shrink-0 text-blue-600" />
                <span>This is a simulated preview reflecting your active published layout. Submitting will not modify database records.</span>
              </div>

              {previewData.sections?.map((sec, sIdx) => {
                const activeFields = (sec.fields || []).filter(f => f.isInLayout !== false);
                if (activeFields.length === 0) return null;
                return (
                  <div key={sec.id || sIdx} className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                    <h4 className="font-bold text-xs text-slate-900 border-b border-slate-100 pb-2">
                      {sec.sectionName}
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {activeFields.map(fld => (
                        <div key={fld.fieldKey} className={`space-y-1 ${fld.columnWidth === 'full' ? 'md:col-span-2' : ''}`}>
                          <label className="block text-xs font-semibold text-slate-700">
                            {fld.fieldLabel} {fld.isRequired && <span className="text-red-500">*</span>}
                          </label>
                          <input
                            type={fld.fieldType === 'integer' || fld.fieldType === 'decimal' || fld.fieldType === 'currency' ? 'number' : fld.fieldType === 'date' ? 'date' : 'text'}
                            disabled
                            placeholder={fld.placeholder || fld.fieldLabel}
                            defaultValue={fld.defaultValue || ''}
                            className="w-full px-3 py-2 text-xs border border-slate-200 bg-slate-50 rounded-lg text-slate-600 cursor-not-allowed"
                          />
                          {fld.helpText && <p className="text-[10px] text-slate-400 italic">{fld.helpText}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-3 border-t border-slate-200 flex justify-end bg-slate-50">
              <button
                onClick={() => setShowPreviewModal(false)}
                className="px-4 py-1.5 text-xs font-bold bg-slate-800 hover:bg-slate-900 text-white rounded-lg"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════════ */}
      {/* MODAL: VERSION HISTORY & ROLLBACK                                      */}
      {/* ════════════════════════════════════════════════════════════════════════ */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden animate-scale-up max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-purple-600" />
                Version History: {formDetail?.formName}
              </h3>
              <button onClick={() => setShowHistoryModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 overflow-y-auto flex-1 text-xs">
              {versionHistory.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  No previous published snapshots found. Publishing changes creates version restore points automatically.
                </div>
              ) : (
                <div className="space-y-3">
                  {versionHistory.map((item, idx) => (
                    <div key={item.id || idx} className="p-4 border border-slate-200 rounded-xl bg-slate-50/50 flex items-center justify-between hover:border-slate-300 transition">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">Version v{item.version}</span>
                          {idx === 0 && (
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">
                              Current Published
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Published by: <strong>{item.publishedBy || 'System Administrator'}</strong> •{' '}
                          {item.publishedAt ? new Date(item.publishedAt).toLocaleString() : 'Recent'}
                        </p>
                      </div>

                      <button
                        onClick={() => handleRollbackVersion(item.id, item.version)}
                        className="px-3 py-1.5 text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-lg shadow-xs flex items-center gap-1.5 transition"
                        title="Rollback form layout to this snapshot"
                      >
                        <Undo2 className="w-3.5 h-3.5" /> Rollback
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-200 flex justify-end bg-slate-50">
              <button
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
