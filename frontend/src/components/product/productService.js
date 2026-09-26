import { api } from '../../services/api';

export async function fetchProducts(params = {}) {
  const response = await api.get('/products', { params });
  return response.data;
}

export async function fetchLatestProductOrder(id) {
  const response = await api.get(`/products/${id}/purchase-history`);
  return response.data;
}

export async function fetchProduct(id) {
  const response = await api.get(`/products/${id}`);
  return response.data;
}

export async function createProduct(data) {
  const response = await api.post('/products', data);
  return response.data;
}

export async function updateProduct(id, data) {
  const response = await api.put(`/products/${id}`, data);
  return response.data;
}

export async function deleteProduct(id) {
  const response = await api.delete(`/products/${id}`);
  return response.data;
}

export async function fetchProductSpecifications(productId) {
  const response = await api.get(`/products/${productId}/specifications`);
  return response.data;
}

export async function addProductSpecification(productId, data) {
  const response = await api.post(`/products/${productId}/specifications`, data);
  return response.data;
}

export async function updateProductSpecification(productId, specId, data) {
  const response = await api.put(`/products/${productId}/specifications/${specId}`, data);
  return response.data;
}

export async function deleteProductSpecification(productId, specId) {
  const response = await api.delete(`/products/${productId}/specifications/${specId}`);
  return response.data;
}

export async function fetchProductWarranty(productId) {
  const response = await api.get(`/products/${productId}/warranty`);
  return response.data;
}

export async function setProductWarranty(productId, data) {
  const response = await api.put(`/products/${productId}/warranty`, data);
  return response.data;
}

export async function deleteProductWarranty(productId) {
  const response = await api.delete(`/products/${productId}/warranty`);
  return response.data;
}