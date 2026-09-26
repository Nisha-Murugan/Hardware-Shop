// ============================================================================
// Inward > Purchase Order — create / edit form
// ----------------------------------------------------------------------------
// Flow analyzed from PurchaseOrderWizard.jsx + PurchaseOrderForm:
//  1. Supplier select → previous 5 orders load (read-only reference details)
//  2. Build item rows (product → defaults from Product master; unit from Unit
//     master; product tax rate; duplicate product merges into qty)
//  3. GST split CGST+SGST vs IGST via shopState vs supplier state
//  4. POST /purchase-orders (new) or PUT /purchase-orders/:id (edit, Draft/Sent)
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { FiPlus, FiTrash2, FiLoader, FiArrowLeft, FiEye, FiSearch, FiChevronDown } from 'react-icons/fi';
import { fetchSuppliers, fetchUnits, fetchBusinessSettings } from '../../../services/masterService';
import { fetchLatestProductOrder, fetchProducts } from '../../product/productService';
import { createPurchaseOrder, getPurchaseOrder, updatePurchaseOrder, latestOrdersBySupplier } from './purchaseOrderService';
import {
  blankPOItem, calcPOTotals, fmtINR, fromPODetail,
  productDefaults, productUnitId, supplierStateOf,
  taxRateSuffix, toCreatePayload, todayISO, validatePOItems,
} from './poHelpers';
import { toast } from '../../Toast';
import { statusStyle } from './poConstants';
import PreviousOrderPreview from './PreviousOrderPreview';

