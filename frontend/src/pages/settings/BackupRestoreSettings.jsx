import React, { useState, useEffect, useRef } from 'react';
import {
  HardDrive, Download, Upload, RefreshCw, Shield, Trash2,
  CheckCircle2, XCircle, Clock, FolderOpen, Play, AlertTriangle,
  Server, FileText, Eye, Calendar, Zap, Archive, Terminal
} from 'lucide-react';
import { api } from '../../api';
import { useSettings } from '../../context/SettingsContext';
import { posSound } from '../../utils/sound';

// ── Helpers ─────────────────────────────────────────────────────────────────

function Badge({ status }) {
  const map = {
    completed: 'bg-emerald-100 text-emerald-700',
    automatic: 'bg-blue-100 text-blue-700',
    manual: 'bg-slate-100 text-slate-700',
    pre_restore: 'bg-amber-100 text-amber-700',
    uploaded: 'bg-purple-100 text-purple-700',
    manual_trigger: 'bg-indigo-100 text-indigo-700',
    failed: 'bg-red-100 text-red-700',
  };
  return (
    <span className={`text-xs font-bold px-2 py-0.5 rounded-full capitalize ${map[status] || 'bg-slate-100 text-slate-600'}`}>
      {status?.replace(/_/g, ' ')}
    </span>
  );
}

