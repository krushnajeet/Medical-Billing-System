import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, Shield, CheckCircle2, XCircle, Lock, Unlock, Eye, Edit3,
  Sliders, Search, Filter, Save, RotateCcw, AlertTriangle, Layers, User,
  Users, Check, X, ChevronRight, HelpCircle
} from 'lucide-react';
import { api } from '../../api';
import { WINDOW_IDS, getWindowTitle } from '../../config/mmenu';
import { posSound } from '../../utils/sound';

export default function ModuleFieldAccessSettings() {
  const [activeSubTab, setActiveSubTab] = useState('submodules'); // 'modules' | 'submodules' | 'fields'
  const [loading, setLoading] = useState(true);
  const [saveLoading, setSaveLoading] = useState(false);
  const [notification, setNotification] = useState(null);

  // Data states
  const [modules, setModules] = useState([]);
  const [submodules, setSubmodules] = useState([]);
  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState('CASHIER');
  const [forms, setForms] = useState([]);
  const [selectedFormCode, setSelectedFormCode] = useState('medicine_form');
  const [formDetail, setFormDetail] = useState(null);

  // Access matrices
  const [roleSubmoduleAccess, setRoleSubmoduleAccess] = useState({});
  const [fieldPermissions, setFieldPermissions] = useState({});

  const notify = (msg, type = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4000);
  };

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (selectedRole) {
      fetchRoleSubmoduleAccess(selectedRole);
      if (selectedFormCode) {
        fetchFieldPermissions(selectedFormCode, selectedRole);
      }
    }
  }, [selectedRole, selectedFormCode]);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const [modsRes, subsRes, rolesRes, formsRes] = await Promise.all([
        api.getModules(),
        api.getSubmodules(),
        api.getRolesList(),
        api.getForms()
      ]);

      if (modsRes && modsRes.modules) setModules(modsRes.modules);
      if (subsRes && subsRes.submodules) setSubmodules(subsRes.submodules);
      if (rolesRes && rolesRes.roles) {
        setRoles(rolesRes.roles);
        if (rolesRes.roles.length > 0 && !selectedRole) {
          setSelectedRole(rolesRes.roles[0].code || rolesRes.roles[0].id);
        }
      }
      if (formsRes && formsRes.forms) {
        setForms(formsRes.forms);
      }
    } catch (err) {
      notify(err.message || 'Failed to load access control data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const fetchRoleSubmoduleAccess = async (roleId) => {
    try {
      const res = await api.getRoleSubmoduleAccess(roleId);
      if (res && res.submoduleAccess) {
        setRoleSubmoduleAccess(res.submoduleAccess);
      } else {
        setRoleSubmoduleAccess({});
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchFieldPermissions = async (formCode, roleId) => {
    try {
      const [detailRes, permsRes] = await Promise.all([
        api.getFormDetail(formCode),
        api.getFieldPermissions(formCode, roleId)
      ]);

      if (detailRes && detailRes.form) {
        setFormDetail(detailRes.form);
      }

      const map = {};
      if (permsRes && permsRes.permissions) {
        permsRes.permissions.forEach(p => {
          map[p.fieldKey] = p;
        });
      }
      setFieldPermissions(map);
    } catch (err) {
      console.error(err);
    }
  };

  // Toggle Submodule for Role
  const handleToggleSubmodule = (subCode) => {
    posSound.playClick();
    setRoleSubmoduleAccess(prev => ({
      ...prev,
      [subCode]: prev[subCode] !== undefined ? !prev[subCode] : false
    }));
  };

  const handleSaveSubmodules = async () => {
    try {
      setSaveLoading(true);
      posSound.playClick();
      await api.updateRoleSubmoduleAccess(selectedRole, 'ALL', roleSubmoduleAccess);
      notify(`Submodule permissions saved for role: ${selectedRole}`);
    } catch (err) {
      notify(err.message || 'Failed to save submodule permissions', 'error');
    } finally {
      setSaveLoading(false);
    }
  };

  // Update Field Permission Property
  const handleFieldPermChange = (fieldKey, prop, val) => {
    posSound.playClick();
    setFieldPermissions(prev => {
      const existing = prev[fieldKey] || {
        fieldKey,
        canView: true,
        canAdd: true,
        canEdit: true,
        canExport: true,
        isRestricted: false,
        isRequired: false
      };
      return {
        ...prev,
        [fieldKey]: {
          ...existing,
          [prop]: val
        }
      };
    });
  };

  const handleSaveFieldPermissions = async () => {
    try {
      setSaveLoading(true);
      posSound.playClick();
      const payload = {
        roleId: selectedRole,
        permissions: Object.values(fieldPermissions)
      };
      await api.saveFieldPermissions(selectedFormCode, payload);
      notify(`Field permissions saved for form ${selectedFormCode} and role ${selectedRole}`);
    } catch (err) {
      notify(err.message || 'Failed to save field permissions', 'error');
    } finally {
      setSaveLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in text-slate-800">
      {/* ── Top Notification ── */}
      {notification && (
        <div className={`p-3 rounded-xl flex items-center justify-between text-xs font-semibold shadow-sm ${
          notification.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
        }`}>
          <div className="flex items-center gap-2">
            {notification.type === 'error' ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>{notification.msg}</span>
          </div>
          <button onClick={() => setNotification(null)} className="opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-teal-600" />
            {getWindowTitle(WINDOW_IDS.FIELD_ACCESS)}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage application-wide module status, submodule navigation boundaries, and granular field permissions per role.
          </p>
        </div>

        {/* ── Role Selector ── */}
        <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 px-3.5 py-2 rounded-xl">
          <Users className="w-4 h-4 text-slate-500" />
          <span className="text-xs font-bold text-slate-700">Target Role:</span>
          <select
            value={selectedRole}
            onChange={(e) => {
              posSound.playClick();
              setSelectedRole(e.target.value);
            }}
            className="bg-white border border-slate-300 text-xs font-bold text-slate-900 rounded-lg px-2.5 py-1 focus:ring-2 focus:ring-teal-500"
          >
            {roles.map(r => (
              <option key={r.id || r.code} value={r.code || r.id}>
                {r.name} ({r.code || r.id})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Tabs Navigation ── */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => { posSound.playClick(); setActiveSubTab('submodules'); }}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
            activeSubTab === 'submodules'
              ? 'border-teal-600 text-teal-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layers className="w-4 h-4" />
          Submodule Boundaries
        </button>
        <button
          onClick={() => { posSound.playClick(); setActiveSubTab('fields'); }}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition flex items-center gap-2 ${
            activeSubTab === 'fields'
              ? 'border-teal-600 text-teal-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Sliders className="w-4 h-4" />
          Field-Level Permissions Matrix
        </button>
      </div>

      {/* ── 1. Submodules Tab ── */}
      {activeSubTab === 'submodules' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-600">
              Configure which sections within each module are accessible to <strong className="text-teal-700">{selectedRole}</strong>.
            </p>
            <button
              onClick={handleSaveSubmodules}
              disabled={saveLoading}
              className="px-4 py-2 text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white rounded-lg shadow flex items-center gap-1.5 transition"
            >
              <Save className="w-4 h-4" />
              {saveLoading ? 'Saving…' : 'Save Submodule Access'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {modules.map(mod => {
              const modSubs = submodules.filter(s => s.moduleId === mod.id);
              if (modSubs.length === 0) return null;

              return (
                <div key={mod.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
                    <span className="font-bold text-xs text-slate-900">{mod.name}</span>
                    <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-mono">
                      {modSubs.length} sections
                    </span>
                  </div>

                  <div className="p-3 space-y-2">
                    {modSubs.map(sub => {
                      const isAllowed = roleSubmoduleAccess[sub.code] !== false;
                      return (
                        <label
                          key={sub.code}
                          className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition border border-transparent hover:border-slate-100"
                        >
                          <input
                            type="checkbox"
                            checked={isAllowed}
                            onChange={() => handleToggleSubmodule(sub.code)}
                            className="mt-0.5 rounded text-teal-600 focus:ring-teal-500"
                          />
                          <div>
                            <div className="text-xs font-bold text-slate-800">{sub.name}</div>
                            <div className="text-[10px] text-slate-500">{sub.description}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── 2. Field Permissions Matrix Tab ── */}
      {activeSubTab === 'fields' && (
        <div className="space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-slate-700">Select Form:</label>
              <select
                value={selectedFormCode}
                onChange={(e) => {
                  posSound.playClick();
                  setSelectedFormCode(e.target.value);
                }}
                className="bg-white border border-slate-300 text-xs font-semibold rounded-lg px-3 py-1.5 shadow-sm text-slate-800"
              >
                {forms.map(f => (
                  <option key={f.formCode} value={f.formCode}>
                    {f.formName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleSaveFieldPermissions}
                disabled={saveLoading}
                className="px-4 py-2 text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white rounded-lg shadow flex items-center gap-1.5 transition"
              >
                <Save className="w-4 h-4" />
                {saveLoading ? 'Saving…' : 'Save Field Permissions'}
              </button>
            </div>
          </div>

          {/* Matrix Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Field Label & Key</th>
                    <th className="px-3 py-3">Type</th>
                    <th className="px-3 py-3 text-center">Visible</th>
                    <th className="px-3 py-3 text-center">Add (Create)</th>
                    <th className="px-3 py-3 text-center">Edit (Update)</th>
                    <th className="px-3 py-3 text-center">Export</th>
                    <th className="px-3 py-3 text-center">Restricted</th>
                    <th className="px-3 py-3 text-center">Required</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {formDetail?.allFields?.map(fld => {
                    const p = fieldPermissions[fld.fieldKey] || {
                      canView: fld.isVisible !== false,
                      canAdd: true,
                      canEdit: !fld.isReadOnly,
                      canExport: fld.isExportable !== false,
                      isRestricted: !!fld.isRestricted,
                      isRequired: !!fld.isRequired
                    };

                    return (
                      <tr key={fld.id} className="hover:bg-slate-50/70 transition">
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          <div>{fld.fieldLabel}</div>
                          <code className="text-[10px] text-slate-400 font-mono">{fld.fieldKey}</code>
                        </td>
                        <td className="px-3 py-2.5 text-slate-500 capitalize">
                          {fld.fieldType.replace('_', ' ')}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={p.canView !== false}
                            onChange={(e) => handleFieldPermChange(fld.fieldKey, 'canView', e.target.checked)}
                            className="rounded text-teal-600"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={p.canAdd !== false}
                            onChange={(e) => handleFieldPermChange(fld.fieldKey, 'canAdd', e.target.checked)}
                            className="rounded text-teal-600"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={p.canEdit !== false}
                            onChange={(e) => handleFieldPermChange(fld.fieldKey, 'canEdit', e.target.checked)}
                            className="rounded text-teal-600"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={p.canExport !== false}
                            onChange={(e) => handleFieldPermChange(fld.fieldKey, 'canExport', e.target.checked)}
                            className="rounded text-teal-600"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={!!p.isRestricted}
                            onChange={(e) => handleFieldPermChange(fld.fieldKey, 'isRestricted', e.target.checked)}
                            className="rounded text-amber-600"
                          />
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={!!p.isRequired}
                            onChange={(e) => handleFieldPermChange(fld.fieldKey, 'isRequired', e.target.checked)}
                            className="rounded text-red-600"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