function SearchableSelect({
  value,
  options = [],
  onChange,
  getLabel,
  getSearchText = getLabel,
  getMeta,
  getOptionKey = (option) => option.id,
  placeholder = 'Select an option',
  searchPlaceholder = 'Search...',
  emptyMessage = 'No matching records found.',
  disabled = false,
  required = false,
  className = '',
  menuMinWidth = 240,
  menuMaxHeight = 240,
  menuRowHeight = 44,
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState(null);
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const selected = options.find((option) => String(getOptionKey(option)) === String(value));

  useEffect(() => {
    const handleOutsideClick = (event) => {
      const clickedInside = wrapperRef.current?.contains(event.target) || menuRef.current?.contains(event.target);
      if (!clickedInside) setOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredOptions = options
    .filter((option) => String(getSearchText(option) || '').toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 50);

  useEffect(() => {
    if (!open || !inputRef.current) return undefined;

    const updatePosition = () => {
      const rect = inputRef.current.getBoundingClientRect();
      const menuHeight = Math.min(menuMaxHeight, Math.max(72, filteredOptions.length * menuRowHeight + 12));
      const openAbove = window.innerHeight - rect.bottom - 12 < menuHeight && rect.top > menuHeight + 12;
      const width = Math.max(rect.width, menuMinWidth);
      const left = Math.min(Math.max(12, rect.left), Math.max(12, window.innerWidth - width - 12));
      setMenuPosition({
        top: openAbove ? rect.top - menuHeight - 4 : rect.bottom + 4,
        left,
        width,
        maxHeight: menuHeight,
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [filteredOptions.length, open, menuMaxHeight, menuMinWidth, menuRowHeight]);

  const chooseOption = (option) => {
    onChange(option);
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        ref={inputRef}
        type="text"
        required={required}
        disabled={disabled}
        value={open ? query : (selected ? getLabel(selected) : '')}
        placeholder={open ? searchPlaceholder : placeholder}
        onFocus={() => {
          setQuery('');
          setOpen(true);
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setOpen(false);
            setQuery('');
          }
          if (event.key === 'Enter' && open && filteredOptions[0]) {
            event.preventDefault();
            chooseOption(filteredOptions[0]);
          }
        }}
        aria-expanded={open}
        className="w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 pl-10 pr-10 text-sm text-slate-900 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 disabled:cursor-not-allowed disabled:bg-slate-100"
      />
      <FiChevronDown className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />

      {open && !disabled && menuPosition && createPortal(
        <div
          ref={menuRef}
          style={{
            top: menuPosition.top,
            left: menuPosition.left,
            width: menuPosition.width,
            maxHeight: menuPosition.maxHeight,
          }}
          className="fixed z-[60] overflow-y-auto rounded-xl border border-amber-200 bg-white p-1.5 shadow-xl"
        >
          {filteredOptions.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-slate-400">{emptyMessage}</p>
          ) : (
            filteredOptions.map((option) => (
              <button
                key={getOptionKey(option)}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseOption(option)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-amber-50"
              >
                <span className="min-w-0 truncate text-sm font-semibold text-slate-700">{getLabel(option)}</span>
                {getMeta && <span className="shrink-0 text-xs text-slate-400">{getMeta(option)}</span>}
              </button>
            ))
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}

function formatDate(value) {
  if (!value) return '—';
  const raw = String(value);
  const datePart = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = datePart
    ? new Date(Number(datePart[1]), Number(datePart[2]) - 1, Number(datePart[3]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function addDaysISO(value, days) {
  const source = String(value || todayISO()).slice(0, 10);
  const [year, month, day] = source.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function ProductOrderHint({ product, info, loading }) {
  if (!product) return null;

  const hasPurchaseActivity = Boolean(product.lastPurchaseDate) || Number(product.totalPurchased) > 0;
  const orderDate = info?.poDate || product.lastPurchaseDate;
  const receiptStatus = info?.receiptStatus || (hasPurchaseActivity ? 'Received' : 'Not Received');
  const receiptClass = receiptStatus === 'Received'
    ? 'bg-green-50 text-green-700'
    : receiptStatus === 'Partially Received'
      ? 'bg-amber-50 text-amber-700'
      : 'bg-slate-100 text-slate-600';
  const quantity = (value) => value === null || value === undefined || value === '' ? '—' : value;

  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Selected product history</p>
          <p className="mt-1 truncate text-sm font-bold text-slate-800">{product.productName}</p>
          {info?.poNumber && <p className="mt-0.5 font-mono text-xs text-slate-400">PO: {info.poNumber}</p>}
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${receiptClass}`}>
          {loading ? 'Checking receipt...' : receiptStatus}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg bg-white px-3 py-2">
          <p className="text-[11px] font-semibold text-slate-500">Last order date</p>
          <p className="mt-1 text-sm font-bold text-slate-800">{orderDate ? formatDate(orderDate) : 'No previous order'}</p>
        </div>
        <div className="rounded-lg bg-white px-3 py-2">
          <p className="text-[11px] font-semibold text-slate-500">Ordered quantity</p>
          <p className="mt-1 text-sm font-bold text-slate-800">{loading ? '—' : quantity(info?.orderedQuantity)}</p>
        </div>
        <div className="rounded-lg bg-white px-3 py-2">
          <p className="text-[11px] font-semibold text-slate-500">Received quantity</p>
          <p className="mt-1 text-sm font-bold text-green-700">{loading ? '—' : quantity(info?.receivedQuantity)}</p>
        </div>
        <div className="rounded-lg bg-white px-3 py-2">
          <p className="text-[11px] font-semibold text-slate-500">Pending quantity</p>
          <p className="mt-1 text-sm font-bold text-amber-700">{loading ? '—' : quantity(info?.pendingQuantity)}</p>
        </div>
      </div>
    </div>
  );
}

export default function PurchaseOrderForm({ mode }) {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = mode === 'edit' || Boolean(id && window.location.pathname.endsWith('/edit'));

  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [productOrderInfo, setProductOrderInfo] = useState({});
  const [loadingProductOrderInfo, setLoadingProductOrderInfo] = useState({});
  const [units, setUnits] = useState([]);
  const [shopState, setShopState] = useState('Tamil Nadu');
  const [previousOrders, setPreviousOrders] = useState([]);
  const [previousOrderDetail, setPreviousOrderDetail] = useState(null);
  const [loadingPreviousDetail, setLoadingPreviousDetail] = useState(false);
  const [loadingPrev, setLoadingPrev] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [head, setHead] = useState({
    poDate: todayISO(),
    supplierId: '',
    expectedDeliveryDate: addDaysISO(todayISO(), 2),
    notes: '',
    transportCharge: 0,
    otherCharges: 0,
  });
  const [items, setItems] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const expectedDeliveryEditedRef = useRef(false);

  // Masters — same sources as existing module (never hardcoded).
  useEffect(() => {
    Promise.all([
      fetchSuppliers(),
      fetchProducts(),
      fetchUnits(),
      fetchBusinessSettings().catch(() => null),
    ])
      .then(([s, p, u, settings]) => {
        setSuppliers(Array.isArray(s) ? s : []);
        setProducts(Array.isArray(p) ? p : []);
        setUnits(Array.isArray(u) ? u.filter((x) => !x.status || x.status === 'Active') : []);
        if (settings?.shopState) setShopState(settings.shopState);
      })
      .catch(() => setError('Failed to load masters'));
  }, []);

  // Edit mode: load PO detail into the form.
  useEffect(() => {
    if (!isEdit || !id) return;
    setLoading(true);
    getPurchaseOrder(id)
      .then((po) => {
        const mapped = fromPODetail(po);
        expectedDeliveryEditedRef.current = true;
        setHead((h) => ({
          ...h,
          poDate: mapped.poDate,
          supplierId: mapped.supplierId,
          expectedDeliveryDate: mapped.expectedDeliveryDate || addDaysISO(mapped.poDate, 2),
          notes: mapped.notes,
        }));
        setItems(mapped.items);
        setSelectedProductId(mapped.items[0]?.productId ? String(mapped.items[0].productId) : '');
      })
      .catch(() => setError('Failed to load purchase order'))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  // Supplier → previous 5 orders (reference panel, same as wizard).
  useEffect(() => {
    setPreviousOrderDetail(null);
    if (!head.supplierId) {
      setPreviousOrders([]);
      setLoadingPrev(false);
      return;
    }
    setLoadingPrev(true);
    latestOrdersBySupplier(head.supplierId, 5)
      .then(setPreviousOrders)
      .catch(() => {})
      .finally(() => setLoadingPrev(false));
  }, [head.supplierId]);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => String(s.id) === String(head.supplierId)) || null,
    [suppliers, head.supplierId]
  );
  const supplierState = useMemo(() => supplierStateOf(selectedSupplier), [selectedSupplier]);
  const totals = useMemo(
    () => calcPOTotals(items, shopState, supplierState, head),
    [items, shopState, supplierState, head]
  );
  const suffix = useMemo(() => taxRateSuffix(items), [items]);
  const activeHistoryItem = items.find((item) => String(item.productId) === String(selectedProductId))
    || [...items].reverse().find((item) => item.productId)
    || null;
  const activeHistoryProduct = activeHistoryItem
    ? products.find((product) => String(product.id) === String(activeHistoryItem.productId))
    : null;

  const setH = (k, v) => {
    setHead((h) => {
      if (k === 'poDate' && !expectedDeliveryEditedRef.current) {
        return { ...h, poDate: v, expectedDeliveryDate: addDaysISO(v, 2) };
      }
      return { ...h, [k]: v };
    });
  };

  const addRow = () => setItems((prev) => [...prev, blankPOItem()]);

  const loadProductOrderInfo = async (productId) => {
    if (!productId) return;
    const key = String(productId);
    if (productOrderInfo[key] || loadingProductOrderInfo[key]) return;

    setLoadingProductOrderInfo((current) => ({ ...current, [key]: true }));
    try {
      const info = await fetchLatestProductOrder(productId);
      setProductOrderInfo((current) => ({ ...current, [key]: info }));
    } catch {
      setProductOrderInfo((current) => ({
        ...current,
        [key]: { hasOrder: false, receiptStatus: 'Not Received' },
      }));
    } finally {
      setLoadingProductOrderInfo((current) => ({ ...current, [key]: false }));
    }
  };

  const pickProduct = (idx, productId) => {
    if (productId) {
      setSelectedProductId(String(productId));
      loadProductOrderInfo(productId);
    }
    setItems((prev) => {
      // Duplicate-product merge: increment the other row instead of duplicating.
      if (productId) {
        const dup = prev.findIndex((it, i) => i !== idx && String(it.productId) === String(productId));
        if (dup !== -1) {
          return prev
            .map((it, i) =>
              i === dup ? { ...it, quantity: Number(it.quantity || 0) + Number(prev[idx].quantity || 1) } : it
            )
            .filter((_, i) => i !== idx);
        }
      }
      const next = [...prev];
      const d = productDefaults(products, productId);
      next[idx] = {
        ...next[idx],
        productId,
        unitId: productUnitId(products, productId),
        purchaseRate: d.purchaseRate,
        taxPercent: d.taxPercent,
        hsnNumber: d.hsnNumber,
        discountPercent: d.discountPercent,
        sizeCapacity: d.sizeCapacity,
      };
      return next;
    });
  };

  const setCell = (idx, field, value) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));

  const removeItem = (idx) => {
    const removed = items[idx];
    const next = items.filter((_, index) => index !== idx);
    setItems(next);

    if (removed && String(removed.productId) === String(selectedProductId)) {
      const replacement = next.find((item) => item.productId);
      setSelectedProductId(replacement ? String(replacement.productId) : '');
    }
  };

  const openPreviousOrder = async (orderId) => {
    setPreviousOrderDetail(null);
    setLoadingPreviousDetail(true);
    try {
      const detail = await getPurchaseOrder(orderId);
      setPreviousOrderDetail(detail);
    } catch {
      toast.error('Failed to load previous order details');
    } finally {
      setLoadingPreviousDetail(false);
    }
  };

  const closePreviousOrder = () => {
    if (loadingPreviousDetail) return;
    setPreviousOrderDetail(null);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!head.supplierId) {
      setError('Supplier is required');
      return;
    }
    const itemError = validatePOItems(items);
    if (itemError) {
      setError(itemError);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = toCreatePayload({ ...head, items });
      if (isEdit) {
        await updatePurchaseOrder(id, payload);
        toast.success('Purchase Order updated');
      } else {
        await createPurchaseOrder(payload);
        toast.success('Purchase Order created');
      }
      navigate('/inward/purchase-orders');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save purchase order';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
        <FiLoader className="animate-spin" /> Loading purchase order...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => navigate('/inward/purchase-orders')}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
      >
        <FiArrowLeft className="text-base" /> Back to Purchase Orders
      </button>

      {error && <div className="animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">{error}</div>}

      <form onSubmit={onSubmit} className="space-y-6">
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">PO Date *</label>
            <input type="date" value={head.poDate} onChange={(e) => setH('poDate', e.target.value)} required
              className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Supplier *</label>
            <SearchableSelect
              value={head.supplierId}
              options={suppliers}
              onChange={(supplier) => setH('supplierId', String(supplier.id))}
              getLabel={(supplier) => supplier.supplierName}
              getSearchText={(supplier) => [supplier.supplierName, supplier.supplierCode, supplier.gstNumber, supplier.city].filter(Boolean).join(' ')}
              getMeta={(supplier) => supplier.gstNumber ? `GST ${supplier.gstNumber}` : ''}
              placeholder="Search supplier..."
              searchPlaceholder="Search by supplier name, code or GST..."
              emptyMessage="No suppliers found."
              menuMinWidth={320}
              menuMaxHeight={260}
              menuRowHeight={48}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Expected Delivery</label>
            <input type="date" value={head.expectedDeliveryDate}
              onChange={(e) => {
                expectedDeliveryEditedRef.current = true;
                setH('expectedDeliveryDate', e.target.value);
              }}
              className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
            <p className="mt-1 text-[11px] text-slate-400">Defaults to 2 days after the PO date. You can edit it.</p>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <input type="text" value={head.notes} onChange={(e) => setH('notes', e.target.value)}
              placeholder="Optional" className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
          </div>
        </div>

        {head.supplierId && !isEdit && (
          <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold tracking-wide text-slate-900">Previous Orders</h3>
                <p className="mt-1 text-xs text-slate-500">Select an order to view its products and receipt status. This will not change the products below.</p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{previousOrders.length} orders</span>
            </div>
            {loadingPrev ? (
              <p className="flex items-center gap-2 text-sm text-slate-500"><FiLoader className="animate-spin" /> Loading previous orders...</p>
            ) : previousOrders.length === 0 ? (
              <p className="text-sm text-slate-400">No previous orders for this supplier.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
                {previousOrders.map((order) => (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => openPreviousOrder(order.id)}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition hover:border-amber-300 hover:bg-amber-50/50"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-bold text-slate-800">{order.poNumber}</p>
                      <p className="mt-1 text-xs text-slate-500">{formatDate(order.poDate)} · {order.itemCount ?? 0} items</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyle(order.status)}`}>{order.status || '—'}</span>
                      <FiEye className="text-amber-600" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-bold text-slate-800">
              Products{' '}
              {items.length > 0 && (
                <span className="ml-1 inline-flex min-w-[24px] items-center justify-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">
                  {items.length}
                </span>
              )}
            </h3>
            <button type="button" onClick={addRow}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-600 hover:bg-amber-100">
              <FiPlus /> Add Product
            </button>
          </div>

          {items.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-slate-200 py-8 text-center text-sm text-slate-400">
              No products yet. Click “Add Product” to start.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[1000px] text-center text-sm">
                <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Product</th>
                    <th className="px-3 py-2.5">Unit</th>
                    <th className="px-3 py-2.5">Rate</th>
                    <th className="px-3 py-2.5">Disc %</th>
                    <th className="px-3 py-2.5">Tax %</th>
                    <th className="px-3 py-2.5">Qty</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-amber-50/30">
                      <td className="px-3 py-2 text-center align-middle font-bold text-slate-500">{idx + 1}</td>
                      <td className="min-w-[280px] px-3 py-2 align-middle">
                        <SearchableSelect
                          value={item.productId}
                          options={products}
                          onChange={(product) => pickProduct(idx, product.id)}
                          getLabel={(product) => product.productName}
                          getSearchText={(product) => [product.productName, product.sku, product.hsnNumber, product.brandName, product.categoryName].filter(Boolean).join(' ')}
                          getMeta={(product) => product.sku ? `SKU: ${product.sku}` : ''}
                          placeholder="Search product..."
                          searchPlaceholder="Search product name, SKU or HSN..."
                          emptyMessage="No products found."
                          className="min-w-[260px]"
                        />
                      </td>
                      <td className="px-3 py-2 text-center align-middle text-xs text-slate-600">
                        {(() => {
                          const unit = units.find((option) => String(option.id) === String(item.unitId));
                          return unit ? (unit.unitName || unit.unit_name || '—') : (item.unitId ? `Unit #${item.unitId}` : '—');
                        })()}
                      </td>
                      <td className="px-3 py-2 align-middle">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.purchaseRate ?? 0}
                          onChange={(e) => setCell(idx, 'purchaseRate', e.target.value)}
                          aria-label={`Rate for item ${idx + 1}`}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-center text-xs text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10"
                        />
                      </td>
                      <td className="px-3 py-2 align-middle">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={item.discountPercent ?? 0}
                          onChange={(e) => setCell(idx, 'discountPercent', e.target.value)}
                          aria-label={`Discount percent for item ${idx + 1}`}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-center text-xs text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10"
                        />
                      </td>
                      <td className="px-3 py-2 text-center align-middle text-xs font-semibold text-slate-700">
                        {item.taxPercent === '' || item.taxPercent === null || item.taxPercent === undefined ? '—' : `${item.taxPercent}%`}
                      </td>
                      <td className="px-3 py-2 align-middle">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={item.quantity}
                          onChange={(e) => setCell(idx, 'quantity', e.target.value)}
                          aria-label={`Quantity for item ${idx + 1}`}
                          className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-center text-xs text-slate-800 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10"
                        />
                      </td>
                      <td className="px-2 py-2 text-center align-middle">
                        <button type="button" onClick={() => removeItem(idx)}
                          className="cursor-pointer text-red-400 hover:text-red-600"><FiTrash2 /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={`mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(300px,0.8fr)_minmax(380px,1.2fr)] xl:items-start ${items.length === 0 ? 'hidden' : ''}`}>
          {items.length > 0 && (
            <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="mb-3">
              <h3 className="text-base font-bold tracking-wide text-slate-900">Selected Product History</h3>
              <p className="mt-1 text-xs text-slate-500">Latest order date and receipt progress for the products in this order.</p>
            </div>
            {activeHistoryProduct ? (
              <ProductOrderHint
                product={activeHistoryProduct}
                info={productOrderInfo[String(activeHistoryProduct.id)]}
                loading={Boolean(loadingProductOrderInfo[String(activeHistoryProduct.id)])}
              />
            ) : (
              <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">Select a product to view its order history.</p>
            )}
          </section>
        )}


        {items.length > 0 && (
          <div className="flex justify-end">
            <div className="w-full max-w-md space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex justify-between text-sm text-slate-600"><span>Sub Total</span><span>{fmtINR(totals.subTotal)}</span></div>
              <div className="flex justify-between text-sm text-slate-600"><span>Discount</span><span className="text-red-500">-{fmtINR(totals.discountAmount)}</span></div>
              {!supplierState ? (
                <div className="flex justify-between text-sm text-slate-600"><span>GST</span><span>{fmtINR(totals.taxAmount)}</span></div>
              ) : totals.isSameState ? (
                <>
                  <div className="flex justify-between text-sm text-slate-600"><span>CGST{suffix.cgst}</span><span>{fmtINR(totals.cgst)}</span></div>
                  <div className="flex justify-between text-sm text-slate-600"><span>SGST{suffix.cgst}</span><span>{fmtINR(totals.sgst)}</span></div>
                </>
              ) : (
                <div className="flex justify-between text-sm text-slate-600"><span>IGST{suffix.igst}</span><span>{fmtINR(totals.igst)}</span></div>
              )}
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Transport</span>
                <input type="number" min="0" step="0.01" value={head.transportCharge}
                  onChange={(e) => setH('transportCharge', e.target.value)}
                  className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-right text-xs outline-none focus:border-amber-500" />
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Other Charges</span>
                <input type="number" min="0" step="0.01" value={head.otherCharges}
                  onChange={(e) => setH('otherCharges', e.target.value)}
                  className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-right text-xs outline-none focus:border-amber-500" />
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-800">
                <span>Grand Total</span><span>{fmtINR(totals.grandTotal)}</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Shop: {shopState}. {!supplierState ? 'Supplier state not set — combined GST shown.' : totals.isSameState ? 'Same state: CGST + SGST.' : 'Different state: IGST.'}
              </p>
            </div>
          </div>
        )}
        </div>

        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => navigate('/inward/purchase-orders')}
            className="cursor-pointer rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">
            Cancel
          </button>
          <button type="submit" disabled={submitting}
            className="cursor-pointer rounded-xl bg-amber-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] hover:bg-amber-700 disabled:opacity-50">
            {submitting ? 'Saving...' : isEdit ? 'Update PO' : 'Create PO'}
          </button>
        </div>
      </form>
      <PreviousOrderPreview
        detail={previousOrderDetail}
        loading={loadingPreviousDetail}
        onClose={closePreviousOrder}
      />
    </div>
  );
}