function ConfirmModal({ title, message, onConfirm, onCancel, danger = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl border border-slate-200">
        <div className={`flex items-center gap-2 mb-3 ${danger ? 'text-red-600' : 'text-amber-600'}`}>
          <AlertTriangle className="w-5 h-5" />
          <h3 className="font-black text-sm">{title}</h3>
        </div>
        <p className="text-xs text-slate-600 mb-5">{message}</p>
        <div className="flex gap-3 justify-end">
          <button onClick={onCancel}
            className="px-4 py-2 text-xs font-bold border border-slate-300 rounded-xl hover:bg-slate-50 transition">
            Cancel
          </button>
          <button onClick={onConfirm}
            className={`px-4 py-2 text-xs font-bold text-white rounded-xl transition ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-amber-500 hover:bg-amber-600'}`}>
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

function RestorePreviewModal({ preview, onClose, onRestore }) {
  const [mode, setMode] = useState('full');
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [restoring, setRestoring] = useState(false);

  const handleRestore = async () => {
    setRestoring(true);
    try {
      await onRestore(preview.backup_id, mode, mode === 'selective' ? selectedCategories : null);
    } finally {
      setRestoring(false);
    }
  };

  const toggleCategory = (cat) => {
    setSelectedCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
        <div className="sticky top-0 bg-white border-b border-slate-200 p-5 flex items-center justify-between">
          <div>
            <h3 className="font-black text-sm text-slate-900 flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-600" />
              Restore Preview
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{preview.filename}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl text-slate-500">✕</button>
        </div>

        <div className="p-5 space-y-4">
          {!preview.is_valid && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-bold">
              ⚠ Validation Error: {preview.validation_error}
            </div>
          )}

          <div className="bg-slate-50 rounded-xl p-4 text-xs space-y-2">
            <div className="flex justify-between"><span className="text-slate-500">Backup Created:</span>
              <span className="font-bold">{new Date(preview.metadata?.created_at).toLocaleString()}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Backup Type:</span>
              <Badge status={preview.metadata?.backup_type} /></div>
            <div className="flex justify-between"><span className="text-slate-500">Application:</span>
              <span className="font-bold">{preview.metadata?.application}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Format Version:</span>
              <span className="font-bold">v{preview.metadata?.format_version}</span></div>
          </div>

          <div>
            <div className="text-xs font-black text-slate-700 mb-2">Record Counts in Backup:</div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {Object.entries(preview.record_counts || {}).map(([k, v]) => (
                <div key={k} className="bg-slate-100 rounded-lg p-2">
                  <div className="font-bold text-slate-600 capitalize">{k.replace(/_/g, ' ')}</div>
                  <div className="text-slate-900 font-black">{v} records</div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-black text-slate-700 mb-2">Restore Mode:</div>
            <div className="flex gap-3">
              {['full', 'selective'].map(m => (
                <label key={m} className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" value={m} checked={mode === m} onChange={() => setMode(m)} />
                  <span className="text-xs font-bold capitalize text-slate-700">{m} Restore</span>
                </label>
              ))}
            </div>
            {mode === 'selective' && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {preview.available_categories?.map(cat => (
                  <label key={cat} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={selectedCategories.includes(cat)}
                      onChange={() => toggleCategory(cat)} />
                    <span className="text-xs text-slate-700 capitalize">{cat.replace(/_/g, ' ')}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
            <strong>⚠ Safety Note:</strong> A safety backup will be created automatically before restore.
            This action will replace {mode === 'full' ? 'ALL' : 'selected'} data. This cannot be undone without the safety backup.
          </div>

          <div className="flex gap-3 justify-end">
            <button onClick={onClose} className="px-4 py-2 text-xs font-bold border border-slate-300 rounded-xl hover:bg-slate-50">
              Cancel
            </button>
            <button onClick={handleRestore} disabled={restoring || !preview.is_valid || (mode === 'selective' && selectedCategories.length === 0)}
              className="flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl transition disabled:opacity-50">
              <Shield className="w-4 h-4" />
              {restoring ? 'Restoring…' : `Restore ${mode === 'full' ? 'All Data' : 'Selected'}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function BackupRestoreSettings() {
  const { settings, updateCategory } = useSettings();
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [schedulerStatus, setSchedulerStatus] = useState(null);
  const [schedulerLoading, setSchedulerLoading] = useState(false);
  const [backupFolder, setBackupFolder] = useState('');
  const [folderInput, setFolderInput] = useState('');
  const [folderLoading, setFolderLoading] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [logLines, setLogLines] = useState([]);
  const [showLog, setShowLog] = useState(false);
  const fileInputRef = useRef(null);

  const backupSettings = settings?.backup || {};

  const load = async () => {
    setLoading(true);
    try {
      const [listRes, folderRes, schRes] = await Promise.all([
        api.getBackupList().catch(() => ({ backups: [] })),
        api.getBackupFolder().catch(() => ({ folder: '' })),
        api.getSchedulerStatus().catch(() => ({ scheduler: {} })),
      ]);
      setBackups(listRes.backups || []);
      setBackupFolder(folderRes.folder || '');
      setFolderInput(folderRes.folder || '');
      setSchedulerStatus(schRes.scheduler || {});
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // ── Actions ────────────────────────────────────────────────────────────────

  const handleCreate = async () => {
    setCreating(true);
    posSound.playClick();
    try {
      const res = await api.createBackup('manual');
      posSound.playSuccess();
      alert(`✓ Backup created: ${res.backup?.filename || 'completed'}`);
      load();
    } catch (err) { alert('Backup failed: ' + err.message); }
    finally { setCreating(false); }
  };

  const handleDownload = (backup) => {
    posSound.playClick();
    const url = api.getBackupDownloadUrl(backup.id);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('Authorization', `Bearer ${localStorage.getItem('aarogyam_token') || ''}`);
    link.download = backup.filename;
    // Use fetch to get file with auth header
    fetch(url, { headers: { Authorization: `Bearer ${localStorage.getItem('aarogyam_token') || ''}` } })
      .then(r => r.blob())
      .then(blob => {
        const bUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = bUrl;
        a.download = backup.filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(bUrl);
      })
      .catch(err => alert('Download failed: ' + err.message));
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    posSound.playClick();
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.uploadBackupFile(formData);
      if (res.success) {
        posSound.playSuccess();
        alert(`✓ Backup uploaded and validated: ${res.info?.filename}`);
        load();
      } else {
        alert('Upload failed: ' + (res.detail || res.message));
      }
    } catch (err) { alert('Upload failed: ' + err.message); }
    finally { e.target.value = ''; }
  };

  const handlePreview = async (backup) => {
    posSound.playClick();
    try {
      const res = await api.getRestorePreview(backup.id);
      setPreviewData(res.preview);
    } catch (err) { alert('Preview failed: ' + err.message); }
  };

  const handleVerify = async (backup) => {
    posSound.playClick();
    try {
      const res = await api.verifyBackup(backup.id);
      const verified = res.result?.verified;
      if (verified) {
        posSound.playSuccess();
        alert('✓ Backup integrity verified — checksum matches');
      } else {
        alert('⚠ Verification FAILED — backup may be corrupted\n' + (res.result?.error || ''));
      }
      load();
    } catch (err) { alert('Verify failed: ' + err.message); }
  };

  const handleRestore = async (backupId, mode, categories) => {
    posSound.playClick();
    try {
      const res = await api.restoreBackup(backupId, mode, categories);
      posSound.playSuccess();
      alert(`✓ Restore completed!\nSafety backup: ${res.result?.safety_backup_file || 'created'}\n\nPlease restart the application for all changes to take effect.`);
      setPreviewData(null);
      load();
    } catch (err) {
      alert('❌ Restore failed: ' + err.message);
    }
  };

  const handleDelete = (backup) => {
    setConfirmDelete(backup);
  };

  const confirmDoDelete = async () => {
    if (!confirmDelete) return;
    posSound.playClick();
    try {
      await api.deleteBackup(confirmDelete.id);
      posSound.playSuccess();
      setConfirmDelete(null);
      load();
    } catch (err) { alert('Delete failed: ' + err.message); }
  };

  const handleSetFolder = async () => {
    setFolderLoading(true);
    try {
      const res = await api.setBackupFolder(folderInput);
      setBackupFolder(res.folder);
      posSound.playSuccess();
      alert('✓ Backup folder updated: ' + res.folder);
    } catch (err) { alert('Failed: ' + err.message); }
    finally { setFolderLoading(false); }
  };

  const handleRegisterScheduler = async () => {
    setSchedulerLoading(true);
    try {
      const time = backupSettings.autoBackupTime || '00:00';
      const res = await api.registerScheduler(time);

      if (res.success) {
        posSound.playSuccess();
        alert('✓ Windows Task Scheduler registered successfully for daily backup at ' + time + (res.result?.mode === 'elevated' ? ' (Elevated)' : '') + '!');
        await updateCategory('backup', { ...backupSettings, schedulerRegistered: true });
        load();
      } else if (res.elevation_required) {
        alert(
          'ℹ️ Administrator Rights Required for Windows Task Scheduler\n\n' +
          '• GOOD NEWS: In-App Automatic Backup is ALREADY ACTIVE and will automatically back up your data every day at ' + time + ' while the application is open.\n\n' +
          '• To enable Windows Task Scheduler (to run even when the application is completely closed):\n' +
          '  1. Open your application root folder.\n' +
          '  2. Right-click "register_auto_backup.bat" and choose "Run as administrator".\n' +
          '  3. Re-open this Settings page to confirm the Active status.'
        );
      } else {
        alert('Scheduler Notice: ' + (res.message || res.detail || 'Could not complete scheduler registration.'));
      }
    } catch (err) {
      const msg = err.message || '';
      if (msg.includes('Access is denied') || msg.includes('denied') || msg.includes('Administrator')) {
        alert(
          'ℹ️ Administrator Rights Required for Windows Task Scheduler\n\n' +
          '• GOOD NEWS: In-App Automatic Backup is ALREADY ACTIVE and will automatically back up your data every day while the application is open.\n\n' +
          '• To enable Windows Task Scheduler (to run when the application is closed):\n' +
          '  Right-click "register_auto_backup.bat" in the application folder and choose "Run as administrator".'
        );
      } else {
        alert('Scheduler registration note: ' + msg);
      }
    } finally {
      setSchedulerLoading(false);
    }
  };

  const handleUnregisterScheduler = async () => {
    setSchedulerLoading(true);
    try {
      await api.unregisterScheduler();
      posSound.playSuccess();
      alert('✓ Scheduler unregistered');
      await updateCategory('backup', { ...backupSettings, schedulerRegistered: false });
      load();
    } catch (err) { alert('Failed: ' + err.message); }
    finally { setSchedulerLoading(false); }
  };

  const handleTriggerNow = async () => {
    setCreating(true);
    try {
      const res = await api.triggerBackupNow();
      posSound.playSuccess();
      alert('✓ Backup triggered: ' + (res.backup?.filename || 'completed'));
      load();
    } catch (err) { alert('Failed: ' + err.message); }
    finally { setCreating(false); }
  };

  const handleShowLog = async () => {
    try {
      const res = await api.getSchedulerLog(100);
      setLogLines(res.lines || []);
      setShowLog(true);
    } catch (err) { alert('Could not load log: ' + err.message); }
  };

  // ── UI ─────────────────────────────────────────────────────────────────────

  const isSchedulerRegistered = schedulerStatus?.registered;

  return (
    <div className="space-y-6">
      {/* Quick Actions */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-2 mb-4 flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-500" />
          Quick Backup Actions
        </h3>
        <div className="flex flex-wrap gap-3">
          <button onClick={handleCreate} disabled={creating}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition disabled:opacity-60">
            <HardDrive className="w-4 h-4" />
            {creating ? 'Creating…' : 'Create Backup Now'}
          </button>
          <button onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm transition">
            <Upload className="w-4 h-4" />
            Upload JSON Backup
          </button>
          <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleUpload} />
          <button onClick={load} className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition">
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Backup Folder */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-3">
        <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
          <FolderOpen className="w-4 h-4 text-amber-500" />
          Backup Storage Location
        </h3>
        <p className="text-xs text-slate-500">All backup files are stored locally on this PC. Never uploaded remotely.</p>
        <div className="flex gap-2">
          <input type="text" value={folderInput} onChange={(e) => setFolderInput(e.target.value)}
            placeholder="Leave blank for default (Documents\MedicalBillingSystem\Backups)"
            className="flex-1 px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono" />
          <button onClick={handleSetFolder} disabled={folderLoading}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl transition">
            {folderLoading ? 'Saving…' : 'Set Folder'}
          </button>
        </div>
        {backupFolder && <p className="text-xs text-emerald-600 font-bold">📁 Current: {backupFolder}</p>}
      </div>

      {/* Auto-Backup Scheduler */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2">
          <Calendar className="w-4 h-4 text-blue-500" />
          Automatic Daily Backup (Midnight / 12:00 AM)
        </h3>

        {/* Dual Mode Status Badges */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
            <div className="flex items-center gap-2 font-bold text-emerald-800 mb-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>In-App Daily Auto-Backup: Active</span>
            </div>
            <p className="text-slate-600 text-[11px]">
              Automatically creates a local backup every day at {backupSettings.autoBackupTime || '00:00'} whenever the app is open.
            </p>
          </div>

          <div className={`p-3 border rounded-xl ${isSchedulerRegistered ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
            <div className="flex items-center gap-2 font-bold mb-1">
              {isSchedulerRegistered ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Clock className="w-4 h-4 text-slate-500" />}
              <span>Windows Task Scheduler: {isSchedulerRegistered ? 'Active (OS-Level)' : 'Optional (When App Closed)'}</span>
            </div>
            <p className="text-slate-500 text-[11px]">
              {isSchedulerRegistered
                ? `Runs backup at ${backupSettings.autoBackupTime || '00:00'} even when app is closed.`
                : 'Runs backup even when app is closed. Requires Administrator rights or running register_auto_backup.bat.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Auto-Backup Time (24h format)</label>
            <input type="time" value={backupSettings.autoBackupTime || '00:00'}
              onChange={(e) => updateCategory('backup', { ...backupSettings, autoBackupTime: e.target.value })}
              className="px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono w-full" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Backup Retention Count (max backups kept)</label>
            <input type="number" min={1} max={365} value={backupSettings.backupRetentionCount || 30}
              onChange={(e) => updateCategory('backup', { ...backupSettings, backupRetentionCount: parseInt(e.target.value) || 30 })}
              className="px-3 py-2 border border-slate-300 rounded-xl text-xs w-full" />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          {!isSchedulerRegistered ? (
            <>
              <button onClick={handleRegisterScheduler} disabled={schedulerLoading}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition shadow-sm">
                <Play className="w-4 h-4" />
                {schedulerLoading ? 'Registering…' : 'Register Windows Scheduler (Closed App)'}
              </button>
              <button onClick={async () => {
                try {
                  const time = backupSettings.autoBackupTime || '00:00';
                  await api.launchSchedulerInstaller(time);
                  alert('Triggered Windows Task Scheduler installer. Please click "Yes" on the Windows elevation prompt to finish setup, then refresh.');
                } catch (e) {
                  alert('Notice: Please right-click "register_auto_backup.bat" in the application root folder and choose "Run as administrator".');
                }
              }}
                className="flex items-center gap-2 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition">
                <Terminal className="w-4 h-4 text-slate-500" />
                Run Setup Script (Admin)
              </button>
            </>
          ) : (
            <button onClick={handleUnregisterScheduler} disabled={schedulerLoading}
              className="flex items-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition shadow-sm">
              <XCircle className="w-4 h-4" />
              {schedulerLoading ? 'Removing…' : 'Remove Windows Scheduler'}
            </button>
          )}
          <button onClick={handleTriggerNow} disabled={creating}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition">
            <Zap className="w-4 h-4 text-amber-500" />
            Trigger Test Backup Now
          </button>
          <button onClick={handleShowLog}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition">
            <FileText className="w-4 h-4" />
            View Scheduler Log
          </button>
        </div>
      </div>

      {/* Backup History Table */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm">
        <h3 className="font-extrabold text-sm text-slate-900 border-b border-slate-100 pb-2 mb-4 flex items-center gap-2">
          <Archive className="w-4 h-4 text-slate-500" />
          Backup History
          <span className="ml-auto text-xs font-bold text-slate-500">{backups.length} backups</span>
        </h3>

        {loading ? (
          <div className="text-center py-8 text-xs text-slate-400">Loading backup history…</div>
        ) : backups.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            <HardDrive className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            No backups yet. Create your first backup above.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500 font-bold">
                  <th className="text-left pb-2 pr-4">Backup Name</th>
                  <th className="text-left pb-2 pr-4">Date & Time</th>
                  <th className="text-left pb-2 pr-4">Type</th>
                  <th className="text-right pb-2 pr-4">Size</th>
                  <th className="text-left pb-2 pr-4">Records</th>
                  <th className="text-center pb-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {backups.map((b) => {
                  const totalRecords = Object.values(b.total_records || {}).reduce((s, v) => s + v, 0);
                  return (
                    <tr key={b.id} className="hover:bg-slate-50 transition group">
                      <td className="py-2.5 pr-4">
                        <div className="font-bold text-slate-800 max-w-xs truncate" title={b.filename}>
                          {b.filename}
                        </div>
                        {b.note && <div className="text-slate-400 italic truncate max-w-xs">{b.note}</div>}
                      </td>
                      <td className="py-2.5 pr-4 whitespace-nowrap text-slate-600">
                        {new Date(b.created_at).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4"><Badge status={b.backup_type} /></td>
                      <td className="py-2.5 pr-4 text-right font-mono text-slate-700">{b.file_size_human}</td>
                      <td className="py-2.5 pr-4 text-slate-600">{totalRecords.toLocaleString()}</td>
                      <td className="py-2.5">
                        <div className="flex items-center justify-center gap-1">
                          <button onClick={() => handleDownload(b)} title="Download"
                            className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-600 transition">
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handlePreview(b)} title="Preview & Restore"
                            className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600 transition">
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleVerify(b)} title="Verify Integrity"
                            className="p-1.5 rounded-lg hover:bg-amber-50 text-amber-600 transition">
                            <Shield className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => handleDelete(b)} title="Delete"
                            className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 transition">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      {confirmDelete && (
        <ConfirmModal
          title="Delete Backup?"
          message={`Are you sure you want to permanently delete "${confirmDelete.filename}"? This cannot be undone.`}
          danger
          onConfirm={confirmDoDelete}
          onCancel={() => setConfirmDelete(null)}
        />
      )}

      {previewData && (
        <RestorePreviewModal
          preview={previewData}
          onClose={() => setPreviewData(null)}
          onRestore={handleRestore}
        />
      )}

      {showLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-slate-900 rounded-2xl max-w-3xl w-full max-h-[80vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between p-4 border-b border-slate-700">
              <span className="text-sm font-black text-slate-100 flex items-center gap-2">
                <Server className="w-4 h-4 text-emerald-400" />
                Scheduler Log
              </span>
              <button onClick={() => setShowLog(false)} className="text-slate-400 hover:text-white p-1">✕</button>
            </div>
            <div className="overflow-y-auto p-4 flex-1 font-mono text-xs text-slate-300 space-y-0.5">
              {logLines.length === 0 ? (
                <div className="text-slate-500">No log entries yet. Backup has not run from scheduler.</div>
              ) : logLines.map((line, i) => (
                <div key={i} className={
                  line.includes('FAIL') || line.includes('ERROR') ? 'text-red-400' :
                  line.includes('===') ? 'text-emerald-400 font-bold' : ''
                }>{line}</div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
