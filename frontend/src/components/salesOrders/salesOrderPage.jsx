import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  FiPlus, FiX, FiLoader, FiSearch, FiTrash2, FiSave, FiArrowLeft, FiEdit2,
  FiPackage, FiUser, FiFileText, FiCheck, FiEye, FiHash, FiCalendar,
  FiClock, FiPhone, FiMapPin, FiTag, FiPercent, FiShield, FiDollarSign,
} from 'react-icons/fi';
import { fetchProducts } from '../product/productService';
import { searchCustomers, createCustomer, fetchCustomers, fetchBusinessSettings, fetchGstRates, fetchCategories } from '../../services/masterService';
import { calculateGST, round2, GST_STATES, normalizeState, resolveSupplyState } from '../../utils/gstCalculator';
import {
  fetchSalesOrders,
  fetchNextSalesOrderNumber,
  fetchSalesOrder,
  createSalesOrder,
  updateSalesOrder,
  updateSalesOrderStatus,
  deleteSalesOrder,
} from '../../services/salesOrderService';

const fmt = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const dmy = (d) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return '—';
  return `${String(dt.getDate()).padStart(2, '0')}-${String(dt.getMonth() + 1).padStart(2, '0')}-${dt.getFullYear()}`;
};
const today = () => new Date().toISOString().split('T')[0];
// Amount in words for the bill summary (Indian numbering, e.g. "Rupees One Lakh ... Only")
const numberToWords = (num) => {
  const n = Number(num);
  if (!Number.isFinite(n)) return '';
  if (n === 0) return 'Rupees Zero Only';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (x) => (x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : ''));
  const three = (x) => (x < 100 ? two(x) : ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + two(x % 100) : ''));
  const convert = (x) => {
    if (x < 1000) return three(x);
    if (x < 100000) return two(Math.floor(x / 1000)) + ' Thousand' + (x % 1000 ? ' ' + three(x % 1000) : '');
    if (x < 10000000) return two(Math.floor(x / 100000)) + ' Lakh' + (x % 100000 ? ' ' + convert(x % 100000) : '');
    return two(Math.floor(x / 10000000)) + ' Crore' + (x % 10000000 ? ' ' + convert(x % 10000000) : '');
  };
  const whole = Math.floor(n);
  const paise = Math.round((n - whole) * 100);
  let out = 'Rupees ' + convert(whole);
  if (paise > 0) out += ' and ' + two(paise) + ' Paise';
  return out + ' Only';
};
// The products table has no primary key, so the API can return duplicate rows
// for the same id. Collapse to one row per id so the picker and the item list
// stay aligned with the "distinct product" rule.
const dedupeById = (list) => {
  const seen = new Set();
  return (list || []).filter((x) => {
    if (x == null) return false;
    const key = String(x.id);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const STATUSES = ['Draft', 'Confirmed', 'Processing', 'Partially Delivered', 'Delivered', 'Cancelled'];

const statusBadgeColor = (status) => {
  switch (status) {
    case 'Draft': return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'Confirmed': return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Processing': return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'Partially Delivered': return 'bg-amber-100 text-amber-800 border-amber-300';
    case 'Delivered': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Cancelled': return 'bg-red-50 text-red-600 border-red-200';
    default: return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};

function ProductSelectModal({ isOpen, onClose, onSelect, products, categories, selectedProductIds }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => {
    if (!isOpen) { setSearch(''); setCategory(''); }
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return products.filter((p) => {
      if (selectedProductIds.has(String(p.id))) return false;
      if (category && String(p.categoryId || p.category || '') !== String(category)) return false;
      if (!q) return true;
      return (
        p.productName?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.hsnNumber?.toLowerCase().includes(q)
      );
    });
  }, [products, search, category, selectedProductIds]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-amber-50 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-lg font-bold text-slate-800">Select Product to Add</h3>
          <button type="button" className="cursor-pointer text-slate-400 hover:text-slate-600" onClick={onClose}>
            <FiX className="text-xl" />
          </button>
        </div>

        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="relative">
            <FiSearch className="absolute left-3.5 top-3.5 text-slate-400" />
            <input
              type="text"
              className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-700 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              placeholder="Search by name, SKU, or HSN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 outline-none focus:border-amber-500"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>{cat.categoryName}</option>
            ))}
          </select>
        </div>

        <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">No matching products found.</p>
          ) : (
            filtered.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelect(p)}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-100 p-3.5 text-left transition hover:border-amber-400 hover:bg-amber-50/50"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-800">{p.productName}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    SKU: <span className="font-mono">{p.sku || '—'}</span>
                    {p.hsnNumber ? ` · HSN: ${p.hsnNumber}` : ''}
                    {p.unitName ? ` · Unit: ${p.unitName}` : ''}
                    {p.gstPercent ? ` · GST: ${p.gstPercent}%` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900">{fmt(p.sellingPrice)}</p>
                  <span className="mt-1 inline-block rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    + Add
                  </span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function NewCustomerModal({ shopState, existingName, existingMobile, onCancel, onCreated }) {
  const [name, setName] = useState(existingName || '');
  const [mobile, setMobile] = useState(existingMobile || '');
  const [state, setState] = useState(shopState || 'Tamil Nadu');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    const cleanName = name.trim();
    if (!cleanName) { setError('Customer name is required.'); return; }
    setSaving(true);
    setError('');
    try {
      const created = await createCustomer({ customerType: 'B2C', customerName: cleanName, mobile: mobile.trim(), state, status: 'Active' });
      onCreated({
        id: created.customerId,
        customerName: cleanName,
        mobile: mobile.trim(),
        state: normalizeState(state),
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add new customer');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={onCancel}>
      <div className="w-full max-w-md rounded-2xl bg-amber-50 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-lg font-bold text-slate-800">Add New Customer</h3>
          <button type="button" className="cursor-pointer text-slate-400 hover:text-slate-600" onClick={onCancel}>
            <FiX className="text-xl" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-amber-500"
              placeholder="e.g. Kumar Stores"
              autoFocus
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Mobile Number</label>
            <input
              type="text"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-amber-500"
              placeholder="9876543210"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">State *</label>
            <select
              value={normalizeState(state)}
              onChange={(e) => setState(e.target.value)}
              className="w-full cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-amber-500"
            >
              {GST_STATES.map((s) => <option key={s} value={normalizeState(s)}>{s}</option>)}
            </select>
          </div>

          {error && <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-600">{error}</div>}

          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="cursor-pointer rounded-xl border border-slate-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={saving}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] hover:bg-amber-700 disabled:opacity-60"
            >
              {saving ? <FiLoader className="animate-spin" /> : <FiUser />} Save Customer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   Sales Order List (default view)
============================================================ */
function SalesOrdersList({ onNew }) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listSearch, setListSearch] = useState('');
  const [listStatus, setListStatus] = useState('');
  const [listFrom, setListFrom] = useState('');
  const [listTo, setListTo] = useState('');
  const [notice, setNotice] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const loadList = async (search = listSearch, status = listStatus, dateFrom = listFrom, dateTo = listTo) => {
    setListLoading(true);
    try {
      const params = { limit: 100 };
      if (search) params.search = search;
      if (status) params.status = status;
      if (dateFrom) params.dateFrom = dateFrom;
      if (dateTo) params.dateTo = dateTo;
      const res = await fetchSalesOrders(params);
      setOrders(Array.isArray(res.data) ? res.data : []);
      setNotice('');
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to load sales orders');
    } finally {
      setListLoading(false);
    }
  };

  const clearListFilters = () => {
    setListSearch('');
    setListStatus('');
    setListFrom('');
    setListTo('');
    loadList('', '', '', '');
  };

  useEffect(() => { loadList('', ''); }, []);

  const handleDelete = async (so) => {
    if (!window.confirm(`Delete Sales Order ${so.orderNumber}? This cannot be undone.`)) return;
    setDeletingId(so.id);
    try {
      await deleteSalesOrder(so.id);
      setNotice(`Sales order ${so.orderNumber} deleted.`);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete sales order');
    } finally {
      setDeletingId(null);
      loadList();
    }
  };

  const handleCancelOrder = async (so) => {
    if (!window.confirm(`Cancel Sales Order ${so.orderNumber}? It will be kept in history as Cancelled.`)) return;
    setDeletingId(so.id);
    try {
      await updateSalesOrderStatus(so.id, 'Cancelled');
      setNotice(`Sales order ${so.orderNumber} cancelled.`);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to cancel sales order');
    } finally {
      setDeletingId(null);
      loadList();
    }
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="rounded-xl bg-amber-100 p-3.5 text-xs font-medium text-amber-900 shadow-sm">
          {notice}
        </div>
      )}

      {/* Filters — same layout/styling as the Purchase module */}
      <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-amber-500 focus-within:ring-4 focus-within:ring-amber-500/10 sm:max-w-md">
            <FiSearch className="shrink-0 text-slate-400" />
            <input
              type="text"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') loadList(); }}
              className="min-w-0 flex-1 bg-transparent py-0.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
              placeholder="Search by SO number or customer..."
              aria-label="Search sales orders"
            />
          </div>
          <select
            value={listStatus}
            onChange={(e) => { setListStatus(e.target.value); loadList(listSearch, e.target.value); }}
            className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
            aria-label="Filter by status"
          >
            <option value="">All Status</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input
            type="date"
            value={listFrom}
            max={listTo || undefined}
            onChange={(e) => { setListFrom(e.target.value); loadList(listSearch, listStatus, e.target.value, listTo); }}
            className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
            aria-label="Filter from date"
            title="From date"
          />
          <input
            type="date"
            value={listTo}
            min={listFrom || undefined}
            onChange={(e) => { setListTo(e.target.value); loadList(listSearch, listStatus, listFrom, e.target.value); }}
            className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
            aria-label="Filter to date"
            title="To date"
          />
          {(listSearch || listStatus || listFrom || listTo) && (
            <button
              type="button"
              onClick={clearListFilters}
              className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-50 hover:text-red-500"
            >
              <FiX /> Clear
            </button>
          )}
          <button
            type="button"
            onClick={onNew}
            className="ml-auto flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
          >
            <FiPlus className="text-base" /> New Sales Order
          </button>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        {listLoading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <FiLoader className="animate-spin text-xl" /> Loading...
          </div>
        ) : orders.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">No sales orders found. Create your first sales order!</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-center text-sm">
              <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
                <tr>
                  <th className="px-4 py-2.5">SO No</th>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5">Order Date</th>
                  <th className="px-4 py-2.5">Expected Delivery</th>
                  <th className="px-4 py-2.5">Total Amount</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((so) => (
                  <tr key={so.id} className="transition hover:bg-amber-50/40">
                    <td className="px-4 py-2 text-center leading-5 text-black font-mono font-bold text-amber-700">{so.orderNumber}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black font-semibold">{so.customerName || '—'}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black">{dmy(so.orderDate)}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black">{dmy(so.expectedDeliveryDate)}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black font-semibold">{fmt(so.grandTotal)}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black">
                      <span className={`inline-block rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusBadgeColor(so.status)}`}>{so.status}</span>
                    </td>
                    <td className="px-4 py-2 text-center leading-5 text-black">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/sales-orders/${so.id}`)}
                          className="cursor-pointer rounded-lg border border-slate-200 bg-amber-50 p-1.5 text-slate-500 hover:bg-amber-100 hover:text-amber-700"
                          title="View details"
                        >
                          <FiEye className="text-sm" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/sales-orders/${so.id}/edit`)}
                          disabled={so.status === 'Delivered' || so.status === 'Cancelled'}
                          className="cursor-pointer rounded-lg border border-slate-200 bg-amber-50 p-1.5 text-slate-500 hover:bg-amber-100 hover:text-amber-700 disabled:cursor-not-allowed disabled:opacity-40"
                          title={so.status === 'Delivered' || so.status === 'Cancelled' ? 'This order is locked' : 'Edit'}
                        >
                          <FiEdit2 className="text-sm" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(so)}
                          disabled={so.status === 'Delivered' || deletingId === so.id}
                          className="cursor-pointer rounded-lg border border-slate-200 bg-amber-50 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
                          title={so.status === 'Delivered' ? 'Delivered orders cannot be deleted' : 'Delete'}
                        >
                          <FiTrash2 className="text-sm" />
                        </button>
                        {so.status !== 'Cancelled' && so.status !== 'Delivered' && (
                          <button
                            type="button"
                            onClick={() => handleCancelOrder(so)}
                            disabled={deletingId === so.id}
                            className="cursor-pointer rounded-lg border border-slate-200 bg-amber-50 p-1.5 text-slate-500 hover:bg-amber-100 hover:text-amber-700 disabled:opacity-40"
                            title="Cancel order"
                          >
                            <FiX className="text-sm" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================
   Sales Order Form (create / edit)
============================================================ */
function SalesOrderForm({ isEdit, orderId }) {
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [gstRates, setGstRates] = useState([]);
  const [shopState, setShopState] = useState('Tamil Nadu');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [customerQuery, setCustomerQuery] = useState('');
  const [customerMatches, setCustomerMatches] = useState([]);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [customerActive, setCustomerActive] = useState(-1);

  const [editingItem, setEditingItem] = useState(-1);
  const [prevItems, setPrevItems] = useState(null);

  const [saveAction, setSaveAction] = useState(''); // 'draft' | 'confirmed'

  const [form, setForm] = useState({
    orderNumber: '',
    orderDate: today(),
    expectedDeliveryDate: '',
    customerId: '',
    customerName: '',
    customerMobile: '',
    customerState: '',
    customerAddress: '',
    customerGstNumber: '',
    referenceNo: '',
    notes: '',
    status: 'Draft',
    items: [],
  });

  const assign = (patch) => setForm((f) => ({ ...f, ...patch }));

  useEffect(() => {
    async function init() {
      try {
        const [prods, custs, cats, settings, rates] = await Promise.all([
          fetchProducts().catch(() => []),
          fetchCustomers().catch(() => []),
          fetchCategories().catch(() => []),
          fetchBusinessSettings().catch(() => null),
          fetchGstRates().catch(() => []),
        ]);
        setProducts(dedupeById(prods));
        setCustomers(Array.isArray(custs) ? custs : []);
        setCategories(Array.isArray(cats) ? cats : []);
        setGstRates(Array.isArray(rates) ? rates : []);
        if (settings?.shopState) setShopState(settings.shopState);

        if (isEdit) {
          const so = await fetchSalesOrder(orderId);
          setForm({
            orderNumber: so.orderNumber || '',
            orderDate: so.orderDate ? so.orderDate.split('T')[0] : today(),
            expectedDeliveryDate: so.expectedDeliveryDate ? so.expectedDeliveryDate.split('T')[0] : '',
            customerId: so.customerId ? String(so.customerId) : '',
            customerName: so.customerName || '',
            customerMobile: so.customerMobile || '',
            customerState: resolveSupplyState(so.customerState, so.customerAddress, so.customerGstNumber),
            customerAddress: so.customerAddress || '',
            customerGstNumber: so.customerGstNumber || '',
            referenceNo: so.referenceNo || '',
            notes: so.notes || '',
            status: so.status || 'Draft',
            items: dedupeById((so.items || []).map((item) => ({
              productId: item.productId,
              productName: item.productName,
              sku: item.sku,
              hsnNumber: item.hsnNumber,
              unitName: item.unitName,
              quantity: Number(item.quantity) || 1,
              unitRate: Number(item.unitRate) || 0,
              discountPercent: Number(item.discountPercent) || 0,
              taxPercent: Number(item.taxPercent) || 0,
            }))),
          });
          setCustomerQuery(so.customerName || '');
        } else {
          const numRes = await fetchNextSalesOrderNumber();
          setForm((f) => ({ ...f, orderNumber: numRes.orderNumber }));
        }
      } catch (err) {
        setError('Failed to load form data: ' + err.message);
      } finally {
        setLoadingData(false);
      }
    }
    init();
  }, [isEdit, orderId]);

  // Customer search (debounced)
  const customerTimer = useRef(null);
  const handleCustomerSearch = (q) => {
    setCustomerQuery(q);
    if (!q) {
      setCustomerMatches([]);
      setCustomerOpen(false);
      setCustomerActive(-1);
      return;
    }
    const onFile = customers.find((c) => String(c.mobile || c.phone || '').trim() === q.trim());
    if (onFile) {
      applyCustomer(onFile);
      setCustomerMatches([]);
      setCustomerOpen(false);
      return;
    }
    clearTimeout(customerTimer.current);
    customerTimer.current = setTimeout(async () => {
      try {
        const results = await searchCustomers(q);
        const list = Array.isArray(results) ? results : [];
        const exact = list.find((c) => String(c.customerName || '').toLowerCase() === q.trim().toLowerCase());
        setCustomerMatches(exact ? [exact] : list.slice(0, 8));
        setCustomerOpen(true);
        setCustomerActive(-1);
      } catch {
        setCustomerMatches([]);
        setCustomerOpen(true);
      }
    }, 250);
    return () => clearTimeout(customerTimer.current);
  };

  // Selecting a customer copies every detail straight from the Customer master
  // record so nothing has to be re-typed on the sales order.
  const applyCustomer = (c) => {
    const addressText = [c.address, c.city, c.pincode].filter(Boolean).join(', ');
    assign({
      customerId: c.id ? String(c.id) : '',
      customerName: c.customerName || c.companyName || c.name || customerQuery || '',
      customerMobile: c.mobile || c.phone || '',
      customerAddress: addressText,
      customerGstNumber: c.gstNumber || c.gst_number || '',
      // State drives GST (CGST+SGST vs IGST): master state → inferred from the
      // address/GSTIN → shop state, so the field is never left blank.
      customerState: resolveSupplyState(
        c.state || c.gstState,
        addressText,
        c.gstNumber || c.gst_number
      ) || shopState,
    });
    setCustomerQuery(c.customerName || c.mobile || '');
    setCustomerMatches([]);
    setCustomerOpen(false);
    setCustomerActive(-1);
  };

  const openNewCustomer = () => {
    setCustomerOpen(false);
    setNewCustomerOpen(true);
  };

  const handleNewCustomerCreated = async (created) => {
    setNewCustomerOpen(false);
    try {
      const list = await fetchCustomers();
      setCustomers(Array.isArray(list) ? list : []);
    } catch { /* ignore */ }
    applyCustomer(created);
  };

  const selectedProductIds = useMemo(() => new Set(form.items.map((i) => String(i.productId))), [form.items]);

  const [quickProduct, setQuickProduct] = useState('');

  // Suggestions for the quick-add bar: match on name or SKU, skip items already on the bill
  const quickMatches = useMemo(() => {
    const q = quickProduct.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => !selectedProductIds.has(String(p.id)))
      .filter((p) => String(p.productName || '').toLowerCase().includes(q) || String(p.sku || '').toLowerCase().includes(q))
      .slice(0, 8);
  }, [quickProduct, products, selectedProductIds]);

  const addQuickProduct = (preset) => {
    const product = preset || quickMatches[0];
    if (!product) return;
    handleAddProduct(product);
    setQuickProduct('');
  };

  // Total quantity across the bill lines, shown in the Bill Items header
  const totalItemQty = useMemo(
    () => form.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
    [form.items]
  );

  const handleAddProduct = (p) => {
    const newItem = {
      productId: p.id,
      productName: p.productName,
      sku: p.sku || '',
      hsnNumber: p.hsnNumber || '',
      unitName: p.unitName || '',
      quantity: 1,
      unitRate: Number(p.sellingPrice) || 0,
      discountPercent: Number(p.discountPercent) || 0,
      taxPercent: Number(p.gstPercent ?? p.taxPercent ?? 0),
    };
    assign({ items: [...form.items, newItem] });
    setProductModalOpen(false);
    setEditingItem(-1);
    setPrevItems(null);
  };

  const handleItemChange = (index, field, value) => {
    const items = [...form.items];
    items[index] = { ...items[index], [field]: value };
    assign({ items });
  };

  // "Add Item" inserts a blank bill line, like a paper bill — the user then
  // types/picks the product in the row itself.
  const handleAddBlankItem = () => {
    assign({
      items: [
        ...form.items,
        {
          productId: '',
          productName: '',
          sku: '',
          hsnNumber: '',
          unitName: '',
          quantity: 1,
          unitRate: 0,
          discountPercent: 0,
          taxPercent: 0,
        },
      ],
    });
    setEditingItem(-1);
    setPrevItems(null);
  };

  // Picking a product name (or SKU) inside a row fills HSN, unit, price and GST
  // from the product master, so nothing has to be retyped per line.
  const handleRowProductChange = (index, name) => {
    const typed = String(name || '').trim();
    const key = typed.toLowerCase();
    const match = products.find(
      (p) => String(p.productName || '').trim().toLowerCase() === key
        || String(p.sku || '').trim().toLowerCase() === key
    );
    const items = [...form.items];
    if (match) {
      const rate = Number(items[index].unitRate) || 0;
      items[index] = {
        ...items[index],
        productId: match.id,
        productName: match.productName,
        sku: match.sku || '',
        hsnNumber: match.hsnNumber || '',
        unitName: match.unitName || '',
        unitRate: rate || Number(match.sellingPrice) || 0,
        discountPercent: Number(items[index].discountPercent) || Number(match.discountPercent) || 0,
        taxPercent: Number(match.gstPercent ?? match.taxPercent) || 0,
      };
    } else {
      // Not a catalog match yet — keep what was typed and clear the master link.
      items[index] = { ...items[index], productName: typed, productId: '' };
    }
    assign({ items });
  };

  const startEditItem = (index) => {
    setPrevItems(form.items.map((i) => ({ ...i })));
    setEditingItem(index);
  };

  const saveEditItem = () => {
    setEditingItem(-1);
    setPrevItems(null);
  };

  const cancelEditItem = () => {
    if (prevItems) {
      setForm((f) => ({ ...f, items: [...prevItems] }));
      setPrevItems(null);
    }
    setEditingItem(-1);
  };

  const handleRemoveItem = (index) => {
    if (!window.confirm('Remove this item from the sales order?')) return;
    setForm((f) => ({ ...f, items: f.items.filter((_, idx) => idx !== index) }));
    setEditingItem(-1);
    setPrevItems(null);
  };

  const calculatedTotals = useMemo(() => {
    const gst = calculateGST(
      form.items.map((item) => ({
        quantity: Number(item.quantity) || 0,
        unitRate: Number(item.unitRate) || 0,
        discountPercent: Number(item.discountPercent) || 0,
        taxPercent: Number(item.taxPercent) || 0,
      })),
      0,
      shopState,
      form.customerState || ''
    );

    let subtotal = 0;
    let discount = 0;
    for (const item of form.items) {
      const qty = Number(item.quantity) || 0;
      const rate = Number(item.unitRate) || 0;
      const discPct = Number(item.discountPercent) || 0;
      const base = round2(qty * rate);
      subtotal += base;
      discount += round2(base * (discPct / 100));
    }
    return {
      itemCount: form.items.length,
      subtotal: round2(subtotal),
      discount: round2(discount),
      taxable: round2(subtotal - discount),
      tax: gst.totalTax,
      cgst: gst.cgst,
      sgst: gst.sgst,
      igst: gst.igst,
      grandTotal: gst.grandTotal,
      isSameState: gst.isSameState,
    };
  }, [form.items, shopState, form.customerState]);

  const validate = () => {
    if (!form.customerName?.trim()) return 'Please select or specify a customer name.';
    if (!form.customerState?.trim()) return 'Please select the customer state to calculate GST.';
    if (form.items.length === 0) return 'Please add at least one product item to the sales order.';
    for (const item of form.items) {
      if (!String(item.productName || '').trim()) return 'Please select a product for every bill line.';
      if (!item.productId) return `"${item.productName}" is not a catalog product — pick an exact product name from the list.`;
      if (!(Number(item.quantity) > 0)) return `Quantity must be greater than zero for ${item.productName}.`;
      if (!(Number(item.unitRate) >= 0)) return `Unit price is invalid for ${item.productName}.`;
    }
    if (form.expectedDeliveryDate && form.orderDate && form.expectedDeliveryDate < form.orderDate) {
      return 'Expected delivery date cannot be before the order date.';
    }
    return '';
  };

  const persist = async (statusOverride) => {
    setSubmitting(true);
    setError('');
    const status = statusOverride || form.status;
    const payload = {
      customerId: form.customerId || null,
      customerName: form.customerName,
      customerMobile: form.customerMobile,
      customerAddress: form.customerAddress,
      customerGstNumber: form.customerGstNumber,
      customerState: form.customerState,
      orderDate: form.orderDate,
      expectedDeliveryDate: form.expectedDeliveryDate || null,
      referenceNo: form.referenceNo,
      notes: form.notes,
      status,
      items: form.items.map((item) => ({
        productId: item.productId,
        hsnNumber: item.hsnNumber || '',
        quantity: Number(item.quantity),
        unitRate: Number(item.unitRate),
        discountPercent: Number(item.discountPercent) || 0,
        taxPercent: Number(item.taxPercent) || 0,
      })),
    };
    try {
      if (isEdit) {
        await updateSalesOrder(orderId, payload);
      } else {
        await createSalesOrder(payload);
      }
      setSubmitting(false);
      navigate('/sales-orders'); // back to list — it refetches on mount
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save sales order');
      setSubmitting(false);
    }
  };

  const handleSaveDraft = () => {
    const v = validate();
    if (v) { setError(v); return; }
    setSaveAction('draft');
    persist('Draft');
  };

  const handleConfirmOrder = () => {
    const v = validate();
    if (v) { setError(v); return; }
    setSaveAction('confirmed');
    persist('Confirmed');
  };

  if (loadingData) {
    return (
      <div className="flex items-center justify-center py-20 text-amber-600">
        <FiLoader className="animate-spin text-3xl" />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-24">
      {/* Billing top bar — back, document title + live totals, actions */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => navigate('/sales-orders')}
          className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50"
        >
          <FiArrowLeft className="text-sm" /> Sales Orders
        </button>
        <div className="mr-auto">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
              {form.status || 'Draft'}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {isEdit ? 'Update items, dates or customer details.' : 'Pick a customer, add items, then confirm the order.'}
            {' · '}{form.items.length} line{form.items.length === 1 ? '' : 's'} · {fmt(calculatedTotals.grandTotal)}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 p-4 text-sm font-medium text-red-600 border border-red-200">
          {error}
        </div>
      )}

      {/* Bill body — full-width items table, summary placed below it */}
      <div className="space-y-5">
      {/* Document strip — like a printed bill header: number, dates, place of supply */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="flex flex-wrap items-stretch divide-y divide-slate-100 sm:divide-x sm:divide-y-0">
          <div className="flex-1 min-w-[200px] px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Sales Order No</p>
            <p className="mt-1 font-mono text-lg font-bold text-amber-700">{form.orderNumber || 'SO-0001'}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">Auto-generated on save</p>
          </div>
          <div className="flex-1 min-w-[160px] px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Order Date</p>
            <p className="mt-1 text-sm font-bold text-slate-800">{form.orderDate ? dmy(form.orderDate) : '—'}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">Billing date</p>
          </div>
          <div className="flex-1 min-w-[160px] px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Delivery By</p>
            <p className="mt-1 text-sm font-bold text-slate-800">{form.expectedDeliveryDate ? dmy(form.expectedDeliveryDate) : '—'}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">Expected date</p>
          </div>
          <div className="flex-1 min-w-[180px] bg-amber-50/60 px-5 py-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Grand Total</p>
            <p className="mt-1 text-lg font-black text-slate-900">{fmt(calculatedTotals.grandTotal)}</p>
            <p className="mt-0.5 text-[11px] text-slate-400">{calculatedTotals.isSameState ? 'CGST + SGST' : 'IGST'} · {form.items.length} items</p>
          </div>
        </div>
      </div>

      {/* Billed-To + Order Info */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700"><FiUser className="text-sm" /></span>
              Billed To
          </div>
          <button
            type="button"
            onClick={openNewCustomer}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-100 px-3 py-1.5 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-200"
          >
            <FiPlus /> New Customer
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="relative sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">Search Customer *</label>
            <div className="relative">
              <FiSearch className="absolute left-3.5 top-3.5 text-slate-400" />
              <input
                type="text"
                value={customerQuery}
                onChange={(e) => handleCustomerSearch(e.target.value)}
                onBlur={() => setTimeout(() => setCustomerOpen(false), 150)}
                onFocus={() => { if (customerMatches.length) setCustomerOpen(true); }}
                className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-800 outline-none focus:border-amber-500"
                placeholder="Search by name, mobile, code or city..."
              />
              {customerOpen && (
                <div className="absolute z-10 mt-1.5 w-full overflow-hidden rounded-xl border border-amber-200 bg-white shadow-xl">
                  {customerMatches.length === 0 ? (
                    <button
                      type="button"
                      onMouseDown={openNewCustomer}
                      className="flex w-full cursor-pointer items-center gap-2 px-3.5 py-2.5 text-left text-sm font-semibold text-amber-700 hover:bg-amber-50"
                    >
                      <FiPlus /> {customerQuery.trim() ? `"${customerQuery.trim()}" not found — add new customer` : 'Add new customer'}
                    </button>
                  ) : (
                    customerMatches.map((c, i) => (
                      <button
                        key={c.id || i}
                        type="button"
                        onMouseDown={() => applyCustomer(c)}
                        className={`flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-sm transition ${i === customerActive ? 'bg-amber-50' : 'hover:bg-amber-50'}`}
                      >
                        <div>
                          <p className="font-semibold text-slate-800">{c.customerName}</p>
                          <p className="text-xs text-slate-500">{c.mobile || '—'} · {c.state || c.city || '—'}</p>
                        </div>
                        <FiUser className="text-amber-600" />
                      </button>
                    ))
                  )}
                  <div className="border-t border-slate-100 p-1.5">
                    <button
                      type="button"
                      onMouseDown={openNewCustomer}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-amber-700 hover:bg-amber-50"
                    >
                      <FiPlus /> New Customer
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Auto-filled from the Customer master as soon as a customer is picked */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer Name *</label>
            <input
              type="text"
              value={form.customerName}
              onChange={(e) => assign({ customerName: e.target.value })}
              placeholder="Select a customer above"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Mobile</label>
            <input
              type="text"
              value={form.customerMobile}
              onChange={(e) => assign({ customerMobile: e.target.value })}
              placeholder="Auto-filled from customer"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">GSTIN</label>
            <input
              type="text"
              value={form.customerGstNumber}
              onChange={(e) => assign({ customerGstNumber: e.target.value })}
              placeholder="Auto-filled from customer"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 font-mono text-xs text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Customer Address</label>
            <input
              type="text"
              value={form.customerAddress}
              onChange={(e) => assign({ customerAddress: e.target.value })}
              placeholder="Street, city, pincode — auto-filled from customer"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Place of Supply / State *</label>
            <select
              value={normalizeState(form.customerState)}
              onChange={(e) => assign({ customerState: e.target.value })}
              className="w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
            >
              <option value="">Select state</option>
              {form.customerState && !GST_STATES.some((s) => normalizeState(s) === normalizeState(form.customerState)) && (
                <option value={normalizeState(form.customerState)}>{form.customerState}</option>
              )}
              {GST_STATES.map((s) => <option key={s} value={normalizeState(s)}>{s}</option>)}
            </select>
            <p className="mt-1 text-[11px] text-slate-400">Decides CGST + SGST vs IGST on this bill.</p>
          </div>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-slate-800">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-700"><FiFileText className="text-sm" /></span>
            Order Info
          </div>
          <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Order Date *</label>
            <input
              type="date"
              value={form.orderDate}
              onChange={(e) => assign({ orderDate: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Expected Delivery Date</label>
            <input
              type="date"
              value={form.expectedDeliveryDate}
              min={form.orderDate}
              onChange={(e) => assign({ expectedDeliveryDate: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Reference No <span className="font-normal text-slate-400">(optional)</span></label>
            <input
              type="text"
              value={form.referenceNo}
              onChange={(e) => assign({ referenceNo: e.target.value })}
              placeholder="e.g. PO/2026/118"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 font-mono text-xs text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes <span className="font-normal text-slate-400">(optional)</span></label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => assign({ notes: e.target.value })}
              placeholder="Delivery instructions, comments..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
            />
          </div>
          </div>
        </section>
      </div>

      {/* Bill lines — spreadsheet-style table like a printed invoice */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <FiPackage className="text-base" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-wide text-black sm:text-lg">Bill Items</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {form.items.length} line{form.items.length === 1 ? '' : 's'} added
                {form.items.length > 0 && ` · ${totalItemQty} total qty`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAddBlankItem}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition hover:bg-amber-700"
          >
            <FiPlus /> Add Item
          </button>
        </div>

        {/* Quick add — search a product and add it in one step, like a counter billing screen */}
        {form.items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-6 py-3">
            <div className="relative min-w-[220px] flex-1">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={quickProduct}
                onChange={(e) => setQuickProduct(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addQuickProduct(); } }}
                placeholder="Type product name or SKU and press Enter to add..."
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                aria-label="Quick add product"
              />
              {quickProduct && quickMatches.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                  {quickMatches.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addQuickProduct(p)}
                      className="flex w-full cursor-pointer items-center justify-between gap-3 border-b border-slate-100 px-3 py-2 text-left text-xs last:border-b-0 hover:bg-amber-50"
                    >
                      <span>
                        <span className="block font-semibold text-slate-800">{p.productName}</span>
                        <span className="block font-mono text-[10px] text-slate-400">{p.sku || p.hsnNumber || '—'}</span>
                      </span>
                      <span className="shrink-0 font-semibold text-amber-700">{fmt(p.sellingPrice)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {form.items.length === 0 ? (
          <div className="border-t border-dashed border-slate-200 px-5 py-12 text-center">
            <p className="text-sm text-slate-400">No items added to this sales order yet.</p>
            <button
              type="button"
              onClick={() => setProductModalOpen(true)}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <FiPlus /> Browse Catalog
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto border-t border-slate-100 px-6">
            <table className="w-full table-fixed text-left text-sm">
              <colgroup>
                <col className="w-[6%]" />
                <col className="w-[30%]" />
                <col className="w-[10%]" />
                <col className="w-[8%]" />
                <col className="w-[12%]" />
                <col className="w-[9%]" />
                <col className="w-[9%]" />
                <col className="w-[11%]" />
                <col className="w-[5%]" />
              </colgroup>
              <thead className="bg-slate-50 text-sm font-semibold capitalize text-slate-500 [&>th]:text-center">
                <tr>
                  <th className="px-3 py-3 text-center">Sl</th>
                  <th className="px-3 py-3">Particulars</th>
                  <th className="px-3 py-3 text-center">HSN</th>
                  <th className="px-3 py-3 text-center">Qty</th>
                  <th className="px-3 py-3 text-center">Rate ₹</th>
                  <th className="px-3 py-3 text-center">Disc %</th>
                  <th className="px-3 py-3 text-center">GST %</th>
                  <th className="px-3 py-3 text-right">Amount ₹</th>
                  <th className="px-3 py-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {form.items.map((item, idx) => {
                  const base = (Number(item.quantity) || 0) * (Number(item.unitRate) || 0);
                  const disc = base * ((Number(item.discountPercent) || 0) / 100);
                  const taxable = base - disc;
                  const lineTotal = taxable + taxable * ((Number(item.taxPercent) || 0) / 100);
                  const canEdit = editingItem === idx;
                  return (
                    <tr key={`${item.productId}-${idx}`} className="transition hover:bg-amber-50/40">
                      <td className="px-3 py-3 text-center font-bold text-slate-400">{idx + 1}</td>
                      <td className="px-3 py-3">
                        <input
                          list="sales-order-product-list"
                          type="text"
                          value={item.productName || ''}
                          onChange={(e) => handleRowProductChange(idx, e.target.value)}
                          placeholder="Select or type product"
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm font-semibold text-slate-800 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/15"
                          aria-label={`Product for line ${idx + 1}`}
                        />
                        {item.sku && <p className="mt-0.5 truncate text-[10px] font-mono text-slate-400">{item.sku}{item.unitName ? ` · ${item.unitName}` : ''}</p>}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <input
                          type="text"
                          readOnly
                          value={item.hsnNumber || ''}
                          placeholder="—"
                          className="w-full cursor-not-allowed rounded-lg border border-slate-100 bg-slate-50 px-2 py-1 text-center font-mono text-xs text-slate-500 outline-none"
                          title="HSN code is taken from the product master"
                        />
                      </td>
                      <td className="px-3 py-3 text-center">
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-2 py-1 text-center text-sm font-semibold text-slate-800 outline-none focus:border-amber-500"
                          title="Quantity"
                        />
                      </td>
                      <td className="px-3 py-3 text-center">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitRate}
                          onChange={(e) => handleItemChange(idx, 'unitRate', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-2 py-1 text-center text-sm font-semibold text-slate-800 outline-none focus:border-amber-500"
                          title="Unit Price"
                        />
                      </td>
                      <td className="px-3 py-3 text-center">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={item.discountPercent}
                          onChange={(e) => handleItemChange(idx, 'discountPercent', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-2 py-1 text-center text-xs text-slate-700 outline-none focus:border-amber-500"
                          title="Discount %"
                        />
                      </td>
                      <td className="px-3 py-3 text-center">
                        <select
                          aria-label={`GST percentage for ${item.productName}`}
                          value={Number(item.taxPercent) || 0}
                          onChange={(e) => handleItemChange(idx, 'taxPercent', e.target.value)}
                          className="w-full cursor-pointer rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-700 outline-none focus:border-amber-500"
                        >
                          {[...new Set([...gstRates.map((g) => Number(g.gstPercent)), 0, Number(item.taxPercent) || 0])]
                            .filter((r) => Number.isFinite(r) && r >= 0 && r <= 100)
                            .sort((a, b) => a - b)
                            .map((r) => <option key={r} value={r}>{r}%</option>)}
                        </select>
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-slate-900">{fmt(round2(lineTotal))}</td>
                      <td className="px-3 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {canEdit ? (
                            <>
                              <button
                                type="button"
                                onClick={saveEditItem}
                                className="flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                                title="Save item"
                              >
                                <FiCheck className="text-xs" /> Save
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditItem}
                                className="flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                                title="Cancel editing (restore previous values)"
                              >
                                <FiX className="text-xs" /> Cancel
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEditItem(idx)}
                                className="cursor-pointer rounded-lg border border-slate-200 bg-amber-50 p-1.5 text-slate-500 hover:bg-amber-100 hover:text-amber-700"
                                title="Edit item"
                              >
                                <FiEdit2 className="text-sm" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(idx)}
                                className="cursor-pointer rounded-lg border border-slate-200 bg-amber-50 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                title="Delete item"
                              >
                                <FiTrash2 className="text-sm" />
                              </button>
                            </>
                          )}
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

      {/* Product name suggestions for inline bill rows */}
      <datalist id="sales-order-product-list">
        {products.map((p) => (
          <option key={p.id} value={p.productName}>{p.sku || p.hsnNumber || ''}</option>
        ))}
      </datalist>

      {/* Summary + actions — placed below the full-width items table */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex justify-end lg:order-1 lg:col-span-3">
          <div className="w-full space-y-2 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm md:w-1/2">
            <h4 className="mb-1 flex items-center gap-2 text-sm font-bold text-slate-800">
              <FiDollarSign className="text-amber-600" /> Order Summary
            </h4>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Sub Total</span>
              <span className="font-semibold">{fmt(calculatedTotals.subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Discount</span>
              <span className="text-red-500">-{fmt(calculatedTotals.discount)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Taxable Amount</span>
              <span>{fmt(calculatedTotals.taxable)}</span>
            </div>
            {form.customerState && (calculatedTotals.isSameState ? (
              <>
                <div className="flex justify-between text-sm text-slate-600">
                  <span>CGST</span>
                  <span>{fmt(calculatedTotals.cgst)}</span>
                </div>
                <div className="flex justify-between text-sm text-slate-600">
                  <span>SGST</span>
                  <span>{fmt(calculatedTotals.sgst)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-sm text-slate-600">
                <span>IGST</span>
                <span>{fmt(calculatedTotals.igst)}</span>
              </div>
            ))}
            <div className="flex justify-between text-sm text-slate-600">
              <span>Total Tax</span>
              <span>{fmt(calculatedTotals.tax)}</span>
            </div>
            <div className="border-t border-amber-200 pt-2 flex justify-between text-sm font-bold text-slate-800">
              <span>Grand Total</span>
              <span className="text-amber-600">{fmt(calculatedTotals.grandTotal)}</span>
            </div>
            <p className="pt-1 text-[11px] text-slate-400">
              Amount in words: {numberToWords(calculatedTotals.grandTotal)}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom action bar */}
      <div className="flex flex-col items-center justify-end gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => navigate('/sales-orders')}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 sm:w-auto"
            >
              <FiX /> Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={submitting}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60 sm:w-auto"
            >
              {submitting && saveAction === 'draft' ? <FiLoader className="animate-spin" /> : <FiSave />} Save Draft
            </button>
            <button
              type="button"
              onClick={handleConfirmOrder}
              disabled={submitting}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-600 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {submitting && saveAction === 'confirmed' ? <FiLoader className="animate-spin" /> : <FiCheck />} Confirm Order
            </button>
      </div>
      </div>

      {/* Modals */}
      <ProductSelectModal
        isOpen={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        onSelect={handleAddProduct}
        products={products}
        categories={categories}
        selectedProductIds={selectedProductIds}
      />
      {newCustomerOpen && (
        <NewCustomerModal
          shopState={shopState}
          existingName={customerQuery}
          onCancel={() => setNewCustomerOpen(false)}
          onCreated={handleNewCustomerCreated}
        />
      )}
    </div>
  );
}

/* ============================================================
   Sales Order Details (read-only view)
============================================================ */
function DetailItem({ icon: Icon, label, value, accent = 'amber' }) {
  const accents = {
    amber: 'bg-amber-50 text-amber-600 ring-amber-100',
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    slate: 'bg-slate-100 text-slate-500 ring-slate-200',
  };
  return (
    <div className="flex items-start gap-3 rounded-xl p-2 transition hover:bg-slate-50">
      <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${accents[accent] || accents.amber}`}>
        <Icon className="text-base" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <div className="mt-0.5 break-words text-sm font-semibold text-slate-800">{value || '—'}</div>
      </div>
    </div>
  );
}

function DetailSection({ icon: Icon, title, subtitle, children, action }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-amber-200/60 bg-amber-50 shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-sm">
            <Icon className="text-sm" />
          </span>
          <div>
            <h4 className="text-[13px] font-bold uppercase tracking-wider text-slate-700">{title}</h4>
            {subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-2 p-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

function SalesOrderDetails({ orderId }) {
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  const loadOrder = async () => {
    try {
      const data = await fetchSalesOrder(orderId);
      setOrder(data);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to load sales order');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadOrder(); }, [orderId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-amber-600">
        <FiLoader className="animate-spin text-3xl" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="py-20 text-center text-slate-500">
        <p className="text-base font-semibold">Sales order not found.</p>
        <button
          type="button"
          onClick={() => navigate('/sales-orders')}
          className="mt-4 cursor-pointer rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
        >
          Back to Sales Orders
        </button>
      </div>
    );
  }

  const items = order.items || [];
  const itemCount = items.length;
  const totalQty = items.reduce((s, it) => s + Number(it.quantity || 0), 0);
  const hasCgstSgst = (Number(order.cgstAmount) || 0) > 0 || (Number(order.sgstAmount) || 0) > 0;
  const hasIgst = (Number(order.igstAmount) || 0) > 0;
  const isSameState = String(order.customerState || '').trim().toLowerCase() === 'tamil nadu';
  const isIntraState = hasCgstSgst || (!hasIgst && isSameState);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-amber-200/60 bg-amber-50 p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/sales-orders')}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50"
          >
            <FiArrowLeft className="text-sm" /> Sales Orders
          </button>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className={`inline-block rounded-full border px-3 py-1.5 text-[11px] font-bold ${statusBadgeColor(order.status)}`}>{order.status}</span>
            <button
              type="button"
              onClick={() => navigate(`/sales-orders/${orderId}/edit`)}
              disabled={order.status === 'Delivered' || order.status === 'Cancelled'}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FiEdit2 className="text-sm" /> Edit
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Sales Order Number</p>
            <p className="mt-0.5 font-mono text-2xl font-bold text-amber-700">{order.orderNumber}</p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <p>Created {order.createdAt ? dmy(order.createdAt) : '—'}{order.updatedAt && order.updatedAt !== order.createdAt ? ` · Updated ${dmy(order.updatedAt)}` : ''}</p>
          </div>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl bg-amber-100 p-3.5 text-xs font-medium text-amber-900 shadow-sm">
          {notice}
        </div>
      )}

      {/* Order info */}
      <DetailSection icon={FiFileText} title="Order Info" subtitle="Reference & dates">
        <DetailItem icon={FiHash} label="Sales Order No" value={<span className="font-mono">{order.orderNumber}</span>} />
        <DetailItem icon={FiCalendar} label="Order Date" value={dmy(order.orderDate)} />
        <DetailItem icon={FiClock} label="Expected Delivery" value={dmy(order.expectedDeliveryDate)} />
        <DetailItem icon={FiTag} label="Reference No" value={order.referenceNo} />
        <DetailItem icon={FiFileText} label="Status" value={order.status} />
        <DetailItem icon={FiUser} label="Notes" value={order.notes} />
      </DetailSection>

      {/* Customer */}
      <DetailSection icon={FiUser} title="Customer" subtitle="Bill-to details">
        <DetailItem icon={FiUser} label="Customer" value={order.customerName || '—'} />
        <DetailItem icon={FiPhone} label="Mobile" value={order.customerMobile} />
        <DetailItem icon={FiMapPin} label="Address" value={order.customerAddress} />
        <DetailItem icon={FiMapPin} label="City / State" value={[order.customerCity, order.customerState, order.customerPincode].filter(Boolean).join(', ')} />
        <DetailItem icon={FiFileText} label="GSTIN" value={order.customerGstNumber} />
      </DetailSection>

      {/* Items */}
      <section className="overflow-hidden rounded-2xl border border-amber-200/60 bg-amber-50 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-sm"><FiPackage className="text-sm" /></span>
            <div><h4 className="text-[13px] font-bold uppercase tracking-wider text-slate-700">Items</h4><p className="text-[11px] text-slate-400">{itemCount} products · {totalQty} total qty</p></div>
          </div>
          <span className="rounded-full border border-amber-200 px-3 py-1 text-[11px] font-bold text-amber-700">{itemCount} lines</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-center text-sm">
            <thead className="[&>th]:text-center">
              <tr className="bg-slate-50 text-sm font-semibold capitalize text-black">
                <th className="w-12 px-4 py-2.5 text-center">#</th>
                <th className="px-4 py-2.5">Product</th>
                <th className="w-20 px-3 py-2.5 text-center">HSN</th>
                <th className="w-16 px-3 py-2.5 text-center">Qty</th>
                <th className="w-20 px-3 py-2.5 text-center">Unit</th>
                <th className="w-24 px-3 py-2.5 text-right">Rate</th>
                <th className="w-16 px-3 py-2.5 text-center">Disc%</th>
                <th className="w-16 px-3 py-2.5 text-center">GST%</th>
                <th className="w-28 px-4 py-2.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => (
                <tr key={item.itemId || idx} className="transition hover:bg-amber-50/40">
                  <td className="px-4 py-2.5 text-center"><span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">{idx + 1}</span></td>
                  <td className="px-4 py-2.5">
                    <p className="font-semibold text-slate-800">{item.productName}</p>
                    {item.sku && <p className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">SKU: {item.sku}</p>}
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono text-xs text-slate-500">{item.hsnNumber || '—'}</td>
                  <td className="px-3 py-3 text-center"><span className="rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">{item.quantity}</span></td>
                  <td className="px-3 py-2.5 text-center text-xs text-slate-500">{item.unitName || '—'}</td>
                  <td className="px-3 py-2.5 text-right font-medium text-slate-700">{fmt(item.unitRate)}</td>
                  <td className="px-3 py-3 text-center">{item.discountPercent ? <span className="rounded-lg bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-600">{item.discountPercent}%</span> : <span className="text-slate-300">—</span>}</td>
                  <td className="px-3 py-3 text-center">{item.taxPercent ? <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-600">{item.taxPercent}%</span> : <span className="text-xs text-slate-400">0%</span>}</td>
                  <td className="px-4 py-2.5 text-right font-bold text-slate-900">{fmt(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Order summary */}
      <section className="overflow-hidden rounded-2xl border border-amber-200/60 bg-amber-50 shadow-sm">
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-3.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-sm"><FiShield className="text-sm" /></span>
          <div><h4 className="text-[13px] font-bold uppercase tracking-wider text-slate-700">Order Summary</h4><p className="text-[11px] text-slate-400">GST-inclusive billing breakdown</p></div>
        </div>
        <div className="space-y-1 p-6 pt-4 text-sm">
          <div className="flex items-center justify-between rounded-xl px-3 py-2.5 transition hover:bg-slate-50">
            <span className="flex items-center gap-2 text-slate-500"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-xs text-amber-600"><FiTag /></span>Subtotal</span>
            <span className="font-bold text-slate-800">{fmt(order.subtotal)}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl px-3 py-2.5 transition hover:bg-amber-50">
            <span className="flex items-center gap-2 text-slate-500"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-xs text-amber-700"><FiPercent /></span>Total Discount</span>
            <span className="font-bold text-amber-700">− {fmt(order.discountAmount)}</span>
          </div>
          {isIntraState ? (
            <>
              <div className="flex items-center justify-between rounded-xl px-3 py-2.5 transition hover:bg-slate-50">
                <span className="flex items-center gap-2 text-slate-500"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-xs text-amber-600"><FiShield /></span>CGST</span>
                <span className="font-bold text-slate-800">{fmt(order.cgstAmount)}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl px-3 py-2.5 transition hover:bg-slate-50">
                <span className="flex items-center gap-2 text-slate-500"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-xs text-amber-600"><FiShield /></span>SGST</span>
                <span className="font-bold text-slate-800">{fmt(order.sgstAmount)}</span>
              </div>
            </>
          ) : hasIgst ? (
            <div className="flex items-center justify-between rounded-xl px-3 py-2.5 transition hover:bg-slate-50">
              <span className="flex items-center gap-2 text-slate-500"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-xs text-amber-600"><FiShield /></span>IGST</span>
              <span className="font-bold text-slate-800">{fmt(order.igstAmount)}</span>
            </div>
          ) : (
            <div className="flex items-center justify-between rounded-xl px-3 py-2.5 transition hover:bg-slate-50">
              <span className="flex items-center gap-2 text-slate-500"><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-xs text-amber-600"><FiShield /></span>Tax / GST</span>
              <span className="font-bold text-slate-800">{fmt(order.taxAmount)}</span>
            </div>
          )}
          <div className="mt-2 flex items-center justify-between rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-3.5 text-white shadow-md">
            <span className="text-sm font-bold uppercase tracking-wider">Grand Total</span>
            <span className="text-xl font-black">{fmt(order.grandTotal)}</span>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function SalesOrdersPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();

  // Route dispatch:
  //   /sales-orders          → list only
  //   /sales-orders/new      → create form
  //   /sales-orders/:id      → read-only details view
  //   /sales-orders/:id/edit → populated edit form
  if (!id) {
    if (location.pathname.endsWith('/new')) {
      return <SalesOrderForm isEdit={false} orderId={null} />;
    }
    return <SalesOrdersList onNew={() => navigate('/sales-orders/new')} />;
  }
  if (location.pathname.endsWith('/edit')) {
    return <SalesOrderForm isEdit orderId={id} />;
  }
  return <SalesOrderDetails orderId={id} />;
}