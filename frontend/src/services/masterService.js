// ============================================================================
// Master data service — dynamic category / sub-category / brand / unit /
// supplier lookups for the Product module.
// All values come from the master APIs (never hardcoded in the UI).
// ============================================================================
import { api } from './api';

export async function fetchCustomers() {
  const response = await api.get('/customers');
  return response.data;
}

// The customers API returns the full list (no server-side search), so the
// typeahead filters locally by name / code / mobile / city / GST.
export async function searchCustomers(query) {
  const term = String(query || '').trim().toLowerCase();
  const customers = await fetchCustomers();
  if (!Array.isArray(customers)) return [];
  if (!term) return customers.slice(0, 20);
  return customers
    .filter((customer) =>
      [customer.customerName, customer.customerCode, customer.mobile, customer.phone,
        customer.city, customer.gstNumber]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    )
    .slice(0, 20);
}

export async function createCustomer(data) {
  const response = await api.post('/customers', data);
  return response.data;
}

export async function fetchSalesmen() {
  const response = await api.get('/users');
  return response.data.filter((user) => user.role === 'SALESMAN');
}

export async function fetchCategories() {
  const response = await api.get('/categories');
  return response.data;
}

export async function fetchSubCategories(categoryId) {
  const response = await api.get('/sub-categories', {
    params: categoryId ? { categoryId } : {}
  });
  return response.data;
}

export async function fetchBrands() {
  const response = await api.get('/brands');
  return response.data;
}

export async function fetchUnits() {
  const response = await api.get('/units');
  return response.data;
}

export async function fetchGstRates() {
  const response = await api.get('/gst');
  return response.data;
}

export async function fetchSuppliers() {
  const response = await api.get('/suppliers');
  return response.data;
}

export async function fetchSuggestedSpecs(categoryId) {
  const response = await api.get(`/categories/${categoryId}/suggested-specs`);
  return response.data;
}

export async function fetchBranches() {
  const response = await api.get('/branches');
  return response.data;
}

export async function fetchBusinessSettings() {
  const response = await api.get('/business-settings');
  return response.data;
}