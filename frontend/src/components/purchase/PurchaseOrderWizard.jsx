import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  FiPlus, FiX, FiLoader, FiSearch, FiPackage, FiArrowLeft, FiChevronDown,
  FiCheckCircle, FiChevronRight, FiTrash2, FiDollarSign
} from 'react-icons/fi';
import {
  fetchSuppliers, fetchUnits, fetchGstRates, fetchBusinessSettings
} from '../../services/masterService';
import { createPurchaseOrder } from '../../services/purchaseService';
// Previous-orders reference now comes from the Inward > Purchase Order module
// (same backend data, module's own service). Nothing else in this file changed.
import {
  latestOrdersBySupplier as fetchLatestOrdersBySupplier,
  getPurchaseOrder as fetchPurchaseOrder,
} from '../inward/purchase-order/purchaseOrderService';
import { fetchProducts } from '../product/productService';
import { toast } from '../Toast';
import { calculateGST, round2, resolveSupplyState } from '../../utils/gstCalculator';

function ProductSearchSelect({ value, products, onSelect }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const selected = products.find((product) => String(product.id) === String(value));

  useEffect(() => {
    const handleOutsideClick = (event) => {
      const clickedInside = inputRef.current?.parentElement?.contains(event.target) || menuRef.current?.contains(event.target);
      if (!clickedInside) setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filtered = products
    .filter((product) => [product.productName, product.sku, product.hsnNumber, product.brandName, product.categoryName]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()))
    .slice(0, 50);

  useEffect(() => {
    if (!open || !inputRef.current) return undefined;
    const updatePosition = () => {
      const rect = inputRef.current.getBoundingClientRect();
      const menuHeight = Math.min(240, Math.max(72, filtered.length * 44 + 12));
      const openAbove = window.innerHeight - rect.bottom - 12 < menuHeight && rect.top > menuHeight + 12;
      const width = Math.max(rect.width, 240);
      const left = Math.min(Math.max(12, rect.left), Math.max(12, window.innerWidth - width - 12));
      setMenuPosition({ top: openAbove ? rect.top - menuHeight - 4 : rect.bottom + 4, left, width, maxHeight: menuHeight });
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [filtered.length, open]);

  const choose = (product) => {
    onSelect(product);
    setQuery('');
    setOpen(false);
  };

  return (
    <div className="relative">
      <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        ref={inputRef}
        type="text"
        value={open ? query : (selected?.productName || '')}
        placeholder="Search product..."
        onFocus={() => { setQuery(''); setOpen(true); }}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') { setOpen(false); setQuery(''); }
          if (event.key === 'Enter' && open && filtered[0]) { event.preventDefault(); choose(filtered[0]); }
        }}
        className="w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-2 pl-9 pr-8 text-xs text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/10"
      />
      <FiChevronDown className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      {open && menuPosition && createPortal(
        <div ref={menuRef} style={{ top: menuPosition.top, left: menuPosition.left, width: menuPosition.width, maxHeight: menuPosition.maxHeight }} className="fixed z-[60] overflow-y-auto rounded-xl border border-amber-200 bg-white p-1.5 shadow-xl">
          {filtered.length === 0 ? <p className="px-3 py-4 text-center text-xs text-slate-400">No products found.</p> : filtered.map((product) => (
            <button key={product.id} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => choose(product)} className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition hover:bg-amber-50">
              <span className="min-w-0 truncate text-xs font-semibold text-slate-700">{product.productName}</span>
              {product.sku && <span className="shrink-0 text-[10px] text-slate-400">SKU: {product.sku}</span>}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

function SupplierSearchSelect({ value, suppliers, onSelect, disabled = false }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState(null);
  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const selected = suppliers.find((supplier) => String(supplier.id) === String(value));

  useEffect(() => {
    const handleOutsideClick = (event) => {
      const clickedInside = wrapperRef.current?.contains(event.target) || menuRef.current?.contains(event.target);
      if (!clickedInside) setOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filtered = suppliers
    .filter((supplier) => [
      supplier.supplierName,
      supplier.contactPerson,
      supplier.phone,
      supplier.gstNumber,
      supplier.city,
      supplier.state,
    ].filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .slice(0, 50);

  useEffect(() => {
    if (!open || !inputRef.current) return undefined;
    const updatePosition = () => {
      const rect = inputRef.current.getBoundingClientRect();
      const menuHeight = Math.min(260, Math.max(72, filtered.length * 48 + 12));
      const openAbove = window.innerHeight - rect.bottom - 12 < menuHeight && rect.top > menuHeight + 12;
      const width = Math.max(rect.width, 320);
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
  }, [filtered.length, open]);

  const choose = (supplier) => {
    onSelect(supplier);
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        ref={inputRef}
        type="text"
        disabled={disabled}
        value={open ? query : (selected?.supplierName || '')}
        placeholder="Search supplier..."
        onFocus={() => { if (!disabled) { setQuery(''); setOpen(true); } }}
        onChange={(event) => { setQuery(event.target.value); setOpen(true); }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') { setOpen(false); setQuery(''); }
          if (event.key === 'Enter' && open && filtered[0]) { event.preventDefault(); choose(filtered[0]); }
        }}
        aria-label="Search supplier"
        aria-expanded={open}
        className="w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 pl-10 pr-10 text-sm text-slate-900 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 disabled:cursor-not-allowed disabled:bg-slate-100"
      />
      <FiChevronDown className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      {open && !disabled && menuPosition && createPortal(
        <div
          ref={menuRef}
          style={{ top: menuPosition.top, left: menuPosition.left, width: menuPosition.width, maxHeight: menuPosition.maxHeight }}
          className="fixed z-[60] overflow-y-auto rounded-xl border border-amber-200 bg-white p-1.5 shadow-xl"
        >
          {filtered.length === 0 ? (
            <p className="px-3 py-4 text-center text-xs text-slate-400">No suppliers found.</p>
          ) : filtered.map((supplier) => (
            <button
              key={supplier.id}
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(supplier)}
              className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-amber-50"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-slate-700">{supplier.supplierName}</span>
                {[supplier.contactPerson, supplier.city].filter(Boolean).length > 0 && (
                  <span className="mt-0.5 block truncate text-[11px] text-slate-400">
                    {[supplier.contactPerson, supplier.city].filter(Boolean).join(' · ')}
                  </span>
                )}
              </span>
              {supplier.gstNumber && <span className="shrink-0 text-[10px] text-slate-400">GST {supplier.gstNumber}</span>}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
}

export default function PurchaseOrderWizard() {
  const navigate = useNavigate();
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [units, setUnits] = useState([]);
  const [supplierId, setSupplierId] = useState('');
  const [previousOrders, setPreviousOrders] = useState([]);
  const [orderItems, setOrderItems] = useState([]);
  const [loadingSuppliers, setLoadingSuppliers] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingUnits, setLoadingUnits] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [transportCharge, setTransportCharge] = useState(0);
  const [otherCharges, setOtherCharges] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [gstRates, setGstRates] = useState([]);
  const [shopState, setShopState] = useState('Tamil Nadu');

  const getProductDefaults = (productId) => {
    const prod = products.find(p => String(p.id) === String(productId));
    if (!prod) return { productName: '', unitId: '', purchaseRate: 0, taxPercent: '', hsnNumber: '', discountPercent: 0, sizeCapacity: '' };
    return {
      productName: prod.productName || '',
      unitId: getProductUnitId(productId),
      purchaseRate: prod.purchasePrice || 0,
      taxPercent: prod.taxPercent ?? '',
      hsnNumber: prod.hsnNumber || '',
      discountPercent: prod.discountPercent || 0,
      sizeCapacity: prod.sizeCapacity || '',
    };
  };

  useEffect(() => {
    Promise.all([fetchSuppliers(), fetchProducts(), fetchUnits(), fetchGstRates(), fetchBusinessSettings().catch(() => null)])
      .then(([s, p, u, g, settings]) => {
        setSuppliers(s);
        setProducts(p);
        setUnits(Array.isArray(u) ? u.filter(x => !x.status || x.status === 'Active') : []);
        setGstRates(Array.isArray(g) ? g : []);
        if (settings?.shopState) setShopState(settings.shopState);
      })
      .catch(() => {})
      .finally(() => {
        setLoadingSuppliers(false);
        setLoadingUnits(false);
      });
  }, []);

  useEffect(() => {
    if (!supplierId) {
      setPreviousOrders([]);
      return;
    }
    setLoadingOrders(true);
    fetchLatestOrdersBySupplier(supplierId, 5)
      .then(setPreviousOrders)
      .catch(() => setNotice('Failed to fetch purchase orders'))
      .finally(() => setLoadingOrders(false));
  }, [supplierId]);

  // Orders already bulk-loaded into Purchase Products (prevents double-add on re-click).
  const bulkAddedRef = useRef(new Set());

  const handleSelectOrder = async (order) => {
    try {
      const detail = await fetchPurchaseOrder(order.id);
      // Clicking the order loads ALL its products into Purchase Products (once per order).
      if (!bulkAddedRef.current.has(order.id)) {
        bulkAddedRef.current.add(order.id);
        (detail.items || []).forEach((item) => addProductFromPrevious(item));
        setNotice(`All ${(detail.items || []).length} product(s) from ${order.poNumber} added to purchase`);
      } else {
        setNotice(`Products from ${order.poNumber} are already in purchase`);
      }
    } catch {
      setNotice('Failed to load order details');
    }
  };

  const getUnitLabel = (unitId) => {
    const u = units.find(x => String(x.id) === String(unitId));
    return u ? (u.unitName || u.unit_name || '') : '';
  };

  const getProductUnitId = (productId) => {
    const prod = products.find(p => String(p.id) === String(productId));
    const pid = prod?.unitId ?? prod?.unit_id ?? '';
    // Keep the product's own unit even if it is inactive, so existing data is not lost
    if (pid && !units.some(x => String(x.id) === String(pid))) {
      return pid;
    }
    return pid || '';
  };

  const addProductFromPrevious = (item) => {
    // Allow adding MULTIPLE products: if already in the list, increment qty
    // instead of blocking.
    const existing = orderItems.find((i) => String(i.productId) === String(item.productId));
    const defaults = getProductDefaults(item.productId);
    if (existing) {
      setOrderItems((prev) => prev.map((i) =>
        String(i.productId) === String(item.productId)
          ? { ...i, quantity: Number(i.quantity || 0) + Number(item.quantity || 1) }
          : i
      ));
      setNotice(`Quantity increased for ${item.productName || 'product'} (${Number(existing.quantity || 0) + Number(item.quantity || 1)})`);
      return;
    }
setOrderItems((prev) => [
      ...prev,
      {
        productId: item['productId'],
        productName: item.productName,
        quantity: item.quantity || 1,
        unitId: item.unitId || getProductUnitId(item.productId),
        sizeCapacity: item.sizeCapacity || defaults.sizeCapacity || '',
        purchaseRate: item.purchaseRate || defaults.purchaseRate,
        taxPercent: item.taxPercent ?? item.gstPercent ?? defaults.taxPercent ?? '',
        hsnNumber: item.hsnNumber || defaults.hsnNumber || '',
        discountPercent: item.discountPercent || defaults.discountPercent,
      },
    ]);
    setNotice('Product added to order');
  };

  const addEmptyProductRow = () => {
    setOrderItems((prev) => [
      ...prev,
      {
        productId: '',
        productName: '',
        quantity: 1,
        unitId: '',
        sizeCapacity: '',
        purchaseRate: 0,
        taxPercent: '',
        hsnNumber: '',
        discountPercent: 0,
      },
    ]);
    setNotice('Select a product from the table');
  };

  const removeItem = (idx) => {
    setOrderItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateItem = (idx, field, value) => {
    setOrderItems((prev) => {
      const items = [...prev];
      items[idx] = { ...items[idx], [field]: value };
      if (field === 'productId') {
        const defaults = getProductDefaults(value);
        items[idx] = { ...items[idx], ...defaults };
      }
      return items;
    });
  };

  // Supplier's place of business decides CGST+SGST (same state) vs IGST (other state).
  const selectedSupplier = useMemo(
    () => suppliers.find((s) => String(s.id) === String(supplierId)) || null,
    [suppliers, supplierId]
  );
  const supplierState = useMemo(
    () => resolveSupplyState(selectedSupplier?.state, selectedSupplier?.address, selectedSupplier?.gstNumber),
    [selectedSupplier]
  );

  const calcTotals = () => {
    const gst = calculateGST(
      orderItems.map((item) => ({
        quantity: Number(item.quantity) || 0,
        unitRate: Number(item.purchaseRate || 0),
        discountPercent: Number(item.discountPercent) || 0,
        taxPercent: Number(item.taxPercent || 0),
      })),
      0,
      shopState,
      supplierState
    );
    const sub = round2(orderItems.reduce(
      (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.purchaseRate) || 0), 0
    ));
    const disc = round2(orderItems.reduce(
      (sum, item) => sum + ((Number(item.quantity) || 0) * (Number(item.purchaseRate) || 0) * (Number(item.discountPercent) || 0)) / 100, 0
    ));
    const grand = round2(gst.taxableAmount + gst.totalTax + Number(transportCharge || 0) + Number(otherCharges || 0));
    return {
      subTotal: sub,
      discountAmount: disc,
      taxAmount: gst.totalTax,
      cgst: gst.cgst,
      sgst: gst.sgst,
      igst: gst.igst,
      isSameState: gst.isSameState,
      grandTotal: grand,
    };
  };

  // Single distinct GST rate across items → show "@ x%" on the tax rows.
  const activeTaxRates = [...new Set(orderItems.map((i) => Number(i.taxPercent || 0)).filter((r) => r > 0))];
  const cgstRateSuffix = activeTaxRates.length === 1 ? ` @ ${round2(activeTaxRates[0] / 2)}%` : '';
  const igstRateSuffix = activeTaxRates.length === 1 ? ` @ ${activeTaxRates[0]}%` : '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!supplierId) { setError('Select a supplier'); return; }
    if (orderItems.length === 0) { setError('Add at least one product'); return; }
    for (const item of orderItems) {
      if (!item.productId || !item.quantity || item.quantity <= 0) {
        setError('Each item needs a valid product and quantity > 0');
        return;
      }
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        poDate: new Date().toISOString().split('T')[0],
        supplierId: Number(supplierId),
        transportCharge: Number(transportCharge || 0),
        otherCharges: Number(otherCharges || 0),
        paymentMethod: paymentMethod || '',
        items: orderItems.map((i) => ({
          productId: Number(i.productId),
          quantity: Number(i.quantity),
          unitId: i.unitId ? Number(i.unitId) : null,
          purchaseRate: Number(i.purchaseRate || 0),
          gstPercent: Number(i.gstPercent || 0),
          taxPercent: i.taxPercent === '' || i.taxPercent === null || i.taxPercent === undefined ? null : Number(i.taxPercent),
          hsnNumber: i.hsnNumber ? String(i.hsnNumber).trim() : '',
          discountPercent: Number(i.discountPercent || 0),
        })),
      };
      await createPurchaseOrder(payload);
      setNotice('Item purchased successfully — stock updated');
      toast.success('Item purchased successfully — stock updated');
      setTimeout(() => navigate('/purchases/orders'), 800);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to create purchase';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/purchases/orders')}
          className="flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
        >
          <FiArrowLeft className="text-base" /> Back to Purchase Orders
        </button>
      </div>

      {error && (
        <div className="animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">{error}</div>
      )}
      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <span>{notice}</span>
          <button className="cursor-pointer text-amber-400 hover:text-amber-600" onClick={() => setNotice('')}><FiX /></button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-100">
          <h3 className="mb-4 border-b border-slate-100 pb-2 text-base font-bold tracking-wide text-black sm:text-lg">Purchase Order Information</h3>
          {loadingSuppliers ? (
            <div className="flex items-center gap-2 text-slate-500"><FiLoader className="animate-spin" /> Loading suppliers...</div>
          ) : (
            <div className="space-y-4">
              <SupplierSearchSelect
                value={supplierId}
                suppliers={suppliers}
                onSelect={(supplier) => {
                  setSupplierId(String(supplier.id));
                  setOrderItems([]);
                  bulkAddedRef.current.clear();
                }}
              />

              {selectedSupplier && (
                <div className="rounded-xl border border-amber-100 bg-amber-50/40 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 pb-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">Selected Supplier</p>
                      <p className="mt-0.5 text-base font-bold text-slate-800">{selectedSupplier.supplierName}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${selectedSupplier.supplierStatus === 'Inactive' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'}`}>
                      {selectedSupplier.supplierStatus || 'Active'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                    <div className="rounded-lg bg-white px-3 py-2.5">
                      <p className="text-xs font-medium text-slate-500">Contact Person</p>
                      <p className="mt-0.5 font-semibold text-slate-800">{selectedSupplier.contactPerson || '—'}</p>
                    </div>
                    <div className="rounded-lg bg-white px-3 py-2.5">
                      <p className="text-xs font-medium text-slate-500">Phone</p>
                      <p className="mt-0.5 font-semibold text-slate-800">{selectedSupplier.phone || '—'}</p>
                    </div>
                    <div className="rounded-lg bg-white px-3 py-2.5">
                      <p className="text-xs font-medium text-slate-500">GST Number</p>
                      <p className="mt-0.5 font-mono text-xs font-semibold text-slate-800">{selectedSupplier.gstNumber || '—'}</p>
                    </div>
                    <div className="rounded-lg bg-white px-3 py-2.5">
                      <p className="text-xs font-medium text-slate-500">Location</p>
                      <p className="mt-0.5 font-semibold text-slate-800">{[selectedSupplier.city, selectedSupplier.state].filter(Boolean).join(', ') || '—'}</p>
                    </div>
                    <div className="rounded-lg bg-white px-3 py-2.5">
                      <p className="text-xs font-medium text-slate-500">Payment Terms</p>
                      <p className="mt-0.5 font-semibold text-slate-800">{selectedSupplier.paymentTerms || '—'}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {supplierId && (
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-100">
            <h3 className="mb-4 border-b border-slate-100 pb-2 text-base font-bold tracking-wide text-black sm:text-lg">Previous Orders</h3>
            {loadingOrders ? (
              <div className="flex items-center gap-2 text-slate-500"><FiLoader className="animate-spin" /> Loading purchase orders...</div>
            ) : previousOrders.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">No purchase orders found for this supplier in the Purchase Order module.</p>
            ) : (
              <div className="space-y-3">
                {previousOrders.map((order) => {
                  const added = bulkAddedRef.current.has(order.id);
                  return (
                    <div key={order.id} className="rounded-xl border border-slate-100">
                      <button
                        type="button"
                        onClick={() => handleSelectOrder(order)}
                        className="flex w-full cursor-pointer items-center justify-between p-4 text-left transition-colors hover:bg-amber-50"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                            <FiPackage />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{order.poNumber}</p>
                            <p className="text-xs text-slate-500">{new Date(order.poDate).toLocaleDateString('en-IN')} &middot; {order.itemCount} items{added ? ' · Added' : ''}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          {added ? <FiCheckCircle className="text-lg text-green-500" /> : <FiChevronRight className="text-slate-400" />}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {supplierId && (
          <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-100">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="border-b border-slate-100 pb-2 text-base font-bold tracking-wide text-black sm:text-lg">
                Products{' '}
                {orderItems.length > 0 && (
                  <span className="ml-1 inline-flex min-w-[24px] items-center justify-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">
                    {orderItems.length}
                  </span>
                )}
              </h3>
              <button
                type="button"
                onClick={addEmptyProductRow}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-600 hover:bg-amber-100"
              >
                <FiPlus /> Add Product
              </button>
            </div>

            {orderItems.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-slate-200 py-8 text-center text-sm text-slate-400">
                No products added yet. Click "Add Product" or add from a previous order.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-[850px] w-full text-center text-sm">
                    <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
                     <tr>
                       <th className="px-4 py-2.5">#</th>
                       <th className="px-4 py-2.5">Product</th>
                       
                       
                       <th className="px-4 py-2.5">Unit</th>
                        <th className="px-4 py-2.5">Rate</th>
                        <th className="px-4 py-2.5">Disc %</th>
                        <th className="px-4 py-2.5">Tax %</th>
                       <th className="px-4 py-2.5">Qty</th>
                       <th className="px-3 py-3"></th>
                     </tr>
                   </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orderItems.map((item, idx) => (
                      <tr key={idx} className="transition-colors hover:bg-amber-50/40">
                        <td className="px-4 py-2 text-center align-middle font-bold text-slate-500">{idx + 1}</td>
                        <td className="min-w-[260px] px-4 py-2 align-middle">
                          <ProductSearchSelect
                            value={item.productId}
                            products={products}
                            onSelect={(product) => updateItem(idx, 'productId', product.id)}
                          />
                        </td>
                        <td className="px-3 py-2 align-middle">
                          <select
                            value={item.unitId || ''}
                            onChange={(e) => updateItem(idx, 'unitId', e.target.value)}
                            className="w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-1 py-2 text-center text-xs outline-none focus:border-amber-500"
                          >
                            <option value="">—</option>
                            {item.unitId && !units.some(u => String(u.id) === String(item.unitId)) && (
                              <option value={item.unitId}>{getUnitLabel(item.unitId) || `Unit #${item.unitId}`}</option>
                            )}
                            {loadingUnits ? (
                              <option value="" disabled>Loading…</option>
                            ) : (
                              units.map((u) => (
                                <option key={u.id} value={u.id}>{u.unitName || u.unit_name}{u.unitCode || u.unit_code ? ` (${u.unitCode || u.unit_code})` : ''}</option>
                              ))
                            )}
                          </select>
                        </td>
                        <td className="px-3 py-2 align-middle">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.purchaseRate || 0}
                            onChange={(e) => updateItem(idx, 'purchaseRate', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-2 py-2 text-center text-xs outline-none focus:border-amber-500"
                          />
                        </td>
                        <td className="px-3 py-2 align-middle">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={item.discountPercent || 0}
                            onChange={(e) => updateItem(idx, 'discountPercent', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-2 py-2 text-center text-xs outline-none focus:border-amber-500"
                          />
                        </td>
<td className="px-3 py-2 align-middle">
                           <select
                             value={item.taxPercent ?? ''}
                             onChange={(e) => updateItem(idx, 'taxPercent', e.target.value)}
                             className="w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-1 py-2 text-center text-xs outline-none focus:border-amber-500"
                           >
                             <option value="">—</option>
                             {gstRates.map((g) => (
                               <option key={g.id} value={Number(g.gstPercent)}>{Number(g.gstPercent)}%</option>
                             ))}
                           </select>
                         </td>
                          <td className="px-3 py-2 align-middle">
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                              className="w-full rounded-lg border border-slate-200 px-2 py-2 text-center text-xs outline-none focus:border-amber-500"
                            />
                          </td>
                        <td className="px-3 py-2 text-center align-middle">
                          <button type="button" onClick={() => removeItem(idx)} className="cursor-pointer text-red-400 hover:text-red-600">
                            <FiTrash2 className="text-sm" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {supplierId && orderItems.length > 0 && (
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/purchases/orders')}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-xl bg-amber-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all hover:-translate-y-0.5 hover:bg-amber-700 disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Purchase'}
            </button>
          </div>
        )}
      </form>

      {orderItems.length > 0 && (
        <div className="flex justify-end pt-4">
          <div className="w-full space-y-2 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm md:w-1/2">
            <h4 className="mb-1 flex items-center gap-2 text-sm font-bold text-slate-800">
              <FiDollarSign className="text-amber-600" /> Order Summary
            </h4>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Sub Total</span>
              <span className="font-semibold">{'\u20B9'}{Number(calcTotals().subTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-600 items-center">
              <span>Transport Charge</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={transportCharge}
                onChange={(e) => setTransportCharge(e.target.value)}
                className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-right text-xs outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Discount</span>
              <span className="text-red-500">-{'\u20B9'}{Number(calcTotals().discountAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
            {!supplierState ? (
              <div className="flex justify-between text-sm text-slate-600">
                <span>GST</span>
                <span>{'\u20B9'}{Number(calcTotals().taxAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
            ) : calcTotals().isSameState ? (
              <>
                <div className="flex justify-between text-sm text-slate-600">
                  <span>CGST{cgstRateSuffix}</span>
                  <span>{'\u20B9'}{Number(calcTotals().cgst).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-sm text-slate-600">
                  <span>SGST{cgstRateSuffix}</span>
                  <span>{'\u20B9'}{Number(calcTotals().sgst).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-sm text-slate-600">
                <span>IGST{igstRateSuffix}</span>
                <span>{'\u20B9'}{Number(calcTotals().igst).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>
            )}
            
            <div className="flex justify-between text-sm text-slate-600 items-center">
              <span>Other Charges</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={otherCharges}
                onChange={(e) => setOtherCharges(e.target.value)}
                className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-right text-xs outline-none focus:border-amber-500"
              />
            </div>
            <div className="flex justify-between text-sm text-slate-600 items-center">
              <span>Payment Method</span>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-28 cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-xs outline-none focus:border-amber-500"
              >
                <option value="">Select</option>
                {['Cash', 'Bank Transfer', 'UPI', 'Cheque'].map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div className="border-t border-amber-200 pt-2 flex justify-between text-sm font-bold text-slate-800">
              <span>Grand Total</span>
              <span className="text-amber-600">{'\u20B9'}{Number(calcTotals().grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
