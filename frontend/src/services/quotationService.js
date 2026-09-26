import { api } from './api';

export async function fetchQuotations(params = {}) {
  const response = await api.get('/quotations', { params });
  return response.data;
}

export async function fetchNextQuotationNumber(date) {
  const response = await api.get('/quotations/next-number', { params: { date } });
  return response.data;
}

export async function fetchQuotation(id) {
  const response = await api.get(`/quotations/${id}`);
  return response.data;
}

export async function createQuotation(data) {
  const response = await api.post('/quotations', data);
  return response.data;
}

export async function updateQuotation(id, data) {
  const response = await api.put(`/quotations/${id}`, data);
  return response.data;
}

export async function updateQuotationStatus(id, status) {
  const response = await api.put(`/quotations/${id}/status`, { status });
  return response.data;
}

export async function convertToSale(id, data = {}) {
  const response = await api.post(`/quotations/${id}/convert-to-sale`, data);
  return response.data;
}

export async function deleteQuotation(id) {
  const response = await api.delete(`/quotations/${id}`);
  return response.data;
}
