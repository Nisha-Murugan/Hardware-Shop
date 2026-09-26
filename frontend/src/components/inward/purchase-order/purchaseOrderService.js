// ============================================================================
// Inward > Purchase Order module — API service
// ----------------------------------------------------------------------------
// Reuses the existing backend endpoints (backend/routes/purchaseOrders.js):
//   GET    /purchase-orders?status&supplierId&search&startDate&endDate
//   GET    /purchase-orders/supplier/:supplierId/latest?limit
//   GET    /purchase-orders/:id
//   POST   /purchase-orders
//   PUT    /purchase-orders/:id
//   PUT    /purchase-orders/:id/status
//   DELETE /purchase-orders/:id
// No backend change needed — this service is the module's own entry point so
// the old purchase service stays untouched.
// ============================================================================
import { api } from '../../../services/api';

export async function listPurchaseOrders(params = {}) {
  const { data } = await api.get('/purchase-orders', { params });
  return data;
}

export async function getPurchaseOrder(id) {
  const { data } = await api.get(`/purchase-orders/${id}`);
  return data;
}

export async function createPurchaseOrder(payload) {
  const { data } = await api.post('/purchase-orders', payload);
  return data;
}

export async function updatePurchaseOrder(id, payload) {
  const { data } = await api.put(`/purchase-orders/${id}`, payload);
  return data;
}

export async function changePurchaseOrderStatus(id, status) {
  const { data } = await api.put(`/purchase-orders/${id}/status`, { status });
  return data;
}

export async function removePurchaseOrder(id) {
  const { data } = await api.delete(`/purchase-orders/${id}`);
  return data;
}

export async function latestOrdersBySupplier(supplierId, limit = 5) {
  const { data } = await api.get(`/purchase-orders/supplier/${supplierId}/latest`, {
    params: { limit },
  });
  return data;
}
