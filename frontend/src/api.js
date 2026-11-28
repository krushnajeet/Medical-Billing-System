// Aarogyam Medical Billing API Client
const BASE_URL = '';

export function getToken() {
  return localStorage.getItem('aarogyam_token') || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('aarogyam_token', token);
  } else {
    localStorage.removeItem('aarogyam_token');
  }
}

export function getCurrentUserFromStorage() {
  try {
    const raw = localStorage.getItem('aarogyam_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCurrentUserInStorage(user) {
  if (user) {
    localStorage.setItem('aarogyam_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('aarogyam_user');
  }
}

async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const headers = {
    ...(options.headers || {})
  };

  // Only set application/json if body is not FormData
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers
  });

  const contentType = response.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  if (!response.ok) {
    const errMessage = (data && data.detail) || (data && data.error) || (data && data.message) || response.statusText;
    const error = new Error(errMessage);
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}

export const api = {
  // Auth
  login: (username, password) => request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password })
  }),
  getMe: () => request('/api/auth/me'),

  // Health
  checkHealth: () => request('/api/health'),

  // Medicines
  getMedicineMetrics: () => request('/api/medicines/metrics'),
  getMedicines: (search = '', category = '', extra = {}) => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (category && category !== 'All' && category !== 'ALL') params.append('category', category);
    if (extra.manufacturer && extra.manufacturer !== 'All') params.append('manufacturer', extra.manufacturer);
    if (extra.stockStatus && extra.stockStatus !== 'ALL') params.append('stockStatus', extra.stockStatus);
    if (extra.expiryStatus && extra.expiryStatus !== 'ALL') params.append('expiryStatus', extra.expiryStatus);
    if (extra.sortBy) params.append('sortBy', extra.sortBy);
    if (extra.sortOrder) params.append('sortOrder', extra.sortOrder);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return request(`/api/medicines${qs}`);
  },
  getMedicine: (id) => request(`/api/medicines/${id}`),
  getCategories: () => request('/api/medicines/categories'),
  addCategory: (data) => request('/api/medicines/categories', { method: 'POST', body: JSON.stringify(data) }),
  deleteCategory: (name) => request(`/api/medicines/categories/${encodeURIComponent(name)}`, { method: 'DELETE' }),
  createMedicine: (data) => request('/api/medicines', { method: 'POST', body: JSON.stringify(data) }),
  updateMedicine: (id, data) => request(`/api/medicines/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteMedicine: (id) => request(`/api/medicines/${id}`, { method: 'DELETE' }),
  addMedicineBatch: (medicineId, data) => request(`/api/medicines/${medicineId}/batches`, { method: 'POST', body: JSON.stringify(data) }),
  adjustMedicineStock: (data) => request('/api/medicines/stock/adjust', { method: 'POST', body: JSON.stringify(data) }),
  previewMedicineImport: (formData) => {
    return fetch('/api/medicines/import/preview', {
      method: 'POST',
      body: formData
    }).then((r) => r.json());
  },
  commitMedicineImport: (data) => request('/api/medicines/import/commit', { method: 'POST', body: JSON.stringify(data) }),
  medicineCsvTemplateUrl: '/api/medicines/import/template?format=csv',
  medicineXlsxTemplateUrl: '/api/medicines/import/template?format=xlsx',

  // Batches & FEFO
  getBatches: (medicineId = '') => request(`/api/batches${medicineId ? `?medicineId=${medicineId}` : ''}`),
  getFefoBatches: (medicineId) => request(`/api/batches/fefo/${medicineId}`),
  createBatch: (data) => request('/api/batches', { method: 'POST', body: JSON.stringify(data) }),
  updateBatch: (id, data) => request(`/api/batches/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteBatch: (id) => request(`/api/batches/${id}`, { method: 'DELETE' }),

  // POS Sales & Billing
  createSale: (saleData) => request('/api/sales', { method: 'POST', body: JSON.stringify(saleData) }),
  getSales: (search = '', limit = 50) => request(`/api/sales?search=${encodeURIComponent(search)}&limit=${limit}`),
  searchBills: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/sales${qs ? `?${qs}` : ''}`);
  },
  getSale: (id) => request(`/api/sales/${id}`),
  getBillingStats: () => request('/api/sales/stats'),
  addBillPayment: (id, data) => request(`/api/sales/${id}/payment`, { method: 'POST', body: JSON.stringify(data) }),
  linkBillToPatient: (id, customerId, notes = '') => request(`/api/sales/${id}/link-patient`, {
    method: 'POST',
    body: JSON.stringify({ customerId, notes })
  }),
  cancelBill: (id, reason) => request(`/api/sales/${id}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  }),
  revertSale: (id, reason) => request(`/api/sales/${id}/revert`, { method: 'POST', body: JSON.stringify({ reason }) }),
  getSalePdfUrl: (id, duplicate = false) => `/api/sales/${id}/pdf${duplicate ? '?duplicate=true' : ''}`,
  getSaleThermalPdfUrl: (id, duplicate = false) => `/api/sales/${id}/thermal-pdf${duplicate ? '?duplicate=true' : ''}`,
  getBillingReports: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/sales/reports/summary${qs ? `?${qs}` : ''}`);
  },
  getBillingCsvExportUrl: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return `/api/sales/export/csv${qs ? `?${qs}` : ''}`;
  },
  getBillingXlsxExportUrl: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return `/api/sales/export/xlsx${qs ? `?${qs}` : ''}`;
  },

  // Inventory
  getInventoryMetrics: () => request('/api/inventory/metrics'),
  getStock: () => request('/api/inventory/stock'),
  getLowStock: (threshold) => request(`/api/inventory/low-stock${threshold ? `?threshold=${threshold}` : ''}`),
  getExpiringStock: (days = 60) => request(`/api/inventory/expiring?days=${days}`),
  getInventoryLedger: (limit = 100) => request(`/api/inventory/ledger?limit=${limit}`),
  adjustStock: (data) => request('/api/inventory/adjust', { method: 'POST', body: JSON.stringify(data) }),

  // Inward Purchases
  getPurchases: (search = '', supplierId = 'ALL', status = 'ALL', paymentStatus = 'ALL', fromDate = '', toDate = '', limit = 100, offset = 0) => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (supplierId && supplierId !== 'ALL') params.append('supplier_id', supplierId);
    if (status && status !== 'ALL') params.append('status', status);
    if (paymentStatus && paymentStatus !== 'ALL') params.append('payment_status', paymentStatus);
    if (fromDate) params.append('from_date', fromDate);
    if (toDate) params.append('to_date', toDate);
    params.append('limit', limit);
    params.append('offset', offset);
    return request(`/api/purchases?${params.toString()}`);
  },
  getPurchaseStats: () => request('/api/purchases/stats'),
  getPurchase: (id) => request(`/api/purchases/${id}`),
  calculatePurchaseBill: (data) => request('/api/purchases/calculate', { method: 'POST', body: JSON.stringify(data) }),
  createPurchase: (data) => request('/api/purchases', { method: 'POST', body: JSON.stringify(data) }),
  updatePurchase: (id, data) => request(`/api/purchases/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  cancelPurchase: (id, reason = 'Cancelled by user') => request(`/api/purchases/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),
  recordPurchasePayment: (id, data) => request(`/api/purchases/${id}/payment`, { method: 'POST', body: JSON.stringify(data) }),
  createPurchaseReturn: (id, data) => request(`/api/purchases/${id}/return`, { method: 'POST', body: JSON.stringify(data) }),
  uploadPurchaseAttachment: async (id, file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`/api/purchases/${id}/attachments`, {
      method: 'POST',
      body: formData
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to upload attachment');
    }
    return res.json();
  },
  previewPurchaseImport: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/purchases/import/preview', {
      method: 'POST',
      body: formData
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to preview purchase import');
    }
    return res.json();
  },
  commitPurchaseImport: (data) => request('/api/purchases/import/commit', { method: 'POST', body: JSON.stringify(data) }),
  getPurchaseReturns: () => request('/api/purchases/returns/all'),

  // Customers
  getCustomers: (search = '', category = 'ALL', gender = 'ALL', status = 'ALL', hasDue = false) => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (category && category !== 'ALL') params.append('category', category);
    if (gender && gender !== 'ALL') params.append('gender', gender);
    if (status && status !== 'ALL') params.append('status', status);
    if (hasDue) params.append('hasDue', 'true');
    const q = params.toString() ? `?${params.toString()}` : '';
    return request(`/api/customers${q}`);
  },
  getCustomer: (id) => request(`/api/customers/${id}`),
  getCustomerStats: () => request('/api/customers/stats'),
  createCustomer: (data) => request('/api/customers', { method: 'POST', body: JSON.stringify(data) }),
  updateCustomer: (id, data) => request(`/api/customers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteCustomer: (id, force = false) => request(`/api/customers/${id}${force ? '?force=true' : ''}`, { method: 'DELETE' }),
  recordCustomerPayment: (id, data) => request(`/api/customers/${id}/payment`, { method: 'POST', body: JSON.stringify(data) }),
  previewCustomerImport: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/customers/import/preview', {
      method: 'POST',
      body: formData
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to preview customer import file');
    }
    return res.json();
  },
  commitCustomerImport: (data) => request('/api/customers/import/commit', { method: 'POST', body: JSON.stringify(data) }),
  getCustomerCategories: () => request('/api/customers/categories'),
  createCustomerCategory: (data) => request('/api/customers/categories', { method: 'POST', body: JSON.stringify(data) }),

  // Suppliers
  getSuppliers: (search = '', supplierType = 'ALL', city = 'ALL', status = 'ALL', hasDue = false) => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (supplierType && supplierType !== 'ALL') params.append('supplier_type', supplierType);
    if (city && city !== 'ALL') params.append('city', city);
    if (status && status !== 'ALL') params.append('status', status);
    if (hasDue) params.append('has_due', 'true');
    const q = params.toString() ? `?${params.toString()}` : '';
    return request(`/api/suppliers${q}`);
  },
  getSupplierStats: () => request('/api/suppliers/stats'),
  getSupplier: (id) => request(`/api/suppliers/${id}`),
  getSupplierLedger: (id, fromDate = '', toDate = '') => {
    const params = new URLSearchParams();
    if (fromDate) params.append('from_date', fromDate);
    if (toDate) params.append('to_date', toDate);
    const q = params.toString() ? `?${params.toString()}` : '';
    return request(`/api/suppliers/${id}/ledger${q}`);
  },
  createSupplier: (data) => request('/api/suppliers', { method: 'POST', body: JSON.stringify(data) }),
  updateSupplier: (id, data) => request(`/api/suppliers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteSupplier: (id, force = false) => request(`/api/suppliers/${id}${force ? '?force=true' : ''}`, { method: 'DELETE' }),
  recordSupplierPayment: (id, data) => request(`/api/suppliers/${id}/payment`, { method: 'POST', body: JSON.stringify(data) }),
  previewSupplierImport: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch('/api/suppliers/import/preview', {
      method: 'POST',
      body: formData
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || err.message || 'Failed to preview supplier import file');
    }
    return res.json();
  },
  commitSupplierImport: (data) => request('/api/suppliers/import/commit', { method: 'POST', body: JSON.stringify(data) }),

  // Doctors
  getDoctors: (search = '', department = '', status = '') => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (department && department !== 'all') params.append('department', department);
    if (status && status !== 'all') params.append('status', status);
    const qs = params.toString();
    return request(`/api/doctors${qs ? `?${qs}` : ''}`);
  },
  getDoctor: (id) => request(`/api/doctors/${id}`),
  getNextDoctorId: () => request('/api/doctors/next-id'),
  validateDoctorRegNo: (registrationNumber, excludeId = '') =>
    request('/api/doctors/validate-registration', {
      method: 'POST',
      body: JSON.stringify({ registrationNumber, excludeId })
    }),
  getDoctorRevenueReport: () => request('/api/doctors/revenue-report'),
  createDoctor: (data) => request('/api/doctors', { method: 'POST', body: JSON.stringify(data) }),
  updateDoctor: (id, data) => request(`/api/doctors/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteDoctor: (id) => request(`/api/doctors/${id}`, { method: 'DELETE' }),
  importSampleDoctors: (file = null) => {
    if (file) {
      const formData = new FormData();
      formData.append('file', file);
      return request('/api/doctors/import-sample', {
        method: 'POST',
        body: formData
      });
    }
    return request('/api/doctors/import-sample', {
      method: 'POST'
    });
  },
  previewDoctorImport: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/api/doctors/import/preview', {
      method: 'POST',
      body: formData
    });
  },
  commitDoctorImport: (data) =>
    request('/api/doctors/import/commit', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  getDoctorHistory: () => request('/api/doctors/history'),
  exportDoctorsJsonUrl: '/api/doctors/export-json',
  csvTemplateUrl: '/api/doctors/templates/csv',
  jsonTemplateUrl: '/api/doctors/templates/json',
  getCsvExportUrl: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return `/api/doctors/export/csv${qs ? `?${qs}` : ''}`;
  },
  getJsonExportUrl: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return `/api/doctors/export-json${qs ? `?${qs}` : ''}`;
  },
  getPdfExportUrl: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return `/api/doctors/export/pdf${qs ? `?${qs}` : ''}`;
  },

  // Reports
  getDashboardSummary: () => request('/api/reports/dashboard'),
  getTaxReport: () => request('/api/reports/taxes'),
  getTopSelling: (limit = 10) => request(`/api/reports/top-selling?limit=${limit}`),

  // Settings & Theme
  getSettings: () => request('/api/settings'),
  updateSettings: (data) => request('/api/settings', { method: 'PUT', body: JSON.stringify(data) }),
  getThemeSettings: () => request('/api/settings/theme'),
  updateThemeSettings: (data) => request('/api/settings/theme', { method: 'PUT', body: JSON.stringify(data) }),
  resetThemeSettings: () => request('/api/settings/theme/reset', { method: 'POST' }),

  // Users
  getUsers: () => request('/api/users'),
  createUser: (data) => request('/api/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id, data) => request(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUser: (id) => request(`/api/users/${id}`, { method: 'DELETE' }),

  // Medical AI Copilot
  aiQuery: (query) => request('/api/ai/query', { method: 'POST', body: JSON.stringify({ query }) }),
  aiGenerateBill: (prompt) => request('/api/ai/generate-bill', { method: 'POST', body: JSON.stringify({ prompt }) }),

  // Backup & Restore
  exportDatabase: () => request('/api/backup/export'),
  createLocalBackup: () => request('/api/backup/create', { method: 'POST' }),
  importDatabase: (data) => request('/api/backup/import', { method: 'POST', body: JSON.stringify(data) }),

  // Sales Returns (Patient Medicine Returns)
  getSalesReturnStats: () => request('/api/sales-returns/stats'),
  searchOriginalSales: (query = '', limit = 30) =>
    request(`/api/sales-returns/search-original-bills?query=${encodeURIComponent(query)}&limit=${limit}`),
  getOriginalSale: (invoiceNo) =>
    request(`/api/sales-returns/original-bill/${encodeURIComponent(invoiceNo)}`),
  verifyPreviousSales: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/sales-returns/verify-previous-sales${qs ? `?${qs}` : ''}`);
  },
  getSalesReturns: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/sales-returns${qs ? `?${qs}` : ''}`);
  },
  getSalesReturn: (id) => request(`/api/sales-returns/${id}`),
  createSalesReturn: (data) =>
    request('/api/sales-returns', { method: 'POST', body: JSON.stringify(data) }),
  createFullBillReturn: (data) =>
    request('/api/sales-returns/full-bill', { method: 'POST', body: JSON.stringify(data) }),
  createPartialBillReturn: (data) =>
    request('/api/sales-returns/partial-bill', { method: 'POST', body: JSON.stringify(data) }),
  createSeparateMedicineReturn: (data) =>
    request('/api/sales-returns/separate-medicine', { method: 'POST', body: JSON.stringify(data) }),
  approveSalesReturn: (id, notes = '') =>
    request(`/api/sales-returns/${id}/approve`, { method: 'POST', body: JSON.stringify({ notes }) }),
  rejectSalesReturn: (id, reason = '') =>
    request(`/api/sales-returns/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }),
  cancelSalesReturn: (id, reason) =>
    request(`/api/sales-returns/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),
  updateSalesRefund: (id, data) =>
    request(`/api/sales-returns/${id}/refund`, { method: 'POST', body: JSON.stringify(data) }),
  getSalesReturnVoucherPdfUrl: (id) => `/api/sales-returns/${id}/voucher-pdf`,

  // Purchase Returns (Supplier Medicine Returns & Debit Notes)
  getPurchaseReturnStats: () => request('/api/purchase-returns/stats'),
  searchOriginalPurchases: (query = '', limit = 30) =>
    request(`/api/purchase-returns/search-original-purchases?query=${encodeURIComponent(query)}&limit=${limit}`),
  getOriginalPurchaseWithReturns: (id) =>
    request(`/api/purchase-returns/original-purchase/${encodeURIComponent(id)}`),
  verifyPreviousPurchases: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/purchase-returns/verify-previous-purchases${qs ? `?${qs}` : ''}`);
  },
  getPurchaseReturnsList: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/purchase-returns${qs ? `?${qs}` : ''}`);
  },
  getPurchaseReturnDetail: (id) => request(`/api/purchase-returns/${id}`),
  createPurchaseReturnV2: (data) =>
    request('/api/purchase-returns', { method: 'POST', body: JSON.stringify(data) }),
  createFullPurchaseBillReturn: (data) =>
    request('/api/purchase-returns/full-bill', { method: 'POST', body: JSON.stringify(data) }),
  createPartialPurchaseBillReturn: (data) =>
    request('/api/purchase-returns/partial-bill', { method: 'POST', body: JSON.stringify(data) }),
  createSeparateSupplierReturn: (data) =>
    request('/api/purchase-returns/separate-medicine', { method: 'POST', body: JSON.stringify(data) }),
  approvePurchaseReturn: (id, notes = '') =>
    request(`/api/purchase-returns/${id}/approve`, { method: 'POST', body: JSON.stringify({ notes }) }),
  rejectPurchaseReturn: (id, reason = '') =>
    request(`/api/purchase-returns/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }),
  cancelPurchaseReturnV2: (id, reason) =>
    request(`/api/purchase-returns/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),
  settlePurchaseReturn: (id, data) =>
    request(`/api/purchase-returns/${id}/settle`, { method: 'POST', body: JSON.stringify(data) }),
  getPurchaseReturnReports: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/purchase-returns/reports${qs ? `?${qs}` : ''}`);
  },
  getPurchaseReturnDebitNotePdfUrl: (id) => `/api/purchase-returns/${id}/debit-note-pdf`,

  // Module Management & Access Control
  getMyEffectivePermissions: () => request('/api/modules/effective-permissions'),
  getModules: () => request('/api/modules'),
  getModuleSummary: () => request('/api/modules/summary'),
  getModuleDetail: (id) => request(`/api/modules/${encodeURIComponent(id)}`),
  updateModuleStatus: (id, data) =>
    request(`/api/modules/${encodeURIComponent(id)}/status`, { method: 'PUT', body: JSON.stringify(data) }),
  getModuleDependents: (id) => request(`/api/modules/${encodeURIComponent(id)}/dependents`),
  getRolesList: () => request('/api/modules/roles/list'),
  createRole: (data) => request('/api/modules/roles', { method: 'POST', body: JSON.stringify(data) }),
  getRolePermissionMatrix: () => request('/api/modules/roles/matrix'),
  updateRoleModulePermissions: (roleId, moduleId, actions) =>
    request(`/api/modules/roles/${encodeURIComponent(roleId)}/permissions/${encodeURIComponent(moduleId)}`, {
      method: 'PUT',
      body: JSON.stringify({ actions })
    }),
  resetRolePermissions: (roleId) =>
    request(`/api/modules/roles/${encodeURIComponent(roleId)}/reset`, { method: 'POST' }),
  getUserPermissionsBreakdown: (userId) =>
    request(`/api/modules/users/${encodeURIComponent(userId)}/permissions`),
  setUserOverride: (userId, data) =>
    request(`/api/modules/users/${encodeURIComponent(userId)}/overrides`, { method: 'PUT', body: JSON.stringify(data) }),
  removeUserOverride: (userId, overrideId) =>
    request(`/api/modules/users/${encodeURIComponent(userId)}/overrides/${encodeURIComponent(overrideId)}`, {
      method: 'DELETE'
    }),
  getAuthorizationAuditLogs: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/api/modules/audit-logs/list${qs ? `?${qs}` : ''}`);
  }
};
