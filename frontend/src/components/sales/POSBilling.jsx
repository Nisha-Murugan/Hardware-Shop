import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiPlus, FiMinus, FiTrash2, FiSearch, FiLoader, FiShoppingCart,
  FiArrowLeft, FiSave, FiX, FiAlertTriangle, FiCheckCircle,
  FiUser, FiPrinter, FiMaximize, FiDollarSign, FiSmartphone, FiCreditCard, FiBriefcase
} from 'react-icons/fi';
import { fetchProducts } from '../product/productService';
import {
  fetchCustomers, fetchSalesmen, fetchBusinessSettings, fetchGstRates, fetchCategories,
  createCustomer
} from '../../services/masterService';
import { fetchNextInvoiceNumber, createSale, SALE_PAYMENT_METHODS } from '../../services/salesService';
import { fetchSalesOrders, fetchSalesOrder } from '../../services/salesOrderService';
import { calculateGST, round2, GST_STATES, normalizeState, resolveSupplyState } from '../../utils/gstCalculator';
import { fmt } from '../../utils/format';


const QUICK_TENDER = [100, 200, 500, 2000];


const PAYMENT_METHOD_ICONS = {
  Cash: FiDollarSign,
  UPI: FiSmartphone,
  Card: FiCreditCard,
  'Bank Transfer': FiBriefcase,
};

