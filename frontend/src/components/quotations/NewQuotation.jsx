import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  FiPlus, FiX, FiLoader, FiSearch, FiTrash2, FiSave, FiArrowLeft,
  FiFileText, FiUser, FiPackage, FiInfo
} from 'react-icons/fi';
import { fetchProducts } from '../product/productService';
import { fetchCustomers, fetchSalesmen, fetchBusinessSettings, fetchGstRates } from '../../services/masterService';
import { calculateGST, round2, GST_STATES, normalizeState, resolveSupplyState } from '../../utils/gstCalculator';
import {
  fetchNextQuotationNumber,
  fetchQuotation,
  createQuotation,
  updateQuotation
} from '../../services/quotationService';

const fmt = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

const DEFAULT_TERMS = `1. Quotation validity: 30 days from the date of issue.
2. Payment terms: 100% advance or as agreed mutually.
3. Delivery: Within 2-3 working days subject to stock availability.
4. Taxes: GST as applicable at the time of invoicing.
5. All disputes subject to local jurisdiction only.`;

function ProductSelectModal({ isOpen, onClose, onSelect, products, selectedProductIds }) {
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isOpen) setSearch('');
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return products.filter((p) => {
      if (selectedProductIds.has(String(p.id))) return false;
      if (!q) return true;
      return (
        p.productName?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.hsnNumber?.toLowerCase().includes(q)
      );
    });
  }, [products, search, selectedProductIds]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/70 p-0 backdrop-blur-sm" onClick={onClose}>
      {/* Full-screen panel — same size/placement as the Supplier module popup */}
      <div
        className="flex h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:m-4 sm:h-[calc(100dvh-2rem)]"
        onClick={(e) => e.stopPropagation()}
        style={{ marginLeft: '16rem', maxWidth: 'calc(100vw - 16rem)' }}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-gradient-to-r from-amber-50 to-orange-50/50 px-6 py-4">
          <h3 className="text-xl font-extrabold tracking-tight text-orange-600">Select Product to Add</h3>
          <button type="button" className="cursor-pointer text-slate-400 transition-colors hover:text-slate-600" onClick={onClose}>
            <FiX className="text-xl" />
          </button>
        </div>

        <div className="shrink-0 px-6 pt-5">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-amber-500 focus-within:ring-4 focus-within:ring-amber-500/10">
            <FiSearch className="shrink-0 text-slate-400" />
            <input
              type="text"
              className="min-w-0 flex-1 bg-transparent py-0.5 text-sm font-medium text-black outline-none placeholder:font-normal placeholder:text-slate-400"
              placeholder="Search by product name, SKU or HSN..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search products"
              autoFocus
            />
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-6 py-5">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">No matching products found.</p>
          ) : (
            filtered.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelect(p)}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-left transition hover:-translate-y-0.5 hover:border-amber-400 hover:bg-amber-50/50"
              >
                <div>
                  <p className="text-sm font-bold text-black">{p.productName}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    SKU: <span className="font-mono">{p.sku || '—'}</span>
                    {p.hsnNumber ? ` · HSN: ${p.hsnNumber}` : ''}
                    {p.unitName ? ` · Unit: ${p.unitName}` : ''}
                    {p.gstPercent ? ` · GST: ${p.gstPercent}%` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-black">{fmt(p.sellingPrice)}</p>
                  <span className="mt-1 inline-block rounded-lg bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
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

export default function NewQuotation() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = Boolean(id);

  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [salesmen, setSalesmen] = useState([]);
  const [shopState, setShopState] = useState('Tamil Nadu');
  const [gstRates, setGstRates] = useState([]);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Default validity is 30 days from today
  const defaultValidDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  };

  const [form, setForm] = useState({
    quotationNumber: '',
    quotationDate: new Date().toISOString().split('T')[0],
    validUntil: defaultValidDate(),
    customerId: '',
    customerName: '',
    customerMobile: '',
    customerEmail: '',
    customerAddress: '',
    customerGstNumber: '',
    customerState: 'Tamil Nadu',
    salesmanId: '',
    status: 'Draft',
    termsConditions: DEFAULT_TERMS,
    notes: '',
    items: []
  });

  useEffect(() => {
    async function init() {
      try {
        const [prods, custs, smen, settings, rates] = await Promise.all([
          fetchProducts().catch(() => []),
          fetchCustomers().catch(() => []),
          fetchSalesmen().catch(() => []),
          fetchBusinessSettings().catch(() => null),
          fetchGstRates()
        ]);
        setGstRates(rates);
        setProducts(prods);
        setCustomers(custs);
        setSalesmen(smen);
        if (settings?.shopState) setShopState(settings.shopState);

        if (isEditing) {
          const q = await fetchQuotation(id);
          setForm({
            quotationNumber: q.quotationNumber || '',
            quotationDate: q.quotationDate ? q.quotationDate.split('T')[0] : new Date().toISOString().split('T')[0],
            validUntil: q.validUntil ? q.validUntil.split('T')[0] : defaultValidDate(),
            customerId: q.customerId ? String(q.customerId) : '',
            customerName: q.customerName || '',
            customerMobile: q.customerMobile || '',
            customerEmail: q.customerEmail || '',
            customerAddress: q.customerAddress || '',
            customerGstNumber: q.customerGstNumber || '',
            customerState: resolveSupplyState(q.customerState, q.customerAddress, q.customerGstNumber),
            salesmanId: q.salesmanId ? String(q.salesmanId) : '',
            status: q.status || 'Draft',
            termsConditions: q.termsConditions || DEFAULT_TERMS,
            notes: q.notes || '',
            items: (q.items || []).map((item) => ({
              productId: item.productId,
              productName: item.productName,
              sku: item.sku,
              hsnNumber: item.hsnNumber,
              unitName: item.unitName,
              quantity: Number(item.quantity) || 1,
              unitRate: Number(item.unitRate) || 0,
              discountPercent: Number(item.discountPercent) || 0,
              taxPercent: Number(item.taxPercent) || 0
            }))
          });
        } else {
          const numRes = await fetchNextQuotationNumber(form.quotationDate);
          setForm((f) => ({ ...f, quotationNumber: numRes.quotationNumber }));
        }
      } catch (err) {
        setError('Failed to load form data: ' + err.message);
      } finally {
        setLoadingData(false);
      }
    }
    init();
  }, [id, isEditing]);

  const handleCustomerChange = (customerId) => {
    if (!customerId) {
      setForm((f) => ({
        ...f,
        customerId: '',
        customerName: '',
        customerMobile: '',
        customerEmail: '',
        customerAddress: '',
        customerGstNumber: '',
        customerState: ''
      }));
      return;
    }

    const c = customers.find((cust) => String(cust.id) === String(customerId));
    if (c) {
      setForm((f) => ({
        ...f,
        customerId: String(c.id),
        customerName: c.customerName || c.companyName || c.name || '',
        customerMobile: c.mobile || c.phone || '',
        customerEmail: c.email || '',
        customerAddress: [c.address, c.city, c.state, c.pincode].filter(Boolean).join(', '),
        customerGstNumber: c.gstNumber || c.gst_number || '',
        customerState: resolveSupplyState(c.state || c.gstState, c.address, c.gstNumber || c.gst_number)
      }));
    }
  };

  const selectedProductIds = useMemo(() => {
    return new Set(form.items.map((i) => String(i.productId)));
  }, [form.items]);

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
      taxPercent: Number(p.gstPercent ?? p.taxPercent ?? 0)
    };
    setForm((f) => ({
      ...f,
      items: [...f.items, newItem]
    }));
    setProductModalOpen(false);
  };

  const handleItemChange = (index, field, value) => {
    setForm((f) => {
      const items = [...f.items];
      items[index] = { ...items[index], [field]: value };
      return { ...f, items };
    });
  };

  const handleRemoveItem = (index) => {
    setForm((f) => ({
      ...f,
      items: f.items.filter((_, idx) => idx !== index)
    }));
  };

  // Calculations
  const calculatedTotals = useMemo(() => {
    const customerState = form.customerState || '';

    const gstCalculation = calculateGST(
      form.items.map((item) => ({
        quantity: Number(item.quantity) || 0,
        unitRate: Number(item.unitRate) || 0,
        discountPercent: Number(item.discountPercent) || 0,
        taxPercent: Number(item.taxPercent) || 0,
      })),
      0,
      shopState,
      customerState
    );

    let subtotal = 0;
    let discount = 0;
    for (const item of form.items) {
      const qty = Number(item.quantity) || 0;
      const rate = Number(item.unitRate) || 0;
      const discPct = Number(item.discountPercent) || 0;
      const base = round2(qty * rate);
      const disc = round2(base * (discPct / 100));
      subtotal += base;
      discount += disc;
    }

    return {
      subtotal: round2(subtotal),
      discount: round2(discount),
      tax: gstCalculation.totalTax,
      cgst: gstCalculation.cgst,
      sgst: gstCalculation.sgst,
      igst: gstCalculation.igst,
      grandTotal: gstCalculation.grandTotal,
      isSameState: gstCalculation.isSameState,
      processedItems: gstCalculation.processedItems,
    };
  }, [form.items, shopState, form.customerState]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.items.length === 0) {
      setError('Please add at least one product item to the quotation.');
      return;
    }
    if (!form.customerName && !form.customerId) {
      setError('Please select or specify a customer name.');
      return;
    }

    if (!form.customerState?.trim()) {
      setError('Please select the place-of-supply state to calculate GST.');
      return;
    }
    setSubmitting(true);
    setError('');

    try {
      const payload = {
        ...form,
        items: form.items.map((item) => ({
          productId: item.productId,
          hsnNumber: item.hsnNumber || '',
          quantity: Number(item.quantity),
          unitRate: Number(item.unitRate),
          discountPercent: Number(item.discountPercent) || 0,
          taxPercent: Number(item.taxPercent) || 0
        }))
      };

      if (isEditing) {
        await updateQuotation(id, payload);
        navigate(`/quotations/${id}`);
      } else {
        const res = await createQuotation(payload);
        navigate(`/quotations/${res.quotationId}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save quotation');
      setSubmitting(false);
    }
  };

  if (loadingData) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <FiLoader className="animate-spin text-3xl text-amber-600" />
        <p className="text-sm font-medium text-slate-500">Loading quotation form…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/quotations')}
          className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
        >
          <FiArrowLeft className="text-base" /> Back to Quotations
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-600">
          <span className="mt-0.5 shrink-0">!</span>
          <span>{error}</span>
        </div>
      )}

      <form id="quotation-form" onSubmit={handleSubmit} className="space-y-6">
        {/* Quote Header & Customer Box */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Quotation Metadata Card */}
          <div className="rounded-2xl bg-white p-6 shadow-sm space-y-4">
            <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <FiFileText className="text-base" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-wide text-black sm:text-lg">Quotation Details</h2>
                <p className="mt-0.5 text-xs text-slate-500">Quotation number, dates and status</p>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Quotation Number *</label>
              <input
                type="text"
                value={form.quotationNumber}
                onChange={(e) => setForm({ ...form, quotationNumber: e.target.value })}
                className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm font-mono text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Date *</label>
                <input
                  type="date"
                  value={form.quotationDate}
                  onChange={(e) => setForm({ ...form, quotationDate: e.target.value })}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Valid Until</label>
                <input
                  type="date"
                  value={form.validUntil}
                  onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                >
                  <option value="Draft">Draft</option>
                  <option value="Sent">Sent</option>
                  <option value="Accepted">Accepted</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Salesman</label>
                <select
                  value={form.salesmanId}
                  onChange={(e) => setForm({ ...form, salesmanId: e.target.value })}
                  className="w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                >
                  <option value="">None / Self</option>
                  {salesmen.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Customer Selection Card */}
          <div className="rounded-2xl bg-white p-6 shadow-sm space-y-4 lg:col-span-2">
            <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <FiUser className="text-base" />
                </div>
                <div>
                  <h2 className="text-base font-bold tracking-wide text-black sm:text-lg">Customer Information</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Select an existing customer or enter a new lead</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Choose Existing Customer</label>
                <select
                  value={form.customerId}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                >
                  <option value="">-- Or enter customer details below --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.customerName || c.companyName} {c.mobile ? `(${c.mobile})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Customer / Company Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Acme Constructions or Rajesh Kumar"
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Phone Number</label>
                <input
                  type="text"
                  placeholder="e.g. 9876543210"
                  value={form.customerMobile}
                  onChange={(e) => setForm({ ...form, customerMobile: e.target.value })}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
                <input
                  type="email"
                  placeholder="customer@domain.com"
                  value={form.customerEmail}
                  onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Address</label>
                <input
                  type="text"
                  placeholder="Billing / Delivery Address"
                  value={form.customerAddress}
                  onChange={(e) => setForm({ ...form, customerAddress: e.target.value })}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                />
              </div>

              <div>
                <label htmlFor="customer-state" className="mb-1 block text-xs font-semibold text-slate-600">Place of Supply / State *</label>
                <select
                  id="customer-state"
                  name="customerState"
                  value={normalizeState(form.customerState)}
                  onChange={(e) => setForm({ ...form, customerState: e.target.value })}
                  className="w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  required
                >
                  <option value="">Select state</option>
                  {form.customerState && !GST_STATES.some((state) => normalizeState(state) === normalizeState(form.customerState)) && (
                    <option value={normalizeState(form.customerState)}>{form.customerState}</option>
                  )}
                  {GST_STATES.map((state) => <option key={state} value={normalizeState(state)}>{state}</option>)}
                </select>
                
                
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">GSTIN Number</label>
                <input
                  type="text"
                  placeholder="e.g. 29AAAAA0000A1Z5"
                  value={form.customerGstNumber}
                  onChange={(e) => setForm({ ...form, customerGstNumber: e.target.value })}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-800 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Quotation Line Items Card */}
        <div className="rounded-2xl bg-white p-6 shadow-sm space-y-4">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <FiPackage className="text-base" />
              </div>
              <div>
                <h2 className="text-base font-bold tracking-wide text-black sm:text-lg">Quotation Items</h2>
                <p className="mt-0.5 text-xs text-slate-500">Products included in this quotation</p>
              </div>
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-700">{form.items.length}</span>
            </div>
            <button
              type="button"
              onClick={() => setProductModalOpen(true)}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-700 transition hover:bg-amber-100"
            >
              <FiPlus /> Add Products
            </button>
          </div>

          {form.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 py-14 text-center">
              <p className="text-sm text-slate-400">No items added to quotation yet.</p>
              <button
                type="button"
                onClick={() => setProductModalOpen(true)}
                className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-br from-amber-600 to-orange-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
              >
                <FiPlus /> Browse Catalog
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-[1000px] w-full text-center text-sm">
                <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
                  <tr>
                    <th className="px-4 py-2.5">#</th>
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5">HSN</th>
                    <th className="px-4 py-2.5">Qty</th>
                    <th className="px-4 py-2.5">Unit</th>
                    <th className="px-4 py-2.5">Rate</th>
                    <th className="px-4 py-2.5">Disc %</th>
                    <th className="px-4 py-2.5">GST %</th>
                    <th className="px-4 py-2.5">Amount</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {form.items.map((item, idx) => {
                    const base = (Number(item.quantity) || 0) * (Number(item.unitRate) || 0);
                    const disc = base * ((Number(item.discountPercent) || 0) / 100);
                    const taxable = base - disc;
                    const taxAmt = taxable * ((Number(item.taxPercent) || 0) / 100);
                    const lineTotal = taxable + taxAmt;

                    return (
                      <tr key={idx} className="hover:bg-amber-50/40">
                        <td className="px-4 py-2 text-center leading-5 text-xs font-bold text-slate-400">{idx + 1}</td>
                        <td className="px-4 py-2 text-center leading-5">
                          <p className="font-bold text-black">{item.productName}</p>
                          {item.sku && <p className="mt-0.5 font-mono text-xs text-slate-400">{item.sku}</p>}
                        </td>
                        <td className="px-4 py-2 text-center leading-5">
                          <input
                            type="text"
                            value={item.hsnNumber || ''}
                            onChange={(e) => handleItemChange(idx, 'hsnNumber', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-center font-mono text-xs text-slate-600 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10"
                            placeholder="HSN"
                          />
                        </td>
                        <td className="px-4 py-2 text-center leading-5">
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={item.quantity}
                            onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-center text-xs text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10"
                            required
                          />
                        </td>
                        <td className="px-4 py-2 text-center leading-5 text-xs text-slate-500">{item.unitName || '—'}</td>
                        <td className="px-4 py-2 text-center leading-5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unitRate}
                            onChange={(e) => handleItemChange(idx, 'unitRate', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-center text-xs text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10"
                            required
                          />
                        </td>
                        <td className="px-4 py-2 text-center leading-5">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={item.discountPercent}
                            onChange={(e) => handleItemChange(idx, 'discountPercent', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-center text-xs text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10"
                          />
                        </td>
                        <td className="px-4 py-2 text-center leading-5">
                          <select
                            aria-label={`GST percentage for ${item.productName}`}
                            value={item.taxPercent}
                            onChange={(e) => handleItemChange(idx, 'taxPercent', e.target.value)}
                            className="w-full min-w-[80px] cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10"
                          >
                            {gstRates.map((g) => (
                              <option key={g.id} value={Number(g.gstPercent)}>{Number(g.gstPercent)}%</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-2 text-center leading-5 font-bold text-black">
                          {fmt(lineTotal)}
                        </td>
                        <td className="px-4 py-2 text-center leading-5">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                            title="Remove row"
                          >
                            <FiTrash2 className="text-sm" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Totals Section */}
          <div className="mt-4 flex flex-col items-end border-t border-slate-100 pt-4">
            <div className="w-full max-w-sm space-y-0 rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-2">
              <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2.5 text-sm">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-semibold text-slate-800">{fmt(calculatedTotals.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2.5 text-sm">
                <span className="text-slate-500">Total Discount</span>
                <span className="font-semibold text-red-500">-{fmt(calculatedTotals.discount)}</span>
              </div>
              {form.customerState && (calculatedTotals.isSameState ? (
                <>
                  <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2.5 text-sm">
                    <span className="text-slate-500">CGST</span>
                    <span className="font-semibold text-amber-700">{fmt(calculatedTotals.cgst)}</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2.5 text-sm">
                    <span className="text-slate-500">SGST</span>
                    <span className="font-semibold text-amber-700">{fmt(calculatedTotals.sgst)}</span>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2.5 text-sm">
                  <span className="text-slate-500">IGST</span>
                  <span className="font-semibold text-amber-700">{fmt(calculatedTotals.igst)}</span>
                </div>
              ))}
              <div className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-slate-500">GST / Tax Amount</span>
                <span className="font-semibold text-slate-800">{fmt(calculatedTotals.tax)}</span>
              </div>

              <div className="mt-3 flex w-full items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 px-4 py-3 text-white shadow-[0_8px_22px_rgba(217,119,6,0.25)]">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-100">Grand Total</p>
                  <p className="mt-0.5 text-xs text-amber-50">Total payable for this quotation</p>
                </div>
                <p className="text-xl font-extrabold">{fmt(calculatedTotals.grandTotal)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Terms & Conditions and Notes */}
        <div className="rounded-2xl bg-white p-6 shadow-sm space-y-4">
          <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <FiInfo className="text-base" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-wide text-black sm:text-lg">Terms &amp; Notes</h2>
              <p className="mt-0.5 text-xs text-slate-500">Conditions of sale and internal remarks</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Terms &amp; Conditions</label>
              <textarea
                rows={5}
                value={form.termsConditions}
                onChange={(e) => setForm({ ...form, termsConditions: e.target.value })}
                className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                placeholder="Terms of sale, validity, payment..."
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Notes / Remarks</label>
              <textarea
                rows={5}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                placeholder="Internal comments or special instructions for the customer..."
              />
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="flex flex-col items-center justify-end gap-3 sm:flex-row">
          <div className="flex w-full items-center gap-3 sm:w-auto">
            <button
              type="button"
              onClick={() => navigate('/quotations')}
              className="flex-1 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 sm:flex-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-none bg-gradient-to-br from-amber-600 to-orange-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
            >
              {submitting ? <FiLoader className="animate-spin" /> : <FiSave className="text-base" />}
              {isEditing ? 'Update Quotation' : 'Create Quotation'}
            </button>
          </div>
        </div>
      </form>

      {/* Product Selection Modal */}
      <ProductSelectModal
        isOpen={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        onSelect={handleAddProduct}
        products={products}
        selectedProductIds={selectedProductIds}
      />
    </div>
  );
}
