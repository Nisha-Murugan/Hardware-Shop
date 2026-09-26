import { api } from './api';

export async function fetchSalesOrders(params = {}) {
  const response = await api.get('/sales-orders', { params });
  return response.data;
}

export async function fetchNextSalesOrderNumber() {
  const response = await api.get('/sales-orders/next-number');
  return response.data;
}

export async function fetchSalesOrder(id) {
  const response = await api.get(`/sales-orders/${id}`);
  return response.data;
}

export async function createSalesOrder(data) {
  const response = await api.post('/sales-orders', data);
  return response.data;
}

export async function updateSalesOrder(id, data) {
  const response = await api.put(`/sales-orders/${id}`, data);
  return response.data;
}

export async function updateSalesOrderStatus(id, status) {
  const response = await api.put(`/sales-orders/${id}/status`, { status });
  return response.data;
}

export async function deleteSalesOrder(id) {
  const response = await api.delete(`/sales-orders/${id}`);
  return response.data;
}

export const SALES_ORDER_STATUSES = ['Draft', 'Confirmed', 'Processing', 'Partially Delivered', 'Delivered', 'Cancelled'];
