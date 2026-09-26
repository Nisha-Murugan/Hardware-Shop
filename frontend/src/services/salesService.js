import { api } from './api';

export async function fetchSales(params = {}) {
  const response = await api.get('/sales', { params });
  return response.data;
}

export async function fetchNextInvoiceNumber(date, method = 'Cash') {
  const response = await api.get('/sales/next-number', { params: { date, method } });
  return response.data;
}

export async function fetchSale(id) {
  const response = await api.get(`/sales/${id}`);
  return response.data;
}

export async function createSale(data) {
  const response = await api.post('/sales', data);
  return response.data;
}

export async function recordSalePayment(id, data) {
  const response = await api.post(`/sales/${id}/payments`, data);
  return response.data;
}

export async function deleteSale(id) {
  const response = await api.delete(`/sales/${id}`);
  return response.data;
}

export const SALE_PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer'];

export const SALE_PAYMENT_STATUSES = ['Paid', 'Partial', 'Credit', 'Unpaid'];