// Quick add-customer dialog used by the Bill To typeahead â€” saves straight to
// the customer master (POST /customers) so the new customer is searchable later.
function NewCustomerModal({ shopState, existingName, existingMobile, onCancel, onCreated }) {
  const [name, setName] = useState(existingName || '');
  const [mobile, setMobile] = useState(existingMobile || '');
  const [state, setState] = useState(shopState || 'Tamil Nadu');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    const cleanName = name.trim();
    const cleanMobile = String(mobile || '').trim();
    if (!cleanName) { setError('Customer name is required.'); return; }
    if (!cleanMobile) { setError('Mobile number is required.'); return; }
    setSaving(true);
    setError('');
    try {
      const created = await createCustomer({
        customerType: 'B2C', customerName: cleanName, mobile: cleanMobile, state, status: 'Active',
      });
      onCreated({
        id: created.customerId,
        customerName: cleanName,
        mobile: cleanMobile,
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
            <label className="mb-1 block text-xs font-semibold text-slate-600">Mobile Number *</label>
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

          {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-600">{error}</div>}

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

export default function POSBilling() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [salesmen, setSalesmen] = useState([]);
  const [gstRates, setGstRates] = useState([]);
  const [shopState, setShopState] = useState('Tamil Nadu');
  const [loadingData, setLoadingData] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [barcode, setBarcode] = useState('');
  const [scanMsg, setScanMsg] = useState('');
  const [browseAll, setBrowseAll] = useState(false);
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const barcodeRef = useRef(null);

  // Bill To customer typeahead â€” type name / phone to surface saved customers,
  // plus a quick "Add Customer" flow that writes straight to the customer master.
  const [custQuery, setCustQuery] = useState('');
  const [custOpen, setCustOpen] = useState(false);
  const [newCustOpen, setNewCustOpen] = useState(false);

  const [form, setForm] = useState({
    invoiceNumber: '',
    saleDate: new Date().toISOString().split('T')[0],
    customerId: '',
    customerName: 'Walk-in Customer',
    customerMobile: '',
    customerState: 'Tamil Nadu',
    customerAddress: '',
    customerGstNumber: '',
    salesmanId: '',
    paymentMethod: 'Cash',
    paidAmount: '',
    paidFull: true,
    notes: '',
  });
  const [cart, setCart] = useState([]);

  // Bill source â€” like a real counter: Manual Order (scan/type items) or
  // Sales Order (pick a confirmed order, customer + items auto-fill the bill).
  const [billSource, setBillSource] = useState('manual');
  const [salesOrders, setSalesOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        const [prods, custs, smen, settings, rates, cats] = await Promise.all([
          fetchProducts().catch(() => []),
          fetchCustomers().catch(() => []),
          fetchSalesmen().catch(() => []),
          fetchBusinessSettings().catch(() => null),
          fetchGstRates().catch(() => []),
          fetchCategories().catch(() => []),
        ]);
        setProducts(Array.isArray(prods) ? prods : []);
        setCustomers(Array.isArray(custs) ? custs : []);
        setSalesmen(Array.isArray(smen) ? smen : []);
        setGstRates(Array.isArray(rates) ? rates.filter((g) => !g.status || g.status === 'Active') : []);
        setCategories(Array.isArray(cats) ? cats : []);
        if (settings?.shopState) {
          setShopState(settings.shopState);
          setForm((f) => ({ ...f, customerState: f.customerState || settings.shopState }));
        }
        const num = await fetchNextInvoiceNumber(new Date().toISOString().split('T')[0]).catch(() => null);
        if (num?.invoiceNumber) setForm((f) => ({ ...f, invoiceNumber: num.invoiceNumber }));
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Failed to load billing data');
      } finally {
        setLoadingData(false);
      }
    }
    init();
  }, []);

  const handleCustomerChange = (customerId) => {
    if (!customerId) {
      setForm((f) => ({
        ...f, customerId: '', customerName: 'Walk-in Customer', customerMobile: '',
        customerAddress: '', customerGstNumber: '', customerState: shopState,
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
        customerAddress: [c.address, c.city, c.pincode].filter(Boolean).join(', '),
        customerGstNumber: c.gstNumber || c.gst_number || '',
        customerState: resolveSupplyState(c.state || c.gstState, c.address, c.gstNumber || c.gst_number) || shopState,
      }));
    }
  };

  // Bill To typeahead â€” local filter over the loaded customer master by
  // name / code / mobile / city / state / GSTIN (instant, no round-trip).
  const filteredCustomers = useMemo(() => {
    const q = custQuery.toLowerCase().trim();
    const list = Array.isArray(customers) ? customers : [];
    if (!q) return list.slice(0, 8);
    return list.filter((c) =>
      [c.customerName, c.customerCode, c.mobile, c.phone, c.city, c.state, c.gstNumber]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    ).slice(0, 8);
  }, [customers, custQuery]);

  // Picking a customer copies every detail from the master record onto the bill.
  const applyCustomer = (c) => {
    const addressText = [c.address, c.city, c.pincode].filter(Boolean).join(', ');
    setForm((f) => ({
      ...f,
      customerId: c.id ? String(c.id) : '',
      customerName: c.customerName || c.companyName || c.name || f.customerName,
      customerMobile: c.mobile || c.phone || '',
      customerAddress: addressText,
      customerGstNumber: c.gstNumber || c.gst_number || '',
      customerState: resolveSupplyState(c.state || c.gstState, addressText, c.gstNumber || c.gst_number) || shopState,
    }));
    setCustQuery(c.customerName || c.mobile || '');
    setCustOpen(false);
  };

  const handleCustQuery = (value) => {
    setCustQuery(value);
    setCustOpen(true);
    // Typing a full phone number that's already on file selects it instantly.
    const q = value.trim();
    if (!q) return;
    const onFile = customers.find((c) => String(c.mobile || c.phone || '').trim() === q);
    if (onFile) applyCustomer(onFile);
  };

  const openNewCustomer = () => {
    setCustOpen(false);
    setNewCustOpen(true);
  };

  // After the new customer is saved to the DB, refresh the master list and
  // select it on the bill so nothing has to be re-typed.
  const handleNewCustomerCreated = async (created) => {
    setNewCustOpen(false);
    try {
      const list = await fetchCustomers();
      setCustomers(Array.isArray(list) ? list : []);
    } catch { /* ignore */ }
    applyCustomer(created);
  };

  // Product counts per category for the dropdown labels.
  const categoryCounts = useMemo(() => {
    const counts = {};
    for (const p of products) {
      if ((p.productStatus || 'Active') !== 'Active') continue;
      const key = String(p.categoryId ?? '');
      counts[key] = (counts[key] || 0) + 1;
    }
    return counts;
  }, [products]);

  // Products are filtered when category is selected OR when searching,
  // but the dropdown only appears when the user types in the barcode field.
  const catalogActive = browseAll || categoryFilter !== '' || search.trim() !== '' || barcode.trim() !== '';
  const showDropdown = showProductDropdown && barcode.trim() !== '';

  const filteredProducts = useMemo(() => {
    if (!catalogActive) return [];
    const q = (search || barcode).toLowerCase().trim();
    return products.filter((p) => {
      if (categoryFilter && String(p.categoryId) !== String(categoryFilter)) return false;
      if ((p.productStatus || 'Active') !== 'Active') return false;
      if (!q) return true;
      return (
        p.productName?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.hsnNumber?.toLowerCase().includes(q) ||
        p.brandName?.toLowerCase().includes(q)
      );
    }).slice(0, 60);
  }, [products, search, barcode, categoryFilter, catalogActive]);

  const addToCart = (p, addQty = 1) => {
    const qtyToAdd = Math.max(1, Math.floor(Number(addQty) || 1));
    setError('');
    setCart((prev) => {
      const idx = prev.findIndex((i) => String(i.productId) === String(p.id));
      const stock = Number(p.currentStock ?? p.openingStock ?? 0);
      if (idx >= 0) {
        const next = [...prev];
        if (next[idx].quantity + qtyToAdd > stock) {
          setError(`Only ${stock} ${p.unitName || 'pcs'} of "${p.productName}" in stock.`);
          return prev;
        }
        next[idx] = { ...next[idx], quantity: round2(next[idx].quantity + qtyToAdd) };
        return next;
      }
      if (stock <= 0) {
        setError(`"${p.productName}" is out of stock â€” cannot add to bill.`);
        return prev;
      }
      if (qtyToAdd > stock) {
        setError(`Only ${stock} ${p.unitName || 'pcs'} of "${p.productName}" in stock.`);
        return prev;
      }
      return [...prev, {
        productId: p.id,
        productName: p.productName,
        sku: p.sku || '',
        hsnNumber: p.hsnNumber || '',
        unitName: p.unitName || 'pcs',
        stock,
        quantity: qtyToAdd,
        unitRate: Number(p.sellingPrice) || 0,
        discountPercent: 0,
        taxPercent: Number(p.gstPercent ?? p.taxPercent ?? 0),
      }];
    });
  };

  // SKU lookup for scanner input: exact match first, then a contains match.
  const findByBarcode = (code) => {
    const norm = String(code || '').trim().toLowerCase();
    if (!norm) return null;
    const exact = products.find((p) => String(p.sku || '').trim().toLowerCase() === norm);
    if (exact) return exact;
    if (norm.length >= 3) {
      return products.find((p) => String(p.sku || '').toLowerCase().includes(norm)) || null;
    }
    return null;
  };

  const handleScanOrSearch = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const raw = barcode.trim();
    if (!raw) return;
    let qty = 1;
    let code = raw;
    const m = raw.match(/^(\d+)\s*[*xX]\s*(.+)$/);
    if (m) {
      qty = Math.max(1, parseInt(m[1], 10));
      code = m[2].trim();
    }
    const product = findByBarcode(code) || filteredProducts[0] || null;
    if (!product) {
      setScanMsg('');
      setError(`No product found for "${code}". Check the SKU or add the product first.`);
      barcodeRef.current?.focus();
      return;
    }
    addToCart(product, qty);
    setScanMsg(`${product.productName} Ã— ${qty} added`);
    setBarcode('');
    barcodeRef.current?.focus();
  };

  const loadSalesOrders = async () => {
    setLoadingOrders(true);
    try {
      const res = await fetchSalesOrders({ limit: 100 });
      const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
      setSalesOrders(list.filter((o) => o.status !== 'Cancelled' && o.status !== 'Delivered'));
    } catch {
      setSalesOrders([]);
    } finally {
      setLoadingOrders(false);
    }
  };

  const handleBillSourceChange = (source) => {
    setBillSource(source);
    setError('');
    if (source === 'order' && salesOrders.length === 0 && !loadingOrders) loadSalesOrders();
    if (source === 'manual') setSelectedOrderId('');
  };

  // Picking a sales order copies its customer + line items into this bill.
  // Existing cart lines are kept and quantities are merged for same product.
  const handleSalesOrderPick = async (orderId) => {
    setSelectedOrderId(orderId);
    if (!orderId) return;
    try {
      const detail = await fetchSalesOrder(orderId);
      const order = detail?.order || detail;
      const items = Array.isArray(detail?.items) ? detail.items : (Array.isArray(order?.items) ? order.items : []);
      if (order?.customerId || order?.customerName) {
        const c = customers.find((cust) => String(cust.id) === String(order.customerId));
        if (c) {
          handleCustomerChange(String(c.id));
        } else {
          setForm((f) => ({
            ...f,
            customerId: order.customerId ? String(order.customerId) : '',
            customerName: order.customerName || f.customerName,
            customerMobile: order.customerMobile || f.customerMobile,
            customerAddress: order.customerAddress || f.customerAddress,
            customerGstNumber: order.customerGstNumber || f.customerGstNumber,
            customerState: order.customerState || f.customerState,
          }));
        }
      }
      if (order?.notes && !form.notes) setForm((f) => ({ ...f, notes: order.notes }));
      if (items.length === 0) {
        setError(`Sales order ${order?.orderNumber || ''} has no line items to bill.`);
        return;
      }
      setCart((prev) => {
        const next = [...prev];
        for (const it of items) {
          const prod = products.find((p) => String(p.id) === String(it.productId));
          const qty = Math.max(1, Math.floor(Number(it.quantity) || 1));
          const line = {
            productId: it.productId,
            productName: it.productName || prod?.productName || 'Item',
            sku: it.sku || prod?.sku || '',
            hsnNumber: it.hsnNumber || prod?.hsnNumber || '',
            unitName: it.unitName || prod?.unitName || 'pcs',
            stock: Number(prod?.currentStock ?? prod?.openingStock ?? qty),
            quantity: qty,
            unitRate: Number(it.unitRate ?? it.sellingRate ?? prod?.sellingPrice ?? 0),
            discountPercent: Number(it.discountPercent ?? 0),
            taxPercent: Number(it.taxPercent ?? prod?.gstPercent ?? prod?.taxPercent ?? 0),
          };
          const idx = next.findIndex((r) => String(r.productId) === String(line.productId));
          if (idx >= 0) next[idx] = { ...next[idx], quantity: round2(Number(next[idx].quantity) + qty) };
          else next.push(line);
        }
        return next;
      });
      setScanMsg(`Sales order ${order?.orderNumber || ''} loaded â€” ${items.length} item(s) added`);
    } catch {
      setError('Failed to load that sales order. Try again or bill manually.');
    }
  };

  const updateQty = (index, delta) => {
    setCart((prev) => {
      const next = [...prev];
      const row = { ...next[index] };
      const newQty = round2(row.quantity + delta);
      if (newQty <= 0) return prev.filter((_, i) => i !== index);
      if (newQty > Number(row.stock)) {
        setError(`Only ${row.stock} ${row.unitName} of "${row.productName}" in stock.`);
        return prev;
      }
      row.quantity = newQty;
      next[index] = row;
      return next;
    });
  };

  const updateRow = (index, field, value) => {
    setCart((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const totals = useMemo(() => {
    const gst = calculateGST(
      cart.map((i) => ({
        quantity: Number(i.quantity) || 0,
        unitRate: Number(i.unitRate) || 0,
        discountPercent: Number(i.discountPercent) || 0,
        taxPercent: Number(i.taxPercent) || 0,
      })), 0, shopState, form.customerState || ''
    );
    let subtotal = 0;
    let discount = 0;
    for (const i of cart) {
      const base = round2((Number(i.quantity) || 0) * (Number(i.unitRate) || 0));
      const disc = round2(base * ((Number(i.discountPercent) || 0) / 100));
      subtotal = round2(subtotal + base);
      discount = round2(discount + disc);
    }
    return {
      subtotal, discount,
      tax: gst.totalTax, cgst: gst.cgst, sgst: gst.sgst, igst: gst.igst,
      grandTotal: gst.grandTotal, isSameState: gst.isSameState,
    };
  }, [cart, shopState, form.customerState]);

  const paidValue = form.paidFull
    ? totals.grandTotal
    : (form.paidAmount === '' ? 0 : Number(form.paidAmount) || 0);
  const balance = round2(totals.grandTotal - (Number(paidValue) || 0));

  useEffect(() => {
    // Invoice number prefix follows the payment method (CA-, UPI-, CD-, BNK-),
    // so fetch a matching preview whenever the method changes.
    // The backend still regenerates the final number while saving.
    let alive = true;
    fetchNextInvoiceNumber(new Date().toISOString().split('T')[0], form.paymentMethod)
      .then((num) => { if (alive && num?.invoiceNumber) setForm((f) => ({ ...f, invoiceNumber: num.invoiceNumber })); })
      .catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.paymentMethod]);

  const handleSubmit = async (printAfter = false) => {
    setError('');
    if (cart.length === 0) {
      setError('Scan or add at least one product to the bill.');
      return;
    }
    if (!form.customerState?.trim()) {
      setError('Select the place-of-supply state for GST.');
      return;
    }
    const paid = form.paidFull ? totals.grandTotal : (form.paidAmount === '' ? 0 : Number(form.paidAmount));
    if (!Number.isFinite(paid) || paid < 0 || paid > totals.grandTotal + 0.001) {
      setError(`Collected amount must be between â‚¹0 and ${fmt(totals.grandTotal)}.`);
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        saleDate: form.saleDate,
        invoiceNumber: form.invoiceNumber || undefined,
        customerId: form.customerId || null,
        customerName: form.customerName,
        customerMobile: form.customerMobile,
        customerState: form.customerState,
        customerAddress: form.customerAddress,
        customerGstNumber: form.customerGstNumber,
        salesmanId: form.salesmanId || null,
        paymentMethod: form.paymentMethod,
        paidAmount: round2(paid),
        notes: form.notes,
        items: cart.map((i) => ({
          productId: i.productId,
          quantity: Number(i.quantity),
          sellingRate: Number(i.unitRate),
          discountPercent: Number(i.discountPercent) || 0,
          taxPercent: Number(i.taxPercent) || 0,
        })),
      };
      const res = await createSale(payload);
      navigate(`/sales/${res.saleId}${printAfter ? '?print=1' : ''}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save bill');
      setSubmitting(false);
    }
  };

  if (loadingData) {
    return (
      <div className="flex items-center justify-center py-20 text-amber-600">
        <FiLoader className="animate-spin text-3xl" />
      </div>
    );
  }

  // Preset the Add-Customer dialog from whatever the cashier already typed
  // (a pure-digits query is treated as the mobile number).
  const custQueryIsDigits = /^\d+$/.test(custQuery.trim());
  const presetCustName = form.customerId || custQueryIsDigits ? '' : custQuery;
  const presetCustMobile = custQueryIsDigits ? custQuery.trim() : form.customerMobile;

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-600">
          <FiAlertTriangle className="mt-0.5 shrink-0" /> <span>{error}</span>
          <button onClick={() => setError('')} className="ml-auto cursor-pointer text-red-400 hover:text-red-600"><FiX /></button>
        </div>
      )}

      <div className="space-y-4">
        {/* New Counter Bill â€” full width */}
        <div className="overflow-hidden rounded-2xl border border-amber-200/60 bg-white shadow-sm">
          {/* Card header â€” back, title, bill source switch, counter salesman */}
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4">
            <button
              onClick={() => navigate('/sales')}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-700"
              title="Back to sales"
            >
              <FiArrowLeft />
            </button>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
              <FiShoppingCart />
            </span>
            <div className="ml-auto flex rounded-full bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => handleBillSourceChange('manual')}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-bold transition ${billSource === 'manual' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Manual Order
              </button>
              <button
                type="button"
                onClick={() => handleBillSourceChange('order')}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[11px] font-bold transition ${billSource === 'order' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                Sales Order
              </button>
            </div>
            <select
              value={form.salesmanId}
              onChange={(e) => setForm({ ...form, salesmanId: e.target.value })}
              className="ml-auto cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-700 shadow-sm outline-none focus:border-amber-500"
              title="Counter salesman"
            >
              <option value="">Counter: Self</option>
              {salesmen.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>

          {/* Meta strip â€” invoice no, date, source (value on top, label below) */}
          <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 border-b border-slate-100 bg-slate-50/40 sm:grid-cols-3 sm:divide-y-0">
            <div className="min-w-0 px-5 py-3">
              <p className="truncate font-mono text-sm font-bold text-amber-700">{form.invoiceNumber || 'â€”'}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">Invoice No</p>
            </div>
            <div className="min-w-0 px-5 py-3">
              <input
                type="date"
                value={form.saleDate}
                onChange={(e) => setForm({ ...form, saleDate: e.target.value })}
                className="w-full cursor-pointer rounded bg-transparent text-sm font-bold text-slate-800 outline-none"
              />
              <p className="mt-0.5 text-[11px] text-slate-400">Bill Date</p>
            </div>
            <div className="min-w-0 px-5 py-3">
              <p className="text-sm font-bold text-slate-800">{billSource === 'order' ? 'Sales Order' : 'Manual Order'}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">Bill Source</p>
            </div>
          </div>

          {/* Sales-order source â€” pick a confirmed order to prefill the bill */}
          {billSource === 'order' && (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-amber-50/40 px-5 py-3">
              <select
                value={selectedOrderId}
                onChange={(e) => handleSalesOrderPick(e.target.value)}
                className="min-w-[260px] flex-1 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/15"
              >
                <option value="">{loadingOrders ? 'Loading sales ordersâ€¦' : 'Select a sales order to loadâ€¦'}</option>
                {salesOrders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} Â· {o.customerName || 'â€”'} Â· {fmt(o.grandTotal)} ({o.status})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={loadSalesOrders}
                className="shrink-0 cursor-pointer rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-700 hover:bg-amber-100"
                title="Refresh sales orders"
              >
                {loadingOrders ? <FiLoader className="animate-spin" /> : 'Refresh'}
              </button>
              {selectedOrderId && (
                <p className="w-full text-[11px] text-slate-400">Customer + items copied from the order â€” you can still edit qty, rate or discount before saving.</p>
              )}
            </div>
          )}

          {/* Bill To â€” customer picker + GST details */}
          <div className="border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex shrink-0 items-center gap-2 text-sm font-bold text-slate-800">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600"><FiUser className="text-sm" /></span>
                Bill To
              </div>
              <div className="relative min-w-0 flex-1">
                <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={custQuery}
                  onChange={(e) => handleCustQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && filteredCustomers[0]) { e.preventDefault(); applyCustomer(filteredCustomers[0]); }
                    if (e.key === 'Escape') setCustOpen(false);
                  }}
                  onFocus={() => setCustOpen(true)}
                  onBlur={() => setTimeout(() => setCustOpen(false), 150)}
                  placeholder="Search customer by name or phone number..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-10 pr-9 text-sm font-medium text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
                />
                {form.customerId ? (
                  <button
                    type="button"
                    onClick={() => { handleCustomerChange(''); setCustQuery(''); }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    title="Back to Walk-In Customer"
                  >
                    <FiX className="text-sm" />
                  </button>
                ) : null}
                {custOpen && (
                  <div className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-xl border border-amber-200 bg-white shadow-xl">
                    {filteredCustomers.length === 0 ? (
                      <button
                        type="button"
                        onMouseDown={(e) => { e.preventDefault(); openNewCustomer(); }}
                        className="flex w-full cursor-pointer items-center gap-2 px-3.5 py-2.5 text-left text-sm font-semibold text-amber-700 hover:bg-amber-50"
                      >
                        <FiPlus /> {custQuery.trim() ? `"${custQuery.trim()}" not found â€” add new customer` : 'Add new customer'}
                      </button>
                    ) : (
                      filteredCustomers.map((c, i) => (
                        <button
                          key={c.id || i}
                          type="button"
                          onMouseDown={(e) => { e.preventDefault(); applyCustomer(c); }}
                          className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left text-sm transition hover:bg-amber-50"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-800">{c.customerName || c.companyName}</p>
                            <p className="truncate text-xs text-slate-500">{c.mobile || 'â€”'} Â· {c.state || c.city || 'â€”'}{c.customerType ? ` Â· ${c.customerType}` : ''}</p>
                          </div>
                          <FiUser className="shrink-0 text-amber-600" />
                        </button>
                      ))
                    )}
                    <div className="border-t border-slate-100 p-1.5">
                      <button
                        type="button"
                        onMouseDown={(e) => { e.preventDefault(); openNewCustomer(); }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-amber-700 hover:bg-amber-50"
                      >
                        <FiPlus /> Add Customer
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={openNewCustomer}
                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-100 px-3 py-2.5 text-xs font-bold text-amber-700 transition hover:bg-amber-200"
              >
                <FiPlus /> Add Customer
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <input
                value={form.customerMobile}
                onChange={(e) => setForm({ ...form, customerMobile: e.target.value })}
                placeholder="Mobile number"
                className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
              />
              <select
                value={normalizeState(form.customerState)}
                onChange={(e) => setForm({ ...form, customerState: e.target.value })}
                className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
                title="Place of supply (GST)"
              >
                <option value="">Supply state *</option>
                {GST_STATES.map((s) => <option key={s} value={normalizeState(s)}>{s}</option>)}
              </select>
              <input
                value={form.customerGstNumber}
                onChange={(e) => setForm({ ...form, customerGstNumber: e.target.value })}
                placeholder="GSTIN (for B2B bill)"
                className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 font-mono text-xs text-slate-800 outline-none transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
              />
            </div>
          </div>

                     {/* Scan-or-search - a USB scanner types here and hits Enter */}
           <div className="border-b border-slate-100 px-5 py-4">
             <div className="relative">
               <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
               <input
                 ref={barcodeRef}
                 value={barcode}
                 onChange={(e) => setBarcode(e.target.value)}
                 onKeyDown={handleScanOrSearch}
                 onFocus={() => setShowProductDropdown(true)}
                 onBlur={() => setTimeout(() => setShowProductDropdown(false), 200)}
                 placeholder="Scan barcode or type product name..."
                 className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-11 text-sm text-slate-800 outline-none placeholder:font-normal placeholder:text-slate-400 transition focus:border-amber-500 focus:bg-white focus:ring-2 focus:ring-amber-500/15"
                 autoFocus
               />
               {barcode && (
                 <button
                   type="button"
                   onClick={() => { setBarcode(''); setShowProductDropdown(false); barcodeRef.current?.focus(); }}
                   className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                 >
                   <FiX className="text-sm" />
                 </button>
               )}

 
              {/* Product dropdown - appears when typing or focusing */}
              {showDropdown && filteredProducts.length > 0 && (
                <div className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-xl border border-amber-200 bg-white shadow-xl">
                  <div className="max-h-56 overflow-y-auto">
                    {filteredProducts.map((p) => {
                      const stock = Number(p.currentStock ?? p.openingStock ?? 0);
                      const out = stock <= 0;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onMouseDown={(e) => { e.preventDefault(); addToCart(p); setBarcode(''); setShowProductDropdown(false); }}
                          disabled={out}
                          className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 py-2.5 text-left transition ${out ? 'opacity-40 cursor-not-allowed' : 'hover:bg-amber-50'}`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-slate-800 text-sm">{p.productName}</p>
                            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                              {p.sku && <span>SKU: {p.sku}</span>}
                              {p.hsnNumber && <span className="hidden sm:inline">HSN: {p.hsnNumber}</span>}
                              <span className="ml-auto">{p.unitName || 'pcs'}</span>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-bold text-slate-900 text-sm">{fmt(p.sellingPrice)}</p>
                            <p className={`text-[10px] ${out ? 'text-rose-500 font-semibold' : 'text-emerald-600'}`}>
                              {out ? 'Out of Stock' : `${stock} available`}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {filteredProducts.length >= 50 && (
                    <div className="border-t border-slate-100 px-3.5 py-2 text-center text-[10px] text-slate-400 font-medium">
                      Showing top 50 results Â· refine search for more
                    </div>
                  )}
                </div>
              )}
              {showDropdown && filteredProducts.length === 0 && barcode.trim() !== '' && (
                <div className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="px-3.5 py-4 text-center text-sm text-slate-400">
                    No products found. Try a different search.
                  </div>
                </div>
              )}
             </div>
           </div>

          {/* Categories (left) + bill table / catalogue (right) â€” side by side for fast counter billing */}
          <div className="grid grid-cols-1 gap-4 px-5 py-4 lg:grid-cols-[190px_minmax(0,1fr)]">
            <div className="min-w-0">
              <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Categories</p>
              <div className="flex flex-wrap gap-2 lg:flex-col lg:gap-1.5">
                <button
                  type="button"
                  onClick={() => { setBrowseAll(true); setCategoryFilter(''); }}
                  className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition lg:w-full lg:rounded-xl lg:px-3.5 lg:py-2.5 lg:text-left ${categoryFilter === '' ? 'bg-amber-500 text-white shadow-[0_2px_8px_rgba(245,158,11,0.35)]' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  All
                </button>
                {categories.map((c) => {
                  const count = categoryCounts[String(c.id)] || 0;
                  const active = categoryFilter === String(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { setBrowseAll(true); setCategoryFilter(String(c.id)); }}
                      className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition lg:w-full lg:rounded-xl lg:px-3.5 lg:py-2.5 lg:text-left ${active ? 'bg-amber-500 text-white shadow-[0_2px_8px_rgba(245,158,11,0.35)]' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                    >
                      {c.categoryName || c.category_name}{count ? ` (${count})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bill table / empty state / catalogue â€” right side */}
            <div className="min-w-0 lg:border-l lg:border-slate-100 lg:pl-4">
            {cart.length === 0 && !catalogActive ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/40 px-6 py-14 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-500">
                  <FiShoppingCart className="text-2xl" />
                </span>
                <p className="mt-4 text-base font-bold text-slate-700">No products added</p>
                <p className="mt-1 text-xs text-slate-400">Scan a barcode or add products to continue.</p>
                <div className="mt-4 h-1 w-14 rounded-full bg-amber-500/80" />
              </div>
            ) : (
              <>
                {cart.length > 0 && (
                  <div className="mb-4 overflow-hidden rounded-xl border border-slate-200">
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-3.5 py-2.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Bill items Â· {cart.length}</p>
                      <button onClick={() => setCart([])} className="cursor-pointer text-xs font-semibold text-red-500 hover:text-red-700">
                        Clear
                      </button>
                    </div>
                    <div className="max-h-72 overflow-auto">

          {/* (product catalogue renders after the bill table below) */}

                    {/* Bill lines â€” editable table */}
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 [&>th]:text-center">
                    <tr className="[&>th]:border-b [&>th]:border-slate-200 [&>th]:px-2.5 [&>th]:py-2">
                      <th className="w-8 text-center">Sl</th>
                      <th>Particulars</th>
                      <th className="w-16 text-center">Qty</th>
                      <th className="w-20 text-right">Rate â‚¹</th>
                      <th className="w-16 text-center">Disc %</th>
                      <th className="w-20 text-center">GST %</th>
                      <th className="w-24 text-right">Amount â‚¹</th>
                      <th className="w-10 text-center" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cart.map((row, idx) => {
                      const lineTotal = round2((Number(row.quantity) * Number(row.unitRate) * (1 - Number(row.discountPercent || 0) / 100)) * (1 + Number(row.taxPercent || 0) / 100));
                      return (
                        <tr key={`${row.productId}-${idx}`} className="align-top transition hover:bg-amber-50/40 [&>td]:border-b [&>td]:border-slate-100 [&>td]:px-2.5 [&>td]:py-2">
                          <td className="text-center font-bold text-slate-400">{idx + 1}</td>
                          <td>
                            <p className="font-semibold text-slate-800">{row.productName}</p>
                            {row.sku && <p className="font-mono text-[11px] text-slate-400">{row.sku}</p>}
                            {row.hsnNumber && <p className="font-mono text-[11px] text-slate-400">HSN: {row.hsnNumber}</p>}
                          </td>
                          <td className="text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button onClick={() => updateQty(idx, -1)} className="cursor-pointer rounded-md border border-slate-200 px-1 py-0.5 text-slate-600 hover:bg-slate-100"><FiMinus className="text-[10px]" /></button>
                              <span className="min-w-[28px] text-center text-sm font-bold text-slate-800">{row.quantity}</span>
                              <button onClick={() => updateQty(idx, 1)} className="cursor-pointer rounded-md border border-slate-200 px-1 py-0.5 text-slate-600 hover:bg-slate-100"><FiPlus className="text-[10px]" /></button>
                            </div>
                          </td>
                          <td className="text-right">
                            <input
                              type="number" min="0" step="0.01" value={row.unitRate}
                              onChange={(e) => updateRow(idx, 'unitRate', e.target.value)}
                              className="w-20 rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-right text-xs font-semibold outline-none focus:border-amber-500"
                              title="Selling rate"
                            />
                          </td>
                          <td className="text-center">
                            <input
                              type="number" min="0" max="100" step="0.01" value={row.discountPercent}
                              onChange={(e) => updateRow(idx, 'discountPercent', e.target.value)}
                              className="w-16 rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-center text-xs outline-none focus:border-amber-500"
                              title="Discount %"
                            />
                          </td>
                          <td className="text-center">
                            <select
                              value={row.taxPercent}
                              onChange={(e) => updateRow(idx, 'taxPercent', e.target.value)}
                              className="w-20 cursor-pointer rounded-lg border border-slate-200 bg-white px-1 py-1 text-center text-xs outline-none focus:border-amber-500"
                              title="GST %"
                            >
                              <option value={row.taxPercent}>{Number(row.taxPercent)}%</option>
                              {gstRates.map((g) => (
                                <option key={g.id} value={Number(g.gstPercent)}>{Number(g.gstPercent)}%</option>
                              ))}
                              {[0, 5, 12, 18, 28].filter((r) => !gstRates.some((g) => Number(g.gstPercent) === r)).map((r) => (
                                <option key={r} value={r}>{r}%</option>
                              ))}
                            </select>
                          </td>
                          <td className="text-right font-bold text-slate-900">{fmt(lineTotal)}</td>
                          <td className="text-center">
                            <button onClick={() => setCart((p) => p.filter((_, i) => i !== idx))} className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600" title="Remove item">
                              <FiTrash2 className="text-sm" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                    </div>
                  </div>
              )}

                {catalogActive && (
                  <div className="mt-4 grid max-h-[380px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-4">
                    {filteredProducts.length === 0 && (
                      <p className="col-span-full py-8 text-center text-sm text-slate-400">
                        {categoryFilter ? 'No products in this category match your search.' : 'No products found. Try another search or category.'}
                      </p>
                    )}
                    {filteredProducts.map((p) => {
                      const stock = Number(p.currentStock ?? p.openingStock ?? 0);
                      const out = stock <= 0;
                      return (
                        <button
                          key={p.id}
                          onClick={() => addToCart(p)}
                          disabled={out}
                          title={out ? 'Out of stock' : 'Click to add'}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-100 bg-white p-3 text-left transition ${out ? 'opacity-40' : 'hover:border-amber-400 hover:bg-amber-50/50'}`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">{p.productName}</p>
                            {p.sku && <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">{p.sku}</p>}
                          </div>
                          <p className="shrink-0 text-sm font-bold text-slate-900">{fmt(p.sellingPrice)}</p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
            </div>
          </div>
        </div>

        {/* Bill Summary â€” below the counter bill card: totals, payment method, tender, save actions */}
        <div className="overflow-hidden rounded-2xl border border-amber-200/60 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600"><FiShoppingCart className="text-sm" /></span>
              Bill Summary
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-500">{cart.length} item{cart.length === 1 ? '' : 's'}</span>
          </div>

          <div className="grid grid-cols-1 text-sm md:grid-cols-3">
            <div className="space-y-2.5 px-4 py-4">
            <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-semibold text-slate-800">{fmt(totals.subtotal)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Discount</span><span className="font-semibold text-red-600">âˆ’{fmt(totals.discount)}</span></div>
            {form.customerState && (totals.isSameState ? (
              <>
                <div className="flex justify-between text-slate-600"><span>CGST</span><span className="font-semibold text-slate-800">{fmt(totals.cgst)}</span></div>
                <div className="flex justify-between text-slate-600"><span>SGST</span><span className="font-semibold text-slate-800">{fmt(totals.sgst)}</span></div>
              </>
            ) : (
              <div className="flex justify-between text-slate-600"><span>IGST</span><span className="font-semibold text-slate-800">{fmt(totals.igst)}</span></div>
            ))}
            <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 px-4 py-3">
              <span className="text-sm font-black tracking-wide text-slate-800">TOTAL</span>
              <span className="text-lg font-black text-slate-900">{fmt(totals.grandTotal)}</span>
            </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 px-4 py-4 md:border-t-0 md:border-l">
              <p className="text-sm font-bold text-slate-800">Payment Method</p>
            <div className="grid grid-cols-2 gap-2">
              {SALE_PAYMENT_METHODS.map((m) => {
                const MethodIcon = PAYMENT_METHOD_ICONS[m] || FiDollarSign;
                const active = form.paymentMethod === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, paymentMethod: m }))}
                    className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-bold transition ${active ? 'border-amber-500 bg-amber-500 text-white shadow-[0_4px_12px_rgba(245,158,11,0.3)]' : 'border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:text-amber-700'}`}
                  >
                    <MethodIcon /> {m}
                  </button>
                );
              })}
            </div>

            {/* Full payment toggle */}
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5">
              <span className="text-xs font-bold text-slate-600">Full payment:</span>
              <button
                type="button"
                role="switch"
                aria-checked={form.paidFull}
                onClick={() => setForm((f) => ({ ...f, paidFull: !f.paidFull }))}
                className={`relative h-6 w-11 cursor-pointer rounded-full transition ${form.paidFull ? 'bg-amber-500' : 'bg-slate-300'}`}
              >
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${form.paidFull ? 'left-[22px]' : 'left-0.5'}`} />
              </button>
            </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 px-4 py-4 md:border-t-0 md:border-l">
            {/* Quick tender â€” one click sets a partial tender */}
            <div className="grid grid-cols-4 gap-1.5">
              {QUICK_TENDER.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, paidAmount: String(Math.min(amt, round2(totals.grandTotal))), paidFull: amt >= round2(totals.grandTotal) }))}
                  disabled={totals.grandTotal <= 0 || amt > totals.grandTotal}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white py-2 text-[11px] font-bold text-slate-600 transition hover:border-amber-400 hover:text-amber-700 disabled:opacity-40"
                >
                  â‚¹{amt}
                </button>
              ))}
            </div>

            {!form.paidFull && (
              <input
                type="number" min="0" step="0.01"
                value={form.paidAmount}
                onChange={(e) => setForm({ ...form, paidAmount: e.target.value })}
                placeholder={`Received â‚¹ (max ${fmt(totals.grandTotal)})`}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800 outline-none focus:border-amber-500"
              />
            )}

            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Balance / collect</span>
              <span className={`font-bold ${balance > 0 ? 'text-orange-600' : 'text-emerald-600'}`}>{fmt(balance)}</span>
            </div>

            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Bill note (delivery, site name...)"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-700 outline-none focus:border-amber-500"
            />
            </div>
          </div>

          {/* Save actions â€” full-width footer under the summary */}
          <div className="grid grid-cols-2 gap-2 border-t border-slate-100 px-4 py-4">
            <button
              onClick={() => handleSubmit(false)}
              disabled={submitting || cart.length === 0}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <FiSave /> Save only
            </button>
            <button
              onClick={() => handleSubmit(true)}
              disabled={submitting || cart.length === 0}
              className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-2.5 text-xs font-bold text-white shadow-[0_4px_14px_rgba(245,158,11,0.35)] transition hover:from-amber-600 hover:to-orange-600 disabled:opacity-50"
            >
              {submitting ? <FiLoader className="animate-spin" /> : <FiPrinter />} Save &amp; Print Â· {fmt(totals.grandTotal)}
            </button>
          </div>
        </div>
      </div>

      {/* (save actions live inside the Bill Summary card) */}

      {newCustOpen && (
        <NewCustomerModal
          shopState={shopState}
          existingName={presetCustName}
          existingMobile={presetCustMobile}
          onCancel={() => setNewCustOpen(false)}
          onCreated={handleNewCustomerCreated}
        />
      )}
    </div>
  );
}


