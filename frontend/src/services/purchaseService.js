import { api } from './api';

// Dashboard
export async function fetchPurchaseDashboard() {
  const response = await api.get('/purchase-dashboard');
  return response.data;
}

// Purchase Orders
export async function fetchPurchaseOrders(params = {}) {
  const response = await api.get('/purchase-orders', { params });
  return response.data;
}

export async function fetchLatestOrdersBySupplier(supplierId, limit = 5) {
  const response = await api.get(`/purchase-orders/supplier/${supplierId}/latest`, { params: { limit } });
  return response.data;
}

export async function fetchPurchaseOrder(id) {
  const response = await api.get(`/purchase-orders/${id}`);
  return response.data;
}

export async function createPurchaseOrder(data) {
  const response = await api.post('/purchase-orders', data);
  return response.data;
}

export async function updatePurchaseOrder(id, data) {
  const response = await api.put(`/purchase-orders/${id}`, data);
  return response.data;
}

export async function updatePOStatus(id, status) {
  const response = await api.put(`/purchase-orders/${id}/status`, { status });
  return response.data;
}

export async function deletePurchaseOrder(id) {
  const response = await api.delete(`/purchase-orders/${id}`);
  return response.data;
}

// Purchase Receives
export async function fetchReceivesByPO(poId) {
  const response = await api.get('/purchase-receives', { params: { poId } });
  return response.data;
}

export async function fetchReceive(id) {
  const response = await api.get(`/purchase-receives/${id}`);
  return response.data;
}

export async function createReceive(data) {
  const response = await api.post('/purchase-receives', data);
  return response.data;
}

// Purchase Invoices
export async function fetchInvoices(params = {}) {
  const response = await api.get('/purchase-invoices', { params });
  return response.data;
}

export async function fetchInvoice(id) {
  const response = await api.get(`/purchase-invoices/${id}`);
  return response.data;
}

export async function createInvoice(data) {
  const response = await api.post('/purchase-invoices', data);
  return response.data;
}

export async function updateInvoice(id, data) {
  const response = await api.put(`/purchase-invoices/${id}`, data);
  return response.data;
}

export async function updatePOInvoiceNumber(poId, supplierInvoiceNumber) {
  const response = await api.put(`/purchase-orders/${poId}/invoice-number`, { supplierInvoiceNumber });
  return response.data;
}

export async function fetchPOInvoiceFiles(poId) {
  const response = await api.get(`/purchase-orders/${poId}/invoice-files`);
  return response.data;
}

export async function uploadPOInvoiceFile(poId, file) {
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post(`/purchase-orders/${poId}/invoice-file`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export async function deletePOInvoiceFile(poId, filename) {
  const response = await api.delete(`/purchase-orders/${poId}/invoice-files/${filename}`);
  return response.data;
}

export async function fetchPOInvoiceFileBlob(poId, filename) {
  const response = await api.get(
    `/purchase-orders/${poId}/invoice-files/${encodeURIComponent(filename)}/content`,
    { responseType: 'blob' }
  );
  return response.data;
}

export function uploadFileUrl(url) {
  if (!url) return '';
  const base = String(api.defaults.baseURL || '/api').replace(/\/api\/?$/, '');
  return `${base}${url}`;
}

// Supplier Payments
export async function fetchPaymentsByInvoice(invoiceId) {
  const response = await api.get('/supplier-payments', { params: { invoiceId } });
  return response.data;
}

export async function fetchPaymentsBySupplier(supplierId) {
  const response = await api.get('/supplier-payments/supplier', { params: { supplierId } });
  return response.data;
}

export async function createPayment(data) {
  const response = await api.post('/supplier-payments', data);
  return response.data;
}

// Purchase Returns
export async function fetchReturns(params = {}) {
  const response = await api.get('/purchase-returns', { params });
  return response.data;
}

export async function fetchReturn(id) {
  const response = await api.get(`/purchase-returns/${id}`);
  return response.data;
}

export async function createReturn(data) {
  const response = await api.post('/purchase-returns', data);
  return response.data;
}

export async function confirmReturn(id) {
  const response = await api.put(`/purchase-returns/${id}/confirm`);
  return response.data;
}

export async function cancelReturn(id) {
  const response = await api.put(`/purchase-returns/${id}/cancel`);
  return response.data;
}
