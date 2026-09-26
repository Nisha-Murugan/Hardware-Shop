import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  FiShoppingCart, FiClock, FiCheckCircle, FiDollarSign, FiLoader, FiArrowRight, FiArrowLeft,
  FiPlus, FiEye, FiEdit2, FiTrash2, FiX, FiSearch,
  FiTruck, FiFileText, FiBox, FiHash, FiInfo
} from 'react-icons/fi';
import {
  fetchPurchaseDashboard, fetchPurchaseOrders, fetchPurchaseOrder, createPurchaseOrder,
  updatePurchaseOrder, deletePurchaseOrder, updatePOStatus, createReceive, fetchReceivesByPO, fetchReceive,
  fetchPOInvoiceFiles, uploadPOInvoiceFile, deletePOInvoiceFile, fetchPOInvoiceFileBlob,
  updatePOInvoiceNumber,
  createPayment, fetchInvoices, fetchReturns, fetchReturn, confirmReturn, createReturn, cancelReturn
} from '../../services/purchaseService';
import { fetchSuppliers, fetchUnits, fetchGstRates, fetchBusinessSettings } from '../../services/masterService';
import { fetchProducts } from '../product/productService';
import { calculateGST, round2, resolveSupplyState } from '../../utils/gstCalculator';
import { toast } from '../Toast';
import PurchaseDetailsView, { SectionHeading, InfoItem } from './PurchaseDetailsView';

// ─── Helpers ────────────────────────────────────────────────────────────────
const fmt = (v) => `\u20B9${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

const statusColor = (s) => {
  switch (s) {
    case 'Draft': return 'bg-slate-100 text-slate-600';
    case 'Sent': return 'bg-blue-50 text-blue-600';
    case 'Confirmed': return 'bg-indigo-50 text-indigo-600';
    case 'Partially Received': return 'bg-amber-50 text-amber-600';
    case 'Received': return 'bg-green-50 text-green-600';
    case 'Cancelled': return 'bg-red-50 text-red-500';
    default: return 'bg-slate-100 text-slate-600';
  }
};

const paymentStatusColor = (s) => {
  switch (s) {
    case 'Paid': return 'bg-green-50 text-green-600';
    case 'Partially Paid': return 'bg-amber-50 text-amber-600';
    case 'Overdue': return 'bg-red-50 text-red-500';
    case 'Cancelled': return 'bg-slate-100 text-slate-500';
    default: return 'bg-red-50 text-red-500';
  }
};

// ─── PurchaseOrderForm ─────────────────────────────────────────────────────
function PurchaseOrderForm({ isOpen, onClose, onSubmit, editingPO, suppliers, setError }) {
  const [products, setProducts] = useState([]);
  const [units, setUnits] = useState([]);
  const [gstRates, setGstRates] = useState([]);
  const [loadingUnits, setLoadingUnits] = useState(true);
  const [form, setForm] = useState({
    poDate: new Date().toISOString().split('T')[0],
    supplierId: '',
    expectedDeliveryDate: '',
    paymentTerms: '',
    notes: '',
    items: [],
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchProducts()
      .then(setProducts)
      .catch(() => {});
    // Units come from the existing Unit Master API — never hardcoded.
    fetchUnits()
      .then((u) => setUnits(Array.isArray(u) ? u.filter(x => !x.status || x.status === 'Active') : []))
      .catch(() => {})
      .finally(() => setLoadingUnits(false));
    // Tax % dropdown comes from the GST Master.
    fetchGstRates()
      .then((g) => setGstRates(Array.isArray(g) ? g.filter(x => !x.status || x.status === 'Active') : []))
      .catch(() => {});
  }, []);

  const getUnitLabel = (unitId) => {
    const u = units.find(x => String(x.id) === String(unitId));
    return u ? (u.unitName || u.unit_name || '') : '';
  };

  const getProductUnitId = (productId) => {
    const prod = products.find(p => String(p.id) === String(productId));
    return prod?.unitId ?? prod?.unit_id ?? '';
  };

  const getProductDefaults = (productId) => {
    const prod = products.find(p => String(p.id) === String(productId));
    return prod ? {
      purchaseRate: prod.purchasePrice || 0,
      taxPercent: prod.taxPercent ?? '',
      hsnNumber: prod.hsnNumber || '',
      discountPercent: prod.discountPercent || 0,
      sizeCapacity: prod.sizeCapacity || '',
    } : { purchaseRate: 0, taxPercent: '', hsnNumber: '', discountPercent: 0, sizeCapacity: '' };
  };

  const getProductSizeCapacity = (productId) => {
    const prod = products.find(p => String(p.id) === String(productId));
    return prod?.sizeCapacity || '';
  };

  useEffect(() => {
    if (editingPO) {
      setForm({
        poDate: editingPO.poDate ? editingPO.poDate.split('T')[0] : new Date().toISOString().split('T')[0],
        supplierId: editingPO.supplierId || '',
        expectedDeliveryDate: editingPO.expectedDeliveryDate ? editingPO.expectedDeliveryDate.split('T')[0] : '',
        paymentTerms: editingPO.paymentTerms || '',
        notes: editingPO.notes || '',
        items: editingPO.items?.map(i => ({
          productId: i.productId,
          quantity: i.quantity,
          unitId: i.unitId || '',
          sizeCapacity: i.sizeCapacity || '',
          purchaseRate: i.purchaseRate || 0,
          taxPercent: i.taxPercent ?? '',
          hsnNumber: i.hsnNumber || '',
          discountPercent: i.discountPercent || 0,
        })) || [],
      });
    } else {
      setForm({
        poDate: new Date().toISOString().split('T')[0],
        supplierId: '',
        expectedDeliveryDate: '',
        paymentTerms: '',
        notes: '',
        items: [],
      });
    }
  }, [editingPO]);

  const addItem = () => {
    setForm(f => ({
      ...f,
      items: [...f.items, { productId: '', quantity: 1, unitId: '', sizeCapacity: '', purchaseRate: 0, taxPercent: '', hsnNumber: '', discountPercent: 0 }]
    }));
  };

  const removeItem = (idx) => {
    setForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));
  };

  const updateItem = (idx, field, value) => {
    // If user picks a product that is already added in another row,
    // merge by incrementing that row's quantity instead of duplicating/replacing.
    if (field === 'productId' && value) {
      const dupIdx = form.items.findIndex((it, i) => i !== idx && String(it.productId) === String(value));
      if (dupIdx !== -1) {
        setForm(f => {
          const items = [...f.items];
          const dupQty = Number(items[dupIdx].quantity || 0) + Number(items[idx].quantity || 1);
          items[dupIdx] = { ...items[dupIdx], quantity: dupQty };
          // Drop the row the user was editing since it was merged into the duplicate
          return { ...f, items: items.filter((_, i) => i !== idx) };
        });
        return;
      }
    }
    setForm(f => {
      const items = [...f.items];
      items[idx] = { ...items[idx], [field]: value };
      if (field === 'productId') {
        const defaults = getProductDefaults(value);
        // Show the product's existing Unit from Product/Unit Master.
        items[idx] = { ...items[idx], unitId: getProductUnitId(value), ...defaults };
      }
      return { ...f, items };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.supplierId) { setError('Supplier is required'); return; }
    if (form.items.length === 0) { setError('Add at least one item'); return; }
    for (const item of form.items) {
      if (!item.productId || !item.quantity || item.quantity <= 0) {
        setError('Each item needs a valid product and quantity > 0');
        return;
      }
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        poDate: form.poDate,
        supplierId: Number(form.supplierId),
        expectedDeliveryDate: form.expectedDeliveryDate || null,
        paymentTerms: form.paymentTerms,
        notes: form.notes,
        items: form.items.map(i => ({
          productId: Number(i.productId),
          quantity: Number(i.quantity),
          unitId: i.unitId ? Number(i.unitId) : null,
          purchaseRate: Number(i.purchaseRate || 0),
          taxPercent: i.taxPercent === '' || i.taxPercent === null || i.taxPercent === undefined ? null : Number(i.taxPercent),
          hsnNumber: i.hsnNumber ? String(i.hsnNumber).trim() : '',
          discountPercent: Number(i.discountPercent || 0),
        })),
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">PO Date *</label>
          <input type="date" value={form.poDate} onChange={e => setForm(f => ({ ...f, poDate: e.target.value }))}
            className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" required />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Supplier *</label>
          <select value={form.supplierId} onChange={e => setForm(f => ({ ...f, supplierId: e.target.value }))}
            className="w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" required>
            <option value="">Select Supplier</option>
            {suppliers.map(s => <option key={s.id} value={s.id}>{s.supplierName}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Expected Delivery</label>
          <input type="date" value={form.expectedDeliveryDate} onChange={e => setForm(f => ({ ...f, expectedDeliveryDate: e.target.value }))}
            className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Payment Terms</label>
          <input type="text" value={form.paymentTerms} onChange={e => setForm(f => ({ ...f, paymentTerms: e.target.value }))}
            className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" placeholder="e.g. Net 30, Cash on Delivery" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
          <input type="text" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
            className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" placeholder="Optional notes" />
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h4 className="font-bold text-slate-800">
            Products{' '}
            {form.items.length > 0 && (
              <span className="ml-1 inline-flex min-w-[24px] items-center justify-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">
                {form.items.length}
              </span>
            )}
          </h4>
          <button type="button" onClick={addItem}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-600 hover:bg-amber-100">
            <FiPlus /> Add Product
          </button>
        </div>

        {form.items.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-slate-200 py-8 text-center text-sm text-slate-400">
            No products added yet. Click "Add Product" to start.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full table-fixed text-left text-sm">
              <colgroup>
                <col className="w-10" />
                <col className="w-32" />
                <col className="w-28" />
                <col className="w-24" />
                <col className="w-20" />
                <col className="w-24" />
                <col className="w-20" />
                <col className="w-20" />
                <col className="w-16" />
                <col className="w-10" />
              </colgroup>
              <thead className="bg-slate-50 text-sm font-semibold capitalize text-slate-500 [&>th]:text-center">
                <tr>
                  <th className="px-3 py-3 text-center">#</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3 text-center">HSN Code</th>
                  <th className="px-3 py-3 text-center">Size / Capacity</th>
                  <th className="px-3 py-3 text-center">Unit</th>
                  <th className="px-3 py-3 text-center">Purchase Rate</th>
                  <th className="px-3 py-3 text-center">Disc %</th>
                  <th className="px-3 py-3 text-center">Tax %</th>
                  <th className="px-3 py-3 text-center">Qty</th>
                  <th className="px-3 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {form.items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-amber-50/30">
                    <td className="px-3 py-2 text-center align-middle font-bold text-slate-500">{idx + 1}</td>
                    <td className="px-3 py-2 align-middle">
                      <select value={item.productId} onChange={e => updateItem(idx, 'productId', e.target.value)}
                        className="w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs outline-none focus:border-amber-500">
                        <option value="">Select Product</option>
                        {products.map(p => <option key={p.id} value={p.id}>{p.productName}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2 align-middle">
                      <input type="text" value={item.hsnNumber || ''} onChange={e => updateItem(idx, 'hsnNumber', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-2 text-center text-xs outline-none focus:border-amber-500" placeholder="HSN" maxLength={50} />
                    </td>
                    <td className="px-3 py-2 align-middle">
                        <input type="text" value={item.sizeCapacity || ''} onChange={e => updateItem(idx, 'sizeCapacity', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 px-2 py-2 text-center text-xs outline-none focus:border-amber-500" placeholder="Size" maxLength={50} />
                      </td>
                    <td className="px-3 py-2 align-middle">
                      <select value={item.unitId || ''} onChange={e => updateItem(idx, 'unitId', e.target.value)}
                        className="w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-1 py-2 text-center text-xs outline-none focus:border-amber-500">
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
                      <input type="number" min="0" step="0.01" value={item.purchaseRate || 0}
                        onChange={e => updateItem(idx, 'purchaseRate', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-2 text-center text-xs outline-none focus:border-amber-500" />
                    </td>
                    <td className="px-3 py-2 align-middle">
                      <input type="number" min="0" max="100" step="0.01" value={item.discountPercent || 0}
                        onChange={e => updateItem(idx, 'discountPercent', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-2 text-center text-xs outline-none focus:border-amber-500" />
                    </td>
<td className="px-3 py-2 align-middle">
                       <select value={item.taxPercent ?? ''} onChange={e => updateItem(idx, 'taxPercent', e.target.value)}
                         className="w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-1 py-2 text-center text-xs outline-none focus:border-amber-500">
                         <option value="">—</option>
                         {gstRates.map((g) => (
                           <option key={g.id} value={Number(g.gstPercent)}>{Number(g.gstPercent)}%</option>
                         ))}
                       </select>
                     </td>
                    <td className="px-3 py-2 align-middle">
                      <input type="number" min="1" value={item.quantity} onChange={e => updateItem(idx, 'quantity', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-2 text-center text-xs outline-none focus:border-amber-500" />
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

      <div className="flex justify-end gap-3">
        <button type="button" onClick={onClose}
          className="cursor-pointer rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50">
          Cancel
        </button>
        <button type="submit" disabled={submitting}
          className="cursor-pointer rounded-xl bg-amber-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all hover:-translate-y-0.5 hover:bg-amber-700 disabled:opacity-50">
          {submitting ? 'Saving...' : (editingPO ? 'Update PO' : 'Create PO')}
        </button>
      </div>
    </form>
  );
}

// ─── PurchaseReceiveForm ────────────────────────────────────────────────────
function PurchaseReceiveForm({ isOpen, onClose, onSubmit, poId }) {
  const [po, setPo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [receiveDate, setReceiveDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [items, setItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (poId) {
      fetchPurchaseOrder(poId)
        .then(data => {
          setPo(data);
          setInvoiceNumber(data.supplierInvoiceNumber || data.invoiceNumber || '');
          setItems((data.items || []).map(i => ({
            poItemId: i.id,
            productId: i.productId,
            productName: i.productName,
            orderedQuantity: i.quantity,
            receivedQuantity: i.receivedQuantity || 0,
            pendingQuantity: i.quantity - (i.receivedQuantity || 0),
            purchaseRate: i.purchaseRate,
            receiveNow: 0,
          })));
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [poId]);

  const updateReceiveQty = (idx, qty) => {
    setItems(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], receiveNow: Math.min(Number(qty), updated[idx].pendingQuantity) };
      return updated;
    });
  };

  const isTicked = (item) => item.pendingQuantity > 0 && Number(item.receiveNow) >= Number(item.pendingQuantity);

  const toggleTick = (idx) => {
    setItems(prev => {
      const it = prev[idx];
      if (!it || it.pendingQuantity <= 0) return prev;
      const updated = [...prev];
      updated[idx] = { ...it, receiveNow: Number(it.receiveNow) >= it.pendingQuantity ? 0 : it.pendingQuantity };
      return updated;
    });
  };

  const pendingItems = items.filter(i => i.pendingQuantity > 0);
  const allTicked = pendingItems.length > 0 && pendingItems.every(i => Number(i.receiveNow) >= i.pendingQuantity);

  const toggleAll = () => {
    setItems(prev => prev.map(it => it.pendingQuantity > 0
      ? { ...it, receiveNow: allTicked ? 0 : it.pendingQuantity }
      : it));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const toReceive = items.filter(i => i.receiveNow > 0);
    if (toReceive.length === 0) {
      setError('Enter receive quantity for at least one item');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        poId: Number(poId),
        receiveDate,
        notes,
        supplierInvoiceNumber: invoiceNumber.trim(),
        items: toReceive.map(i => ({
          poItemId: i.poItemId,
          productId: i.productId,
          receivedQuantity: i.receiveNow,
          purchaseRate: i.purchaseRate,
        })),
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to receive goods');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/70 p-0 backdrop-blur-sm" onClick={onClose}>
      {/* Full-screen panel — same size/placement as the Supplier module popup */}
      <div
        className="flex h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:m-4 sm:h-[calc(100dvh-2rem)]"
        onClick={e => e.stopPropagation()}
        style={{ marginLeft: '16rem', maxWidth: 'calc(100vw - 16rem)' }}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-amber-50 to-orange-50/50 px-6 py-4">
          <h3 className="text-xl font-extrabold tracking-tight text-orange-600">Receive Goods - {po?.poNumber}</h3>
          <button type="button" className="cursor-pointer text-slate-400 transition-colors hover:text-slate-600" onClick={onClose}><FiX className="text-xl" /></button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-slate-500">
            <FiLoader className="animate-spin" /> Loading PO details...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && <div className="animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">{error}</div>}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Receive Date *</label>
                <input type="date" value={receiveDate} onChange={e => setReceiveDate(e.target.value)}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" required />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Supplier Invoice Number</label>
                <input type="text" value={invoiceNumber} onChange={e => setInvoiceNumber(e.target.value)}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" placeholder="e.g. SUP-2026-1042" maxLength={100} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
                <input type="text" value={notes} onChange={e => setNotes(e.target.value)}
                  className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" placeholder="Optional notes" />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-sm font-semibold capitalize text-slate-500 [&>th]:text-center">
                  <tr>
                    <th className="w-10 px-2 py-3 text-center">
                      <input type="checkbox" checked={allTicked}
                        ref={(el) => { if (el) el.indeterminate = !allTicked && items.some(i => Number(i.receiveNow) > 0); }}
                        onChange={toggleAll}
                        title="Tick all as fully received"
                        className="h-4 w-4 cursor-pointer accent-amber-600" />
                    </th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3 text-center">Ordered</th>
                    <th className="px-4 py-3 text-center">Already Received</th>
                    <th className="px-4 py-3 text-center">Pending</th>
                    <th className="px-4 py-3 text-center">Receive Now</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-amber-50/30">
                      <td className="px-2 py-3 text-center">
                        <input type="checkbox" checked={isTicked(item)} disabled={item.pendingQuantity <= 0}
                          onChange={() => toggleTick(idx)}
                          title={item.pendingQuantity > 0 ? 'Tick if fully received' : 'Already complete'}
                          className="h-4 w-4 cursor-pointer accent-amber-600 disabled:cursor-not-allowed disabled:opacity-40" />
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{item.productName}</td>
                      <td className="px-4 py-3 text-center text-slate-600">{item.orderedQuantity}</td>
                      <td className="px-4 py-3 text-center text-green-600 font-semibold">{item.receivedQuantity}</td>
                      <td className={`px-4 py-3 text-center font-semibold ${item.pendingQuantity > 0 ? 'text-amber-600' : 'text-green-600'}`}>
                        {item.pendingQuantity}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {item.pendingQuantity > 0 ? (
                          <input type="number" min="0" max={item.pendingQuantity} value={item.receiveNow}
                            onChange={e => updateReceiveQty(idx, e.target.value)}
                            className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-center text-xs outline-none focus:border-amber-500" />
                        ) : (
                          <span className="text-xs text-green-500">Complete</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-3">
              <button type="button" onClick={onClose}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
              <button type="submit" disabled={submitting}
                className="cursor-pointer rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(22,163,74,0.3)] transition-all hover:-translate-y-0.5 hover:bg-green-700 disabled:opacity-50">
                {submitting ? 'Receiving...' : 'Confirm Receive'}
              </button>
            </div>
          </form>
        )}
        </div>
      </div>
    </div>
  );
}

// ─── PurchaseInvoiceForm ────────────────────────────────────────────────────
function PurchaseInvoiceForm({ isOpen, onClose, onSubmit, po, suppliers }) {
  const [products, setProducts] = useState([]);
  const [gstRates, setGstRates] = useState([]);
  const [shopState, setShopState] = useState('Tamil Nadu');
  const [form, setForm] = useState({
    invoiceNumber: '',
    invoiceDate: new Date().toISOString().split('T')[0],
    supplierId: po?.supplierId || '',
    poId: po?.id || '',
    notes: '',
    otherCharges: 0,
    items: [],
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchProducts().then(setProducts).catch(() => {});
    fetchGstRates()
      .then((g) => setGstRates(Array.isArray(g) ? g.filter(x => !x.status || x.status === 'Active') : []))
      .catch(() => {});
    fetchBusinessSettings()
      .then((s) => { if (s?.shopState) setShopState(s.shopState); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (po) {
      setForm(f => ({
        ...f,
        supplierId: po.supplierId,
        poId: po.id,
        items: (po.items || []).map(i => ({
          productId: i.productId,
          productName: i.productName,
          quantity: Number(i.quantity) - Number(i.receivedQuantity || 0),
          purchaseRate: i.purchaseRate,
          gstPercent: i.gstPercent || 0,
          discountPercent: i.discountPercent || 0,
        })).filter(i => i.quantity > 0),
      }));
    }
  }, [po]);

  const addItem = () => {
    setForm(f => ({
      ...f,
      items: [...f.items, { productId: '', productName: '', quantity: 1, purchaseRate: 0, gstPercent: 0, discountPercent: 0 }]
    }));
  };

  const removeItem = (idx) => setForm(f => ({ ...f, items: f.items.filter((_, i) => i !== idx) }));

  const updateItem = (idx, field, value) => {
    setForm(f => {
      const items = [...f.items];
      items[idx] = { ...items[idx], [field]: value };
      if (field === 'productId') {
        const prod = products.find(p => String(p.id) === String(value));
        if (prod) {
          items[idx].productName = prod.productName;
          items[idx].purchaseRate = prod.purchasePrice || 0;
          items[idx].gstPercent = prod.gstPercent || 0;
        }
      }
      return { ...f, items };
    });
  };

  const calcAmount = (item) => Number(item.quantity) * Number(item.purchaseRate || 0);

  // Supplier's place of business decides CGST+SGST (same state) vs IGST (other state).
  const selectedSupplier = suppliers.find(s => String(s.id) === String(form.supplierId)) || null;
  const supplierState = resolveSupplyState(selectedSupplier?.state, selectedSupplier?.address, selectedSupplier?.gstNumber);

  const calcTotals = () => {
    const gst = calculateGST(
      form.items.map(item => ({
        quantity: Number(item.quantity) || 0,
        unitRate: Number(item.purchaseRate || 0),
        discountPercent: Number(item.discountPercent || 0),
        taxPercent: Number(item.gstPercent || 0),
      })),
      0,
      shopState,
      supplierState
    );
    const sub = round2(form.items.reduce((sum, item) => sum + calcAmount(item), 0));
    const disc = round2(form.items.reduce((sum, item) => sum + calcAmount(item) * (Number(item.discountPercent || 0) / 100), 0));
    const grand = round2(gst.taxableAmount + gst.totalTax + Number(form.otherCharges || 0));
    return {
      totalAmount: sub, gstAmount: gst.totalTax, discountAmount: disc, grandTotal: grand,
      cgst: gst.cgst, sgst: gst.sgst, igst: gst.igst, isSameState: gst.isSameState,
    };
  };

  // Single distinct GST rate across items → show "@ x%" on the tax rows.
  const activeTaxRates = [...new Set(form.items.map((i) => Number(i.gstPercent || 0)).filter((r) => r > 0))];
  const cgstRateSuffix = activeTaxRates.length === 1 ? ` @ ${round2(activeTaxRates[0] / 2)}%` : '';
  const igstRateSuffix = activeTaxRates.length === 1 ? ` @ ${activeTaxRates[0]}%` : '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.invoiceNumber) { setError('Invoice number is required'); return; }
    if (!form.supplierId) { setError('Supplier is required'); return; }
    if (form.items.length === 0) { setError('Add at least one item'); return; }
    setSubmitting(true);
    setError('');
    try {
      const totals = calcTotals();
      await onSubmit({
        invoiceNumber: form.invoiceNumber,
        invoiceDate: form.invoiceDate,
        supplierId: Number(form.supplierId),
        poId: form.poId ? Number(form.poId) : null,
        notes: form.notes,
        otherCharges: Number(form.otherCharges),
        items: form.items.map(i => ({
          productId: Number(i.productId),
          quantity: Number(i.quantity),
          purchaseRate: Number(i.purchaseRate),
          gstPercent: Number(i.gstPercent),
          discountPercent: Number(i.discountPercent),
          amount: calcAmount(i),
        })),
        ...totals,
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create invoice');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const totals = calcTotals();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-5xl animate-slide-fade-in overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="mb-6 flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900">Create Purchase Invoice</h3>
          <button className="cursor-pointer text-slate-400 hover:text-slate-600" onClick={onClose}><FiX className="text-xl" /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && <div className="animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">{error}</div>}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Invoice Number *</label>
              <input type="text" value={form.invoiceNumber} onChange={e => setForm(f => ({ ...f, invoiceNumber: e.target.value }))}
                className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" required placeholder="e.g. INV-001" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Invoice Date *</label>
              <input type="date" value={form.invoiceDate} onChange={e => setForm(f => ({ ...f, invoiceDate: e.target.value }))}
                className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Reference PO</label>
              <input type="text" value={po?.poNumber || ''} disabled
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 outline-none" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Supplier</label>
              <select value={form.supplierId} onChange={e => setForm(f => ({ ...f, supplierId: e.target.value }))}
                className="w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500" disabled>
                <option value="">Select Supplier</option>
                {suppliers.map(s => <option key={s.id} value={s.id}>{s.supplierName}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
              <input type="text" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" placeholder="Optional notes" />
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-bold text-slate-800">Products</h4>
              <button type="button" onClick={addItem}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-600 hover:bg-amber-100">
                <FiPlus /> Add Product
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-sm font-semibold capitalize text-slate-500 [&>th]:text-center">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3 w-20">Qty</th>
                    <th className="px-4 py-3 w-28">Rate</th>
                    <th className="px-4 py-3 w-20">GST%</th>
                    <th className="px-4 py-3 w-20">Disc%</th>
                    <th className="px-4 py-3 w-28 text-right">Amount</th>
                    <th className="px-4 py-3 w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {form.items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-amber-50/30">
                      <td className="px-4 py-2">
                        {item.productName ? (
                          <span className="text-sm font-medium text-slate-800">{item.productName}</span>
                        ) : (
                          <select value={item.productId} onChange={e => updateItem(idx, 'productId', e.target.value)}
                            className="w-full cursor-pointer rounded-lg border border-slate-200 px-2 py-2 text-xs outline-none focus:border-amber-500">
                            <option value="">Select</option>
                            {products.map(p => <option key={p.id} value={p.id}>{p.productName}</option>)}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-2"><input type="number" min="1" value={item.quantity} onChange={e => updateItem(idx, 'quantity', e.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-2 text-xs outline-none focus:border-amber-500" /></td>
                      <td className="px-4 py-2"><input type="number" min="0" step="0.01" value={item.purchaseRate} onChange={e => updateItem(idx, 'purchaseRate', e.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-2 text-xs outline-none focus:border-amber-500" /></td>
                      <td className="px-4 py-2">
                        <select value={item.gstPercent ?? ''} onChange={e => updateItem(idx, 'gstPercent', e.target.value)}
                          className="w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs outline-none focus:border-amber-500">
                          <option value="">—</option>
                          {gstRates.map((g) => (
                            <option key={g.id} value={Number(g.gstPercent)}>{Number(g.gstPercent)}%</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2"><input type="number" min="0" max="100" value={item.discountPercent} onChange={e => updateItem(idx, 'discountPercent', e.target.value)} className="w-full rounded-lg border border-slate-200 px-2 py-2 text-xs outline-none focus:border-amber-500" /></td>
                      <td className="px-4 py-2 text-right font-semibold text-slate-800">{fmt(calcAmount(item))}</td>
                      <td className="px-4 py-2"><button type="button" onClick={() => removeItem(idx)} className="cursor-pointer text-red-400 hover:text-red-600"><FiTrash2 className="text-sm" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end">
            <div className="w-full max-w-xs space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex justify-between text-sm text-slate-600"><span>Sub Total</span><span>{fmt(totals.totalAmount)}</span></div>
              <div className="flex justify-between text-sm text-slate-600"><span>Discount</span><span className="text-red-500">-{fmt(totals.discountAmount)}</span></div>
              {!supplierState ? (
                <div className="flex justify-between text-sm text-slate-600"><span>GST</span><span>{fmt(totals.gstAmount)}</span></div>
              ) : totals.isSameState ? (
                <>
                  <div className="flex justify-between text-sm text-slate-600"><span>CGST{cgstRateSuffix}</span><span>{fmt(totals.cgst)}</span></div>
                  <div className="flex justify-between text-sm text-slate-600"><span>SGST{cgstRateSuffix}</span><span>{fmt(totals.sgst)}</span></div>
                </>
              ) : (
                <div className="flex justify-between text-sm text-slate-600"><span>IGST{igstRateSuffix}</span><span>{fmt(totals.igst)}</span></div>
              )}
              <p className="text-[11px] text-slate-400">
                Shop: {shopState}. {!supplierState ? 'Supplier state not set — showing combined GST.' : totals.isSameState ? 'Same state: CGST + SGST applies.' : 'Different state: IGST applies.'}
              </p>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Other Charges</span>
                <input type="number" min="0" step="0.01" value={form.otherCharges} onChange={e => setForm(f => ({ ...f, otherCharges: e.target.value }))} className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-right text-xs outline-none focus:border-amber-500" />
              </div>
              <div className="border-t border-slate-200 pt-2 flex justify-between text-sm font-bold text-slate-800">
                <span>Grand Total</span><span>{fmt(totals.grandTotal)}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="cursor-pointer rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={submitting} className="cursor-pointer rounded-xl bg-amber-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all hover:-translate-y-0.5 hover:bg-amber-700 disabled:opacity-50">
              {submitting ? 'Creating...' : 'Create Invoice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── SupplierPaymentForm ────────────────────────────────────────────────────
function SupplierPaymentForm({ isOpen, onClose, onSubmit, invoice, supplierId }) {
  const [form, setForm] = useState({
    paymentDate: new Date().toISOString().split('T')[0],
    paidAmount: '',
    paymentMethod: 'Cash',
    referenceNumber: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const balance = invoice ? Number(invoice.grandTotal) - Number(invoice.totalPaid || 0) : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.paidAmount || Number(form.paidAmount) <= 0) { setError('Enter a valid amount'); return; }
    if (Number(form.paidAmount) > balance) { setError(`Amount exceeds balance of \u20B9${balance.toFixed(2)}`); return; }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        supplierId,
        invoiceId: invoice.id,
        paymentDate: form.paymentDate,
        invoiceAmount: invoice.grandTotal,
        paidAmount: Number(form.paidAmount),
        paymentMethod: form.paymentMethod,
        referenceNumber: form.referenceNumber,
        notes: form.notes,
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record payment');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg animate-slide-fade-in rounded-2xl bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="mb-6 flex items-center justify-between">
          <h3 className="text-xl font-bold text-slate-900">Record Payment</h3>
          <button className="cursor-pointer text-slate-400 hover:text-slate-600" onClick={onClose}><FiX className="text-xl" /></button>
        </div>

        {invoice && (
          <div className="mb-6 rounded-xl bg-amber-50 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Invoice</span>
              <span className="font-semibold text-slate-800">{invoice.invoiceNumber}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="text-slate-600">Invoice Amount</span>
              <span className="font-semibold text-slate-800">{fmt(invoice.grandTotal)}</span>
            </div>
            <div className="mt-1 flex items-center justify-between text-sm">
              <span className="text-slate-600">Already Paid</span>
              <span className="font-semibold text-green-600">{fmt(invoice.totalPaid || 0)}</span>
            </div>
            <div className="mt-2 border-t border-amber-200 pt-2 flex items-center justify-between text-sm font-bold">
              <span className="text-slate-600">Balance</span>
              <span className="text-red-500">{fmt(balance)}</span>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">{error}</div>}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Payment Date *</label>
            <input type="date" value={form.paymentDate} onChange={e => setForm(f => ({ ...f, paymentDate: e.target.value }))}
              className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" required />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Amount to Pay *</label>
            <input type="number" min="0.01" max={balance} step="0.01" value={form.paidAmount}
              onChange={e => setForm(f => ({ ...f, paidAmount: e.target.value }))}
              className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
              placeholder={`Max: ₹${balance.toFixed(2)}`} required />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Payment Method *</label>
            <select value={form.paymentMethod} onChange={e => setForm(f => ({ ...f, paymentMethod: e.target.value }))}
              className="w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" required>
              {['Cash', 'Bank Transfer', 'UPI', 'Cheque'].map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Reference Number</label>
            <input type="text" value={form.referenceNumber} onChange={e => setForm(f => ({ ...f, referenceNumber: e.target.value }))}
              className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" placeholder="Transaction ID, Cheque No, etc." />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <input type="text" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" placeholder="Optional notes" />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="cursor-pointer rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={submitting}
              className="cursor-pointer rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(22,163,74,0.3)] transition-all hover:-translate-y-0.5 hover:bg-green-700 disabled:opacity-50">
              {submitting ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── PurchaseReturnForm ─────────────────────────────────────────────────────
function PurchaseReturnForm({ isOpen, onClose, onSubmit, suppliers, products, invoices, initialPoId = null, asPage = false }) {
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [purchaseGrns, setPurchaseGrns] = useState([]);
  const [loadingPOs, setLoadingPOs] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [poId, setPoId] = useState(initialPoId || '');
  const [invoiceId, setInvoiceId] = useState('');
  const [selectedReceiveId, setSelectedReceiveId] = useState('');
  const [grnNumber, setGrnNumber] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [grnOpen, setGrnOpen] = useState(false);
  const [grnSearch, setGrnSearch] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [poNumber, setPoNumber] = useState('');
  const [returnDate, setReturnDate] = useState(new Date().toISOString().split('T')[0]);
  const [refInvoiceNo, setRefInvoiceNo] = useState('');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Load purchase list for the dropdown (inputs are taken from purchase)
  useEffect(() => {
    if (!isOpen) return;
    setPoId(initialPoId || '');
    setInvoiceId('');
    setSelectedReceiveId('');
    setGrnNumber('');
    setSupplierId('');
    setSupplierSearch('');
    setGrnSearch('');
    setGrnOpen(false);
    setSupplierName('');
    setPoNumber('');
    setRefInvoiceNo('');
    setReason('');
    setNotes('');
    setItems([]);
    setError('');
    setReturnDate(new Date().toISOString().split('T')[0]);
    setLoadingPOs(true);
    setPurchaseGrns([]);
    fetchPurchaseOrders()
      .then(async (list) => {
        const eligibleOrders = Array.isArray(list)
          ? list.filter((po) => ['Partially Received', 'Received'].includes(po.status))
          : [];
        setPurchaseOrders(eligibleOrders);
        const receiveLists = await Promise.all(
          eligibleOrders.map((po) => fetchReceivesByPO(po.id).catch(() => []))
        );
        setPurchaseGrns(receiveLists.flat().map((receive) => ({
          ...receive,
          poId: receive.poId || receive.receivePoId,
        })));
      })
      .catch(() => {})
      .finally(() => setLoadingPOs(false));
  }, [isOpen, initialPoId]);

  const selectableGrns = purchaseGrns.filter((receive) => {
    const po = purchaseOrders.find((order) => String(order.id) === String(receive.poId));
    const sourceSupplierId = po?.supplierId || receive.supplierId;
    const supplierMatches = !supplierId || String(sourceSupplierId) === String(supplierId);
    const search = grnSearch.trim().toLowerCase();
    const grnValue = String(receive.grnNumber || receive.receiveNumber || '').toLowerCase();
    const poValue = String(po?.poNumber || '').toLowerCase();
    const grnMatches = !search || grnValue.includes(search) || poValue.includes(search);
    return receive.poId && po && receive.status === 'Confirmed' && grnMatches && supplierMatches;
  });

  useEffect(() => {
    if (!isOpen || !initialPoId || loadingPOs || selectedReceiveId) return;
    const matchingGrn = selectableGrns.find((receive) => String(receive.poId) === String(initialPoId));
    if (matchingGrn) handleGrnChange(matchingGrn.id);
    // The effect is keyed to the purchase/GRN loading inputs above; the handler
    // intentionally performs the state update and purchase-detail load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialPoId, loadingPOs, invoices, purchaseGrns]);

  const filteredSuppliers = (suppliers || []).filter((supplier) => {
    const search = supplierSearch.trim().toLowerCase();
    return !search || String(supplier.supplierName || '').toLowerCase().includes(search);
  });

  const handleSupplierChange = (id) => {
    setSupplierId(id);
    setSelectedReceiveId('');
    setGrnNumber('');
    setInvoiceId('');
    setRefInvoiceNo('');
    setPoId('');
    setItems([]);
    if (id) {
      const supplier = (suppliers || []).find((item) => String(item.id) === String(id));
      setSupplierName(supplier?.supplierName || '');
    } else {
      setSupplierName('');
    }
  };

  const loadPurchase = async (id) => {
    if (!id) {
      setSupplierId('');
      setSupplierName('');
      setPoNumber('');
      setRefInvoiceNo('');
      setItems([]);
      return;
    }
    setLoadingItems(true);
    setError('');
    try {
      const po = await fetchPurchaseOrder(id);
      setSupplierId(po.supplierId || '');
      setSupplierName(po.supplierName || '');
      setPoNumber(po.poNumber || '');
      const poItems = po.items || [];
      const anyReceived = poItems.some((i) => Number(i.receivedQuantity || 0) > 0);
      setItems(
        poItems
          .map((i) => {
            const ordered = Number(i.quantity || 0);
            const received = Number(i.receivedQuantity || 0);
            const maxQty = anyReceived ? received : ordered;
            return {
              productId: i.productId,
              productName: i.productName,
              purchaseRate: Number(i.purchaseRate || 0),
              ordered,
              received,
              maxQty,
              returnQty: 0,
            };
          })
          .filter((i) => i.maxQty > 0)
      );
    } catch {
      setError('Failed to load purchase details');
    } finally {
      setLoadingItems(false);
    }
  };

  const handlePoLookup = (po) => {
    const grn = selectableGrns.find((receive) => String(receive.poId) === String(po.id));
    if (grn) {
      handleGrnChange(String(grn.id));
      return;
    }
    setError(`No confirmed received GRN found for ${po.poNumber || 'this purchase order'}`);
  };

  const handleGrnChange = (selectedReceiveId) => {
    const receive = selectableGrns.find((item) => String(item.id) === String(selectedReceiveId));
    if (!receive) {
      setInvoiceId('');
      setSelectedReceiveId('');
      setGrnNumber('');
      setRefInvoiceNo('');
      setPoId('');
      loadPurchase('');
      return;
    }
    const po = purchaseOrders.find((order) => String(order.id) === String(receive.poId));
    // Invoices are optional metadata. The supplier invoice number is stored on the
    // PO (supplier_invoice_number); fall back to a linked invoice record if present.
    const invoice = (invoices || []).find((item) =>
      String(item.receiveId) === String(selectedReceiveId)
      || String(item.poId) === String(receive.poId)
    );
    setInvoiceId(invoice ? String(invoice.id) : '');
    setSelectedReceiveId(String(selectedReceiveId));
    setGrnNumber(receive.grnNumber || receive.receiveNumber || '');
    setRefInvoiceNo(
      po?.supplierInvoiceNumber
      || invoice?.invoiceNumber
      || receive.supplierInvoiceNumber
      || ''
    );
    setPoId(String(receive.poId || po?.id || invoice?.poId || ''));
    setSupplierId(String(receive.supplierId || po?.supplierId || invoice?.supplierId || ''));
    setSupplierName(receive.supplierName || po?.supplierName || invoice?.supplierName || '');
    fetchReceive(String(selectedReceiveId))
      .then((detail) => {
        const receiveItems = detail.items || [];
        setItems(receiveItems.map((item) => {
          const received = Number(item.receivedQuantity || 0);
          const alreadyReturned = Number(item.alreadyReturned || 0);
          return {
            receiveItemId: item.id,
            poItemId: item.poItemId,
            productId: item.productId,
            productName: item.productName,
            hsnNumber: item.hsnNumber,
            sizeCapacity: item.sizeCapacity,
            unitName: item.unitName,
            purchaseRate: Number(item.purchaseRate || 0),
            taxPercent: item.taxPercent ?? item.gstPercent ?? 0,
            ordered: Number(item.orderedQuantity || 0),
            received,
            alreadyReturned,
            maxQty: Math.max(received - alreadyReturned, 0),
            returnQty: 0,
          };
        }));
        setSupplierId(detail.supplierId || '');
        setSupplierName(detail.supplierName || '');
      })
      .catch(() => setError('Failed to load GRN products'))
      .finally(() => setLoadingItems(false));
  };

  const updateReturnQty = (idx, qty) => {
    setItems((prev) => {
      const updated = [...prev];
      const max = updated[idx].maxQty;
      const v = Number(qty);
      updated[idx] = { ...updated[idx], returnQty: Number.isNaN(v) ? 0 : Math.max(0, Math.min(v, max)) };
      return updated;
    });
  };

  const isTicked = (item) => item.maxQty > 0 && Number(item.returnQty) >= Number(item.maxQty);

  const toggleTick = (idx) => {
    setItems((prev) => {
      const updated = [...prev];
      const it = updated[idx];
      updated[idx] = { ...it, returnQty: Number(it.returnQty) >= it.maxQty ? 0 : it.maxQty };
      return updated;
    });
  };

  const returnableItems = items.filter((i) => i.maxQty > 0);
  const allTicked = returnableItems.length > 0 && returnableItems.every((i) => Number(i.returnQty) >= i.maxQty);

  const toggleAll = () => {
    setItems((prev) => prev.map((it) => ({ ...it, returnQty: allTicked ? 0 : it.maxQty })));
  };

  const calcTotal = () => items.reduce((s, i) => s + Number(i.returnQty || 0) * Number(i.purchaseRate || 0), 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedReceiveId || !poId) { setError('Select a received GRN first'); return; }
    if (!supplierId) { setError('Supplier is required'); return; }
    if (!reason.trim()) { setError('Reason is required'); return; }
    const selected = items.filter((i) => Number(i.returnQty) > 0);
    if (selected.length === 0) { setError('Enter return quantity for at least one product'); return; }
    for (const item of selected) {
      if (Number(item.returnQty) > Number(item.maxQty)) {
        setError(`Return quantity for ${item.productName} cannot exceed ${item.maxQty}`);
        return;
      }
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit({
        returnDate,
        supplierId: Number(supplierId),
        poId: Number(poId),
        invoiceId: Number(invoiceId),
        sourceType: selectedReceiveId ? 'GRN' : 'PO',
        sourceReceiveId: selectedReceiveId ? Number(selectedReceiveId) : null,
        reason: reason.trim(),
        notes,
        items: selected.map((i) => ({
          productId: Number(i.productId),
          quantity: Number(i.returnQty),
          purchaseRate: Number(i.purchaseRate || 0),
          taxPercent: Number(i.taxPercent || 0),
          receiveItemId: i.receiveItemId || null,
          poItemId: i.poItemId || null,
        })),
      });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create return');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const formContent = (
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && <div className="animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">{error}</div>}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="relative">
              <label className="mb-1 block text-xs font-semibold text-slate-600">Supplier *</label>
              <input
                list="purchase-return-suppliers"
                value={supplierSearch}
                onChange={(e) => {
                  const value = e.target.value;
                  setSupplierSearch(value);
                  const match = (suppliers || []).find((supplier) => String(supplier.supplierName) === value);
                  handleSupplierChange(match ? String(match.id) : '');
                  setSupplierOpen(true);
                }}
                onFocus={() => setSupplierOpen(true)}
                onBlur={() => setTimeout(() => setSupplierOpen(false), 150)}
                placeholder="Search and select supplier..."
                className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                required
              />
              {supplierOpen && filteredSuppliers.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                  {filteredSuppliers.map((supplier) => (
                    <button
                      type="button"
                      key={supplier.id}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setSupplierSearch(supplier.supplierName);
                        handleSupplierChange(String(supplier.id));
                        setSupplierOpen(false);
                      }}
                      className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-amber-50 hover:text-amber-700"
                    >
                      {supplier.supplierName}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="relative">
              <label className="mb-1 block text-xs font-semibold text-slate-600">GRN Number *</label>
              <input
                value={selectedReceiveId ? (grnNumber || selectedReceiveId) : (grnSearch || poNumber || '')}
                onFocus={() => setGrnOpen(true)}
                onBlur={() => setTimeout(() => setGrnOpen(false), 150)}
                onChange={(e) => {
                  const value = e.target.value;
                  setGrnSearch(value);
                  const match = selectableGrns.find((receive) => String(receive.grnNumber || receive.receiveNumber) === value);
                  const poMatch = purchaseOrders.find((order) => String(order.poNumber) === value);
                  if (match) {
                    setGrnOpen(false);
                    handleGrnChange(String(match.id));
                  } else if (poMatch) {
                    setGrnOpen(false);
                    handlePoLookup(poMatch);
                  }
                }}
                placeholder="Search and select GRN..."
                className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                required
              />
              {grnOpen && selectableGrns.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
                  {selectableGrns.map((receive) => (
                    <button
                      type="button"
                      key={receive.id}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setGrnSearch('');
                        setGrnOpen(false);
                        handleGrnChange(String(receive.id));
                      }}
                      className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-amber-50 hover:text-amber-700"
                    >
                      {receive.grnNumber || receive.receiveNumber}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Return Date *</label>
              <input type="date" value={returnDate} onChange={e => setReturnDate(e.target.value)} className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Reason *</label>
              <input type="text" value={reason} onChange={e => setReason(e.target.value)} className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" placeholder="e.g. Damaged, Wrong product" maxLength={100} required />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Invoice Number (from GRN)</label>
              <input type="text" value={refInvoiceNo || '—'} readOnly disabled
                className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 outline-none"
                placeholder="Auto-fetched from database" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
              <input type="text" value={notes} onChange={e => setNotes(e.target.value)}
                className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" placeholder="Optional notes" />
            </div>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-bold text-slate-800">
                Products from Purchase{' '}
                {poNumber && (
                  <span className="ml-1 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">
                    {poNumber}
                  </span>
                )}
              </h4>
            </div>

            {!poId ? (
              <div className="rounded-xl border-2 border-dashed border-slate-200 py-8 text-center text-sm text-slate-400">
                Select a purchase above — its products will load here.
              </div>
            ) : loadingItems ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-8 text-sm text-slate-500">
                <FiLoader className="animate-spin" /> Loading purchase products...
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-slate-200 py-8 text-center text-sm text-slate-400">
                No returnable products in this purchase.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-sm font-semibold capitalize text-slate-500 [&>th]:text-center">
                    <tr>
                      <th className="w-10 px-2 py-3 text-center">
                        <input type="checkbox" checked={allTicked}
                          ref={(el) => { if (el) el.indeterminate = !allTicked && items.some(i => Number(i.returnQty) > 0); }}
                          onChange={toggleAll}
                          title="Tick all for full return"
                          className="h-4 w-4 cursor-pointer accent-amber-600" />
                      </th>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-4 py-3 w-20 text-center">Ordered</th>
                      <th className="px-4 py-3 w-20 text-center">Received</th>
                      <th className="px-4 py-3 w-24 text-center">Returnable</th>
                      <th className="px-4 py-3 w-24 text-center">Return Qty</th>
                      <th className="px-4 py-3 w-24 text-center">Rate</th>
                      <th className="px-4 py-3 w-28 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item, idx) => (
                      <tr key={item.productId} className="hover:bg-amber-50/30">
                        <td className="px-2 py-3 text-center">
                          <input type="checkbox" checked={isTicked(item)}
                            onChange={() => toggleTick(idx)}
                            title="Tick for full returnable quantity"
                            className="h-4 w-4 cursor-pointer accent-amber-600" />
                        </td>
                        <td className="px-4 py-2 font-semibold text-slate-800">{item.productName}</td>
                        <td className="px-4 py-2 text-center text-slate-600">{item.ordered}</td>
                        <td className="px-4 py-2 text-center font-semibold text-green-600">{item.received}</td>
                        <td className="px-4 py-2 text-center font-semibold text-amber-600">{item.maxQty}</td>
                        <td className="px-4 py-2 text-center">
                          <input type="number" min="0" max={item.maxQty} value={item.returnQty}
                            onChange={e => updateReturnQty(idx, e.target.value)}
                            className="w-20 rounded-lg border border-slate-200 px-2 py-2 text-center text-xs outline-none focus:border-amber-500" />
                        </td>
                        <td className="px-4 py-2 text-center text-slate-600">{fmt(item.purchaseRate)}</td>
                        <td className="px-4 py-2 text-right font-semibold text-slate-800">{fmt(Number(item.returnQty || 0) * Number(item.purchaseRate || 0))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {items.length > 0 && (
              <div className="mt-3 flex justify-end">
                <div className="flex items-center justify-between gap-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-800">
                  <span>Total Return Value</span>
                  <span className="text-amber-600">{fmt(calcTotal())}</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className="cursor-pointer rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={submitting}
              className="cursor-pointer rounded-xl bg-amber-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all hover:-translate-y-0.5 hover:bg-amber-700 disabled:opacity-50">
              {submitting ? 'Creating...' : 'Create Return'}
            </button>
          </div>
        </form>
  );

  // Full-page mode — no popup, the page provides its own header/card.
  if (asPage) return formContent;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-4xl animate-slide-fade-in overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-slate-900">New Purchase Return</h3>
            <p className="mt-1 text-xs text-slate-500">Select a purchase — supplier and products auto-fill from it.</p>
          </div>
          <button className="cursor-pointer text-slate-400 hover:text-slate-600" onClick={onClose}><FiX className="text-xl" /></button>
        </div>

        {formContent}
      </div>
    </div>
  );
}

// ─── PurchaseReturnNew (full page, no popup) ────────────────────────────────
function PurchaseReturnNew() {
  const navigate = useNavigate();
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchSuppliers(), fetchProducts(), fetchInvoices()])
      .then(([s, p, i]) => {
        setSuppliers(Array.isArray(s) ? s : []);
        setProducts(Array.isArray(p) ? p : []);
        setInvoices(Array.isArray(i) ? i : []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (payload) => {
    await createReturn(payload);
    toast.success('Product returned successfully');
    navigate('/purchases/returns');
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="mb-4 flex justify-start sm:mb-5">
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition-all hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800 focus:outline-none focus:ring-4 focus:ring-amber-500/10 sm:px-5 sm:py-3"
          onClick={() => navigate('/purchases/returns')}
        >
          <FiArrowRight className="rotate-180 text-base transition-transform sm:text-lg" /> Back to Returns
        </button>
      </div>

      <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-slate-500">
            <FiLoader className="animate-spin text-xl" /> Loading...
          </div>
        ) : (
          <PurchaseReturnForm
            isOpen={true}
            asPage={true}
            onClose={() => navigate('/purchases/returns')}
            onSubmit={handleSubmit}
            suppliers={suppliers}
            products={products}
            invoices={invoices}
          />
        )}
      </div>
    </div>
  );
}

// ─── PurchaseReturnDetails (full page, no popup) ────────────────────────────
function PurchaseReturnDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    fetchReturn(id)
      .then(setDetail)
      .catch((err) => setNotice(err.response?.data?.message || 'Failed to load return details'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleConfirm = async () => {
    if (!window.confirm(`Confirm return ${detail.returnNumber}?`)) return;
    try {
      await confirmReturn(detail.id);
      setDetail((d) => ({ ...d, status: 'Confirmed' }));
      setNotice('Product return confirmed successfully — stock reduced');
      toast.success('Product return confirmed successfully — stock reduced');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to confirm product return';
      setNotice(msg);
      toast.error(msg);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center gap-2 py-20 text-slate-500"><FiLoader className="animate-spin text-xl" /> Loading...</div>;
  }

  if (!detail) {
    return <div className="py-20 text-center text-slate-500">Purchase return not found.</div>;
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="animate-slide-fade-in space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/purchases/returns')}
              className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
            >
              <FiArrowLeft className="text-base" /> Back to Returns
            </button>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">Return Number</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-slate-900">
                {detail.returnNumber || '—'}
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${detail.status === 'Confirmed' ? 'bg-green-50 text-green-600' : detail.status === 'Pending' ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-500'}`}
          >
            {detail.status}
          </span>
        </div>

        {notice && (
          <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            <span>{notice}</span>
            <button type="button" className="cursor-pointer text-amber-400 hover:text-amber-600" onClick={() => setNotice('')}><FiX /></button>
          </div>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <SectionHeading
            icon={FiBox}
            title="Returned Products"
            subtitle="Products included in this purchase return"
            action={
              (detail.items || []).length > 0 ? (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">
                  {(detail.items || []).length} {(detail.items || []).length === 1 ? 'item' : 'items'}
                </span>
              ) : null
            }
          />

          {(detail.items || []).length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-slate-200 px-6 py-12 text-center text-sm text-slate-400">
              No products are attached to this purchase return.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-[700px] w-full text-center text-sm">
                <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
                  <tr>
                    <th className="px-4 py-2.5">#</th>
                    <th className="px-4 py-2.5">Product</th>
                    <th className="px-4 py-2.5">Quantity</th>
                    <th className="px-4 py-2.5">Rate</th>
                    <th className="px-4 py-2.5">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detail.items.map((it, idx) => (
                    <tr key={it.id || idx} className="transition-colors hover:bg-amber-50/40">
                      <td className="px-4 py-3 text-center font-bold text-slate-400">{idx + 1}</td>
                      <td className="px-4 py-3 text-center font-semibold text-black">{it.productName}</td>
                      <td className="px-4 py-3 text-center text-black">{it.quantity}</td>
                      <td className="px-4 py-3 text-center text-slate-600">{fmt(it.purchaseRate)}</td>
                      <td className="px-4 py-3 text-center font-semibold text-slate-800">{fmt(it.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {detail.status === 'Pending' && (
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={handleConfirm}
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(22,163,74,0.3)] transition-all hover:-translate-y-0.5 hover:bg-green-700"
              >
                <FiCheckCircle className="text-base" /> Confirm Return
              </button>
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <SectionHeading
            icon={FiFileText}
            title="Return Information"
            subtitle="Basic details of this purchase return"
          />
          <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
            <InfoItem icon={FiHash} label="Return No" value={detail.returnNumber} />
            <InfoItem icon={FiClock} label="Return Date" value={detail.returnDate ? new Date(detail.returnDate).toLocaleDateString('en-IN') : '—'} />
            <InfoItem icon={FiTruck} label="Supplier" value={detail.supplierName} />
            <InfoItem icon={FiHash} label="Purchase" value={detail.poNumber} />
            <InfoItem icon={FiFileText} label="Invoice" value={detail.invoiceNumber} />
            <InfoItem icon={FiInfo} label="Reason" value={detail.reason} />
            <InfoItem icon={FiInfo} label="Notes" value={detail.notes} />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 px-5 py-4 text-white shadow-[0_8px_22px_rgba(217,119,6,0.25)]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-100">Total Return Value</p>
              <p className="mt-0.5 text-sm text-amber-50">Value of products in this purchase return</p>
            </div>
            <p className="text-2xl font-extrabold">{fmt(detail.totalAmount)}</p>
          </div>
        </section>
      </div>
    </div>
  );
}

// ─── PurchaseDashboard ──────────────────────────────────────────────────────
function PurchaseDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPurchaseDashboard()
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-20 text-slate-500">
        <FiLoader className="animate-spin text-xl" /> Loading dashboard...
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="py-20 text-center text-slate-500">Failed to load dashboard data.</div>
    );
  }

  return (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-4">
          <button
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
            onClick={() => navigate('/purchases/new-order')}
          >
            <FiPlus className="text-lg" /> New Purchase
          </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div onClick={() => navigate('/purchases/orders')} className="cursor-pointer rounded-2xl bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md border border-slate-100">
          <div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Total Purchases</p>
              <p className="mt-2 text-2xl font-bold text-slate-800">{stats.totalPO}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500">
              <FiShoppingCart className="text-xl text-white" />
            </div>
          </div>
        </div>
        <div onClick={() => navigate('/purchases/orders')} className="cursor-pointer rounded-2xl bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md border border-slate-100">
          <div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Pending POs</p>
              <p className="mt-2 text-2xl font-bold text-slate-800">{stats.pendingPO}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-400">
              <FiClock className="text-xl text-white" />
            </div>
          </div>
        </div>
        <div onClick={() => navigate('/purchases/orders')} className="cursor-pointer rounded-2xl bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md border border-slate-100">
          <div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Received</p>
              <p className="mt-2 text-2xl font-bold text-slate-800">{stats.receivedPO}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-500">
              <FiCheckCircle className="text-xl text-white" />
            </div>
          </div>
        </div>
        <div onClick={() => navigate('/purchases/payments')} className="cursor-pointer rounded-2xl bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md border border-slate-100">
          <div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Pending Payments</p>
              <p className="mt-2 text-2xl font-bold text-slate-800">{stats.pendingPayments}</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-400">
              <FiDollarSign className="text-xl text-white" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-100">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-bold text-slate-800">Recent Purchases</h3>
            <button onClick={() => navigate('/purchases/orders')}
              className="flex cursor-pointer items-center gap-1 text-sm font-medium text-amber-600 hover:text-amber-700">
              View All <FiArrowRight />
            </button>
          </div>
          {stats.recentPOs.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">No purchases yet.</p>
          ) : (
            <div className="space-y-3">
              {stats.recentPOs.map((po) => (
                <div key={po.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 hover:bg-amber-50/50">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{po.poNumber}</p>
                    <p className="text-xs text-slate-500">{po.supplierName} &middot; {new Date(po.poDate).toLocaleDateString('en-IN')}</p>
                  </div>
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    po.status === 'Received' ? 'bg-green-50 text-green-600' :
                    po.status === 'Cancelled' ? 'bg-red-50 text-red-500' :
                    'bg-amber-50 text-amber-600'
                  }`}>{po.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm border border-slate-100">
          <h3 className="mb-4 font-bold text-slate-800">Top Suppliers by Orders</h3>
          {stats.topSuppliers.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">No supplier data yet.</p>
          ) : (
            <div className="space-y-3">
              {stats.topSuppliers.map((s, i) => (
                <div key={s.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 hover:bg-amber-50/50">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-600">{i + 1}</span>
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{s.supplierName}</p>
                      <p className="text-xs text-slate-500">{s.poCount} orders</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── PurchaseOrderList ──────────────────────────────────────────────────────
function PurchaseOrderList() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSupplier, setFilterSupplier] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPO, setEditingPO] = useState(null);
  const [formError, setFormError] = useState('');
  const [receivePoId, setReceivePoId] = useState(null);
  const [notice, setNotice] = useState('');

  const fetchAll = async (params = {}) => {
    const {
      search: s = search,
      status: st = filterStatus,
      supplierId: sup = filterSupplier,
      from: f = filterFrom,
      to: t = filterTo,
    } = params;
    try {
      const [ordersRes, suppliersRes] = await Promise.all([
        fetchPurchaseOrders({ search: s, status: st, supplierId: sup, startDate: f || undefined, endDate: t || undefined }),
        fetchSuppliers()
      ]);
      setOrders(ordersRes);
      setSuppliers(suppliersRes);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setFilterStatus('');
    setFilterSupplier('');
    setFilterFrom('');
    setFilterTo('');
    setNotice('');
    fetchAll({ search: '', status: '', supplierId: '', from: '', to: '' });
  };

  useEffect(() => { fetchAll(); }, []);

  useEffect(() => {
    if (filterFrom && filterTo && filterFrom > filterTo) {
      setNotice('From date cannot be after To date');
      return;
    }
    if (search || filterStatus || filterSupplier || filterFrom || filterTo) {
      fetchAll();
    }
  }, [search, filterStatus, filterSupplier, filterFrom, filterTo]);

  const handleDelete = async (po) => {
    if (!window.confirm(`Delete Purchase ${po.poNumber}?`)) return;
    try {
      await deletePurchaseOrder(po.id);
      setNotice('Item purchase deleted successfully');
      toast.success('Item purchase deleted successfully');
      fetchAll();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete purchase';
      setNotice(msg);
      toast.error(msg);
    }
  };

  const handleStatusChange = async (po, status) => {
    try {
      await updatePOStatus(po.id, status);
      setNotice(`Purchase status updated to ${status} successfully`);
      toast.success(`Purchase status updated to ${status} successfully`);
      fetchAll();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update purchase status';
      setNotice(msg);
      toast.error(msg);
    }
  };

  const openAdd = () => { setEditingPO(null); setFormError(''); setModalOpen(true); };
  const openEdit = async (po) => {
    setFormError('');
    try {
      // Fetch full PO detail (with items) — list rows only have itemCount,
      // so without this the edit form would start empty and saving would
      // replace/delete existing products.
      const full = await fetchPurchaseOrder(po.id);
      setEditingPO(full);
    } catch {
      setEditingPO(po);
    }
    setModalOpen(true);
  };
  const closeModal = () => { setModalOpen(false); setEditingPO(null); setFormError(''); };

  const handleSubmit = async (payload) => {
    if (editingPO) {
      await updatePurchaseOrder(editingPO.id, payload);
      setNotice('Item purchase updated successfully');
      toast.success('Item purchase updated successfully');
    } else {
      await createPurchaseOrder(payload);
      setNotice('Item purchased successfully — stock updated');
      toast.success('Item purchased successfully — stock updated');
    }
    closeModal();
    fetchAll();
  };

  const handleReceive = async (payload) => {
    const result = await createReceive(payload);
    const grnNumber = result?.grnNumber || result?.receiveNumber;
    const invoiceMessage = payload.supplierInvoiceNumber ? ' — invoice number saved' : '';
    const msg = `Goods received successfully — GRN: ${grnNumber}${invoiceMessage}, stock updated`;
    setNotice(msg);
    toast.success(msg);
    setReceivePoId(null);
    fetchAll();
  };

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <span>{notice}</span>
          <button className="cursor-pointer text-amber-400 hover:text-amber-600" onClick={() => setNotice('')}><FiX /></button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-amber-500 focus-within:ring-4 focus-within:ring-amber-500/10 sm:max-w-md">
          <FiSearch className="shrink-0 text-slate-400" />
          <input
            type="text"
            className="min-w-0 flex-1 bg-transparent py-0.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search by PO number or supplier..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search purchase orders"
          />
        </div>
        <select
          className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="">All Status</option>
          {['Draft','Sent','Confirmed','Partially Received','Received','Cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
          value={filterSupplier}
          onChange={(e) => setFilterSupplier(e.target.value)}
          aria-label="Filter by supplier"
        >
          <option value="">All Suppliers</option>
          {suppliers.map(s => <option key={s.id} value={s.id}>{s.supplierName}</option>)}
        </select>
        <input
          type="date"
          value={filterFrom}
          max={filterTo || undefined}
          onChange={(e) => setFilterFrom(e.target.value)}
          aria-label="Filter from date"
          title="From date"
          className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
        />
        <input
          type="date"
          value={filterTo}
          min={filterFrom || undefined}
          onChange={(e) => setFilterTo(e.target.value)}
          aria-label="Filter to date"
          title="To date"
          className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
        />
        {(search || filterStatus || filterSupplier || filterFrom || filterTo) && (
          <button
            onClick={clearFilters}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-50 hover:text-red-500"
          >
            <FiX /> Clear
          </button>
        )}
        <button
          className="ml-auto flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
          onClick={() => navigate('/purchases/new-order')}
        >
          <FiPlus className="text-base" /> New Purchase
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <FiLoader className="animate-spin text-xl" /> Loading...
          </div>
        ) : orders.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">No purchases found. Create your first PO!</div>
        ) : (
          <table className="min-w-[1000px] w-full text-center text-sm">
            <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
              <tr>
                <th className="px-4 py-2.5">Invoice No</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Supplier</th>
                <th className="px-4 py-2.5">Items</th>
                <th className="px-4 py-2.5">Grand Total</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((po) => (
                <tr key={po.id} className="transition-colors hover:bg-amber-50/40">
                  <td className="px-4 py-2 text-center leading-5 text-black">{po.supplierInvoiceNumber || po.invoiceNumber || '—'}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{po.poDate ? new Date(po.poDate).toLocaleDateString('en-IN') : '—'}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{po.supplierName || '—'}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{po.itemCount ?? '—'}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{fmt(po.grandTotal)}</td>
                  <td className="px-4 py-2 text-center">
                    {['Confirmed', 'Partially Received'].includes(po.status) ? (
                      <button title="Click to update received quantity"
                        onClick={() => setReceivePoId(po.id)}
                        className={`cursor-pointer inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold hover:ring-2 hover:ring-amber-300 ${statusColor(po.status)}`}>
                        {po.status}
                      </button>
                    ) : (
                      <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusColor(po.status)}`}>
                        {po.status}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex items-center justify-center gap-1.5">
                      <button className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                        onClick={() => navigate(`/purchases/orders/${po.id}`)}>
                        <FiEye /> View
                      </button>
                      {['Draft','Sent'].includes(po.status) && (
                        <>
                          <button className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                            onClick={() => openEdit(po)}>
                            <FiEdit2 /> Edit
                          </button>
                          <button className="flex cursor-pointer items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100"
                            onClick={() => handleDelete(po)}>
                            <FiTrash2 /> Delete
                          </button>
                        </>
                      )}
                      {po.status === 'Draft' && (
                        <button className="flex cursor-pointer items-center rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-100"
                          onClick={() => handleStatusChange(po, 'Sent')}>Send</button>
                      )}
                      {po.status === 'Sent' && (
                        <button className="flex cursor-pointer items-center rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-600 hover:bg-green-100"
                          onClick={() => handleStatusChange(po, 'Confirmed')}>Confirm</button>
                      )}
                       {['Confirmed', 'Partially Received'].includes(po.status) && (
                         <>
                           <button className="flex cursor-pointer items-center gap-1 rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-600 hover:bg-green-100"
                             onClick={() => setReceivePoId(po.id)}>
                             <FiTruck /> Receive
                           </button>
                           <button className="flex cursor-pointer items-center gap-1 rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-500 hover:bg-gray-200"
                             onClick={() => handleStatusChange(po, 'Cancelled')}>
                             Cancel
                           </button>
                         </>
                       )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {receivePoId && (
        <PurchaseReceiveForm key={receivePoId} isOpen={!!receivePoId} onClose={() => setReceivePoId(null)} onSubmit={handleReceive} poId={receivePoId} />
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={closeModal}>
          <div className="max-h-[90vh] w-full max-w-5xl animate-slide-fade-in overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">{editingPO ? 'Edit Purchase' : 'New Purchase'}</h3>
              <button className="cursor-pointer text-slate-400 hover:text-slate-600" onClick={closeModal}><FiX className="text-xl" /></button>
            </div>
            {formError && <div className="mb-4 animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">{formError}</div>}
            <PurchaseOrderForm
              isOpen={true}
              onClose={closeModal}
              onSubmit={handleSubmit}
              editingPO={editingPO}
              suppliers={suppliers}
              setError={setFormError}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── PurchaseDetails ────────────────────────────────────────────────────────
function PurchaseDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [po, setPo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [receiveModal, setReceiveModal] = useState(false);
  const [notice, setNotice] = useState('');
  const [invFiles, setInvFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [invNoModal, setInvNoModal] = useState(false);
  const [invNoValue, setInvNoValue] = useState('');
  const [invNoSaving, setInvNoSaving] = useState(false);

  const refresh = () => fetchPurchaseOrder(id).then(setPo).catch(() => {});

  const refreshInvoiceFiles = async () => {
    try {
      const list = await fetchPOInvoiceFiles(id);
      setInvFiles(Array.isArray(list) ? list : []);
    } catch {
      setInvFiles([]);
    } finally {
      setFilesLoading(false);
    }
  };

  useEffect(() => {
    fetchPurchaseOrder(id)
      .then(setPo)
      .catch(() => {})
      .finally(() => setLoading(false));
    refreshInvoiceFiles();
  }, [id]);

  if (loading) {
    return <div className="flex items-center justify-center gap-2 py-20 text-slate-500"><FiLoader className="animate-spin text-xl" /> Loading...</div>;
  }

  if (!po) {
    return <div className="py-20 text-center text-slate-500">Purchase not found.</div>;
  }

  const totalOrdered = (po.items || []).reduce((s, i) => s + Number(i.quantity), 0);
  const totalReceived = (po.items || []).reduce((s, i) => s + Number(i.receivedQuantity || 0), 0);
  const totalPending = totalOrdered - totalReceived;

  const handleStatusChange = async (status) => {
    try {
      await updatePOStatus(id, status);
      setNotice(`Purchase status updated to ${status} successfully`);
      toast.success(`Purchase status updated to ${status} successfully`);
      refresh();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update purchase status';
      setNotice(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete ${po.poNumber}?`)) return;
    try {
      await deletePurchaseOrder(id);
      toast.success('Item purchase deleted successfully');
      navigate('/purchases/orders');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete purchase';
      setNotice(msg);
      toast.error(msg);
    }
  };

  const handleReceive = async (payload) => {
    const result = await createReceive(payload);
    const grnNumber = result?.grnNumber || result?.receiveNumber;
    const invoiceMessage = payload.supplierInvoiceNumber ? ' — invoice number saved' : '';
    const msg = `Goods received successfully — GRN: ${grnNumber}${invoiceMessage}, stock updated`;
    setNotice(msg);
    toast.success(msg);
    setReceiveModal(false);
    refresh();
  };

  const openInvNoModal = () => {
    setInvNoValue(po.supplierInvoiceNumber || '');
    setInvNoModal(true);
  };

  const handleInvNoSave = async (e) => {
    e.preventDefault();
    setInvNoSaving(true);
    try {
      await updatePOInvoiceNumber(id, invNoValue);
      setPo((p) => ({ ...p, supplierInvoiceNumber: invNoValue.trim() }));
      const msg = invNoValue.trim() ? 'Invoice number saved successfully' : 'Invoice number removed successfully';
      setNotice(msg);
      toast.success(msg);
      setInvNoModal(false);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save invoice number';
      setNotice(msg);
      toast.error(msg);
    } finally {
      setInvNoSaving(false);
    }
  };

  const handleFileSelect = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setUploadingFile(true);
    try {
      await uploadPOInvoiceFile(id, file);
      await refreshInvoiceFiles();
      setNotice('Invoice file uploaded successfully');
      toast.success('Invoice file uploaded successfully');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to upload invoice file';
      setNotice(msg);
      toast.error(msg);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleFileRemove = async (filename) => {
    if (!window.confirm('Remove this uploaded invoice?')) return;
    try {
      await deletePOInvoiceFile(id, filename);
      setInvFiles((f) => f.filter((x) => x.name !== filename));
      setNotice('Uploaded invoice removed successfully');
      toast.success('Uploaded invoice removed successfully');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to remove invoice file';
      setNotice(msg);
      toast.error(msg);
    }
  };

  const handlePrintFile = (file) => {
    if (!file) return;
    // Open the print window synchronously (inside the click) so pop-up
    // blockers allow it, then fill it once the file bytes arrive.
    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) { setNotice('Please allow pop-ups to print'); return; }
    w.document.write('<!DOCTYPE html><html><head><title>Invoice</title></head><body style="font-family:Arial,sans-serif;padding:24px;"><p>Loading invoice...</p></body></html>');
    w.document.close();
    fetchPOInvoiceFileBlob(id, file.name)
      .then((blob) => {
        const blobUrl = URL.createObjectURL(blob);
        const isImage = !!(file.isImage || (blob.type || '').startsWith('image/'));
        w.document.body.innerHTML = '';
        w.document.body.style.margin = '0';
        if (isImage) {
          const img = w.document.createElement('img');
          img.style.cssText = 'max-width:100%;display:block;margin:0 auto;';
          img.onload = () => setTimeout(() => { w.focus(); w.print(); }, 200);
          w.document.body.appendChild(img);
          img.src = blobUrl;
        } else {
          const frame = w.document.createElement('iframe');
          frame.style.cssText = 'width:100%;height:100vh;border:0;';
          frame.onload = () => setTimeout(() => {
            try {
              frame.contentWindow.focus();
              frame.contentWindow.print();
            } catch {
              w.focus();
              w.print();
            }
          }, 400);
          w.document.body.appendChild(frame);
          frame.src = blobUrl;
        }
      })
      .catch(() => {
        w.close();
        setNotice('Could not load invoice for printing');
      });
  };
  return (
    <div className="p-6 sm:p-8">
      <PurchaseDetailsView
        po={po}
        totalOrdered={totalOrdered}
        totalReceived={totalReceived}
        totalPending={totalPending}
        notice={notice}
        onDismissNotice={() => setNotice('')}
        onBack={() => navigate('/purchases/orders')}
        onOpenInvoiceNumber={openInvNoModal}
        onReceive={() => setReceiveModal(true)}
        invoiceFiles={invFiles}
        filesLoading={filesLoading}
        uploadingFile={uploadingFile}
        onFileSelect={handleFileSelect}
        onPrintFile={handlePrintFile}
        onFileRemove={handleFileRemove}
      />

      {receiveModal && (
        <PurchaseReceiveForm isOpen={receiveModal} onClose={() => setReceiveModal(false)} onSubmit={handleReceive} poId={id} />
      )}
      {invNoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={() => setInvNoModal(false)}>
          <div className="w-full max-w-md animate-slide-fade-in rounded-2xl bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">{po.supplierInvoiceNumber ? 'Edit Invoice Number' : 'Add Invoice Number'}</h3>
              <button className="cursor-pointer text-slate-400 hover:text-slate-600" onClick={() => setInvNoModal(false)}><FiX className="text-xl" /></button>
            </div>
            <form onSubmit={handleInvNoSave} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Supplier Invoice Number</label>
                <input type="text" value={invNoValue} onChange={e => setInvNoValue(e.target.value)} autoFocus
                  className="w-full rounded-xl border-[1.5px] border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
                  placeholder="e.g. SUP-2026-1042" maxLength={100} />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setInvNoModal(false)}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={invNoSaving}
                  className="cursor-pointer rounded-xl bg-amber-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all hover:-translate-y-0.5 hover:bg-amber-700 disabled:opacity-50">
                  {invNoSaving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

// ─── PurchaseReturnList ─────────────────────────────────────────────────────
function PurchaseReturnList() {
  const navigate = useNavigate();
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSupplier, setFilterSupplier] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [notice, setNotice] = useState('');

  const fetchAll = async (params = {}) => {
    const {
      search: term = search,
      status = filterStatus,
      supplierId = filterSupplier,
      from = filterFrom,
      to = filterTo,
    } = params;
    try {
      setLoading(true);
      const [returnsRes, suppliersRes] = await Promise.all([
        fetchReturns({ search: term, status, supplierId, startDate: from || undefined, endDate: to || undefined }),
        fetchSuppliers(),
      ]);
      setReturns(returnsRes);
      setSuppliers(suppliersRes);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const hasFilters = Boolean(search || filterStatus || filterSupplier || filterFrom || filterTo);

  const clearFilters = () => {
    setSearch('');
    setFilterStatus('');
    setFilterSupplier('');
    setFilterFrom('');
    setFilterTo('');
    setNotice('');
    fetchAll({ search: '', status: '', supplierId: '', from: '', to: '' });
  };

  useEffect(() => {
    fetchAll();
    // fetchAll reads the initial empty filter state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (filterFrom && filterTo && filterFrom > filterTo) {
      setNotice('From date cannot be after To date');
      return undefined;
    }
    if (!hasFilters) return undefined;
    const timer = setTimeout(() => fetchAll(), 350);
    return () => clearTimeout(timer);
    // fetchAll reads the current filter values listed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, filterStatus, filterSupplier, filterFrom, filterTo]);

  const handleConfirm = async (ret) => {
    if (!window.confirm(`Confirm return ${ret.returnNumber}?`)) return;
    try {
      await confirmReturn(ret.id);
      setNotice('Product return confirmed successfully — stock reduced');
      toast.success('Product return confirmed successfully — stock reduced');
      fetchAll();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to confirm product return';
      setNotice(msg);
      toast.error(msg);
    }
  };

  const handleCancel = async (ret) => {
    if (!window.confirm(`Cancel return ${ret.returnNumber}? This cannot be undone.`)) return;
    try {
      await cancelReturn(ret.id);
      setNotice('Product return cancelled successfully');
      toast.success('Product return cancelled successfully');
      fetchAll();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to cancel product return';
      setNotice(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="space-y-6 p-6 sm:p-8">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-amber-500 focus-within:ring-4 focus-within:ring-amber-500/10">
          <FiSearch className="shrink-0 text-slate-400" />
          <input type="text" className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400" placeholder="Search return number or supplier..." value={search} onChange={e => setSearch(e.target.value)} aria-label="Search purchase returns" />
        </div>
        <select className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition-all focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" value={filterStatus} onChange={e => setFilterStatus(e.target.value)} aria-label="Filter by return status">
          <option value="">All Status</option>
          {['Pending', 'Confirmed', 'Cancelled'].map(status => <option key={status} value={status}>{status}</option>)}
        </select>
        <select className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none transition-all focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" value={filterSupplier} onChange={e => setFilterSupplier(e.target.value)} aria-label="Filter by supplier">
          <option value="">All Suppliers</option>
          {suppliers.map(supplier => <option key={supplier.id} value={supplier.id}>{supplier.supplierName}</option>)}
        </select>
        <input type="date" value={filterFrom} max={filterTo || undefined} onChange={e => setFilterFrom(e.target.value)} aria-label="Filter from date" title="From date" className="rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
        <input type="date" value={filterTo} min={filterFrom || undefined} onChange={e => setFilterTo(e.target.value)} aria-label="Filter to date" title="To date" className="rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10" />
        {hasFilters && <button type="button" onClick={clearFilters} className="flex cursor-pointer items-center gap-1.5 rounded-xl border-[1.5px] border-amber-200 bg-amber-50 px-3 py-2.5 text-sm font-semibold text-amber-700 transition-colors hover:bg-amber-100"><FiX /> Clear Filters</button>}
        <button type="button" className="ml-auto flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]" onClick={() => navigate('/purchases/returns/new')}><FiPlus className="text-base" /> New Purchase Return</button>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <span>{notice}</span>
          <button className="cursor-pointer text-amber-400 hover:text-amber-600" onClick={() => setNotice('')}><FiX /></button>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500"><FiLoader className="animate-spin text-xl" /> Loading purchase returns...</div>
        ) : returns.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">{hasFilters ? 'No purchase returns match your filters.' : 'No purchase returns found. Create your first purchase return!'}</div>
        ) : (
          <table className="min-w-[800px] w-full text-center text-sm">
            <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
              <tr>
                <th className="px-4 py-2.5">Return No</th>
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Supplier</th>
                <th className="px-4 py-2.5">Amount</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {returns.map(ret => (
                <tr key={ret.id} className="transition-colors hover:bg-amber-50/40">
                  <td className="px-4 py-3 text-center leading-5 text-black">{ret.returnNumber}</td>
                  <td className="px-4 py-3 text-center leading-5 text-black">{ret.returnDate ? new Date(ret.returnDate).toLocaleDateString('en-IN') : '—'}</td>
                  <td className="px-4 py-3 text-center leading-5 text-black">{ret.supplierName || '—'}</td>
                  <td className="px-4 py-3 text-center leading-5 text-black">{fmt(ret.totalAmount)}</td>
                  <td className="px-4 py-3 text-center leading-5"><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${ret.status === 'Confirmed' ? 'bg-green-50 text-green-600' : ret.status === 'Pending' ? 'bg-amber-50 text-amber-600' : 'bg-slate-100 text-slate-500'}`}>{ret.status}</span></td>
                  <td className="px-4 py-3 leading-5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button type="button" className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100" onClick={() => navigate(`/purchases/returns/${ret.id}`)}><FiEye /> View</button>
                      {ret.status === 'Pending' && <button type="button" className="flex cursor-pointer items-center rounded-lg bg-green-50 px-2.5 py-1.5 text-xs font-semibold text-green-600 transition-colors hover:bg-green-100" onClick={() => handleConfirm(ret)}>Confirm</button>}
                      {ret.status === 'Pending' && <button type="button" className="flex cursor-pointer items-center rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-100" onClick={() => handleCancel(ret)}>Cancel</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ─── PaymentList ────────────────────────────────────────────────────────────
function PaymentList() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterSupplier, setFilterSupplier] = useState('');
  const [paymentModal, setPaymentModal] = useState(null);
  const [notice, setNotice] = useState('');

  const fetchAll = async () => {
    try {
      const [invRes, suppRes] = await Promise.all([
        fetchInvoices({ search, status: filterStatus, supplierId: filterSupplier }),
        fetchSuppliers()
      ]);
      setInvoices(invRes);
      setSuppliers(suppRes);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const handlePayment = async (payload) => {
    await createPayment(payload);
    setNotice('Supplier payment recorded successfully');
    toast.success('Supplier payment recorded successfully');
    setPaymentModal(null);
    fetchAll();
  };

  return (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-4">
          <button
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
            onClick={() => navigate('/purchases/new-order')}
          >
            <FiPlus className="text-lg" /> New Purchase
          </button>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <span>{notice}</span>
          <button className="cursor-pointer text-amber-400 hover:text-amber-600" onClick={() => setNotice('')}>X</button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex w-full items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 shadow-sm focus-within:border-amber-500 sm:w-[35%]">
          <FiSearch className="text-slate-400" />
          <input type="text" className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search invoice or supplier..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-amber-500" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Payment Status</option>
          {['Pending', 'Partially Paid', 'Paid', 'Overdue', 'Cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-amber-500" value={filterSupplier} onChange={e => setFilterSupplier(e.target.value)}>
          <option value="">All Suppliers</option>
          {suppliers.map(s => <option key={s.id} value={s.id}>{s.supplierName}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500"><FiLoader className="animate-spin text-xl" /> Loading...</div>
        ) : invoices.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">No invoices found.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-sm font-semibold capitalize text-slate-500 [&>th]:text-center">
              <tr>
                <th className="px-6 py-4">Invoice No</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Supplier</th>
                <th className="px-6 py-4">PO Ref</th>
                <th className="px-6 py-4 text-right">Amount</th>
                <th className="px-6 py-4 text-right">Paid</th>
                <th className="px-6 py-4 text-right">Balance</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.map(inv => {
                const paid = Number(inv.paidAmount || 0);
                const balance = Number(inv.grandTotal) - paid;
                return (
                  <tr key={inv.id} className="transition-colors hover:bg-amber-50/40">
                    <td className="px-6 py-4 font-semibold text-slate-800">{inv.invoiceNumber}</td>
                    <td className="px-6 py-4 text-slate-600">{new Date(inv.invoiceDate).toLocaleDateString('en-IN')}</td>
                    <td className="px-6 py-4 text-slate-600">{inv.supplierName}</td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-600">{inv.poNumber || '\u2014'}</td>
                    <td className="px-6 py-4 text-right font-semibold text-slate-800">{fmt(inv.grandTotal)}</td>
                    <td className="px-6 py-4 text-right font-semibold text-green-600">{fmt(paid)}</td>
                    <td className={`px-6 py-4 text-right font-semibold ${balance > 0 ? 'text-red-500' : 'text-green-600'}`}>{fmt(balance)}</td>
                    <td className="px-6 py-4"><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${paymentStatusColor(inv.paymentStatus)}`}>{inv.paymentStatus}</span></td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {inv.paymentStatus !== 'Paid' && inv.paymentStatus !== 'Cancelled' && (
                          <button className="flex cursor-pointer items-center gap-1 rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-600 hover:bg-green-100"
                            onClick={() => setPaymentModal(inv)}>
                            <FiDollarSign /> Pay
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {paymentModal && (
        <SupplierPaymentForm
          isOpen={true}
          onClose={() => setPaymentModal(null)}
          onSubmit={handlePayment}
          invoice={paymentModal}
          supplierId={paymentModal.supplierId}
        />
      )}
    </div>
  );
}

// ─── PurchaseHistory ────────────────────────────────────────────────────────
function PurchaseHistory() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPayment, setFilterPayment] = useState('');
  const [filterSupplier, setFilterSupplier] = useState('');
  const [notice, setNotice] = useState('');

  const fetchAll = async () => {
    try {
      const [ordersRes, invoicesRes, suppliersRes] = await Promise.all([
        fetchPurchaseOrders({ search, status: filterStatus, supplierId: filterSupplier }),
        fetchInvoices(),
        fetchSuppliers()
      ]);
      setOrders(ordersRes);
      setInvoices(invoicesRes);
      setSuppliers(suppliersRes);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const getInvoiceForPO = (poId) => invoices.find(i => i.poId === poId);

  const filteredOrders = orders.filter(po => {
    if (filterPayment) {
      const inv = getInvoiceForPO(po.id);
      if (filterPayment === 'Pending' && inv && inv.paymentStatus !== 'Pending') return false;
      if (filterPayment === 'Paid' && (!inv || inv.paymentStatus !== 'Paid')) return false;
      if (filterPayment === 'Partially Paid' && (!inv || inv.paymentStatus !== 'Partially Paid')) return false;
      if (!inv && filterPayment !== 'Pending') return false;
    }
    return true;
  });

  return (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-4">
          <button
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
            onClick={() => navigate('/purchases/new-order')}
          >
            <FiPlus className="text-lg" /> New Purchase
          </button>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <span>{notice}</span>
          <button className="cursor-pointer text-amber-400 hover:text-amber-600" onClick={() => setNotice('')}><FiX /></button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex w-full items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 shadow-sm focus-within:border-amber-500 sm:w-[35%]">
          <FiSearch className="text-slate-400" />
          <input type="text" className="w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search PO, invoice, supplier, product..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-amber-500" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">All Purchase Status</option>
          {['Draft','Sent','Confirmed','Partially Received','Received','Cancelled'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-amber-500" value={filterPayment} onChange={e => setFilterPayment(e.target.value)}>
          <option value="">All Payment Status</option>
          {['Pending', 'Partially Paid', 'Paid'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-amber-500" value={filterSupplier} onChange={e => setFilterSupplier(e.target.value)}>
          <option value="">All Suppliers</option>
          {suppliers.map(s => <option key={s.id} value={s.id}>{s.supplierName}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500"><FiLoader className="animate-spin text-xl" /> Loading...</div>
        ) : filteredOrders.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">No purchase records found.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-sm font-semibold capitalize text-slate-500 [&>th]:text-center">
              <tr>
                <th className="px-6 py-4">PO Number</th>
                <th className="px-6 py-4">Supplier</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Items</th>
                <th className="px-6 py-4">Purchase Status</th>
                <th className="px-6 py-4">Payment Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.map(po => {
                const inv = getInvoiceForPO(po.id);
                return (
                  <tr key={po.id} className="transition-colors hover:bg-amber-50/40">
                    <td className="px-6 py-4 font-semibold text-slate-800">{po.poNumber}</td>
                    <td className="px-6 py-4 text-slate-600">{po.supplierName}</td>
                    <td className="px-6 py-4 text-slate-600">{new Date(po.poDate).toLocaleDateString('en-IN')}</td>
                    <td className="px-6 py-4 text-slate-600">{po.itemCount}</td>
                    <td className="px-6 py-4"><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusColor(po.status)}`}>{po.status}</span></td>
                    <td className="px-6 py-4">
                      {inv ? (
                        <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${paymentStatusColor(inv.paymentStatus)}`}>{inv.paymentStatus}</span>
                      ) : (
                        <span className="text-xs text-slate-400">No Invoice</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-600 hover:bg-amber-100"
                          onClick={() => navigate(`/purchases/orders/${po.id}`)}>
                          <FiEye /> View
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ─── Named exports for routing ──────────────────────────────────────────────
export {
  PurchaseDashboard,
  PurchaseOrderList,
  PurchaseDetails,
  PurchaseHistory,
  PurchaseReturnList,
  PurchaseReturnNew,
  PurchaseReturnDetails,
  PaymentList,
};
