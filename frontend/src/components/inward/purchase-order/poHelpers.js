// ============================================================================
// Inward > Purchase Order module — pure helpers (totals, validation, mapping)
// ----------------------------------------------------------------------------
// Logic analyzed from:
//  - frontend/src/components/purchase/PurchaseOrderWizard.jsx (totals, merge,
//    product defaults, supplier-state GST split)
//  - frontend/src/components/purchase/Purchase.jsx (PurchaseOrderForm rules)
//  - backend/controllers/purchaseOrderController.js (amount/discount/gst math)
//  - frontend/src/utils/gstCalculator.js (calculateGST / resolveSupplyState)
// ============================================================================
import { calculateGST, round2, resolveSupplyState } from '../../../utils/gstCalculator';

export const fmtINR = (v) =>
  `\u20B9${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

export function todayISO() {
  return new Date().toISOString().split('T')[0];
}

export function toDateInput(value) {
  if (!value) return '';
  return String(value).split('T')[0];
}

// --- Product defaults (same source as wizard: Product master) ---------------
export function productDefaults(products, productId) {
  const prod = (products || []).find((p) => String(p.id) === String(productId));
  if (!prod) {
    return { purchaseRate: 0, taxPercent: '', hsnNumber: '', discountPercent: 0, sizeCapacity: '', unitId: '' };
  }
  return {
    purchaseRate: prod.purchasePrice || 0,
    taxPercent: prod.taxPercent ?? prod.gstPercent ?? '',
    hsnNumber: prod.hsnNumber || '',
    discountPercent: prod.discountPercent || 0,
    sizeCapacity: prod.sizeCapacity || '',
    unitId: prod.unitId ?? prod.unit_id ?? '',
  };
}

export function productUnitId(products, productId) {
  return productDefaults(products, productId).unitId || '';
}

export function productNameOf(products, productId) {
  const prod = (products || []).find((p) => String(p.id) === String(productId));
  return prod?.productName || '';
}

// --- Item list helpers -------------------------------------------------------
export function blankPOItem() {
  return {
    productId: '',
    quantity: 1,
    unitId: '',
    sizeCapacity: '',
    purchaseRate: 0,
    taxPercent: '',
    hsnNumber: '',
    discountPercent: 0,
  };
}

// Merge rule from wizard: picking an already-listed product increments qty.
export function addOrIncrementItem(items, next) {
  const idx = items.findIndex((i) => String(i.productId) === String(next.productId) && next.productId);
  if (idx !== -1 && next.productId) {
    return items.map((it, i) =>
      i === idx
        ? { ...it, quantity: Number(it.quantity || 0) + Number(next.quantity || 1) }
        : it
    );
  }
  return [...items, next];
}

export function validatePOItems(items) {
  if (!Array.isArray(items) || items.length === 0) return 'Add at least one product';
  for (const item of items) {
    if (!item.productId || !item.quantity || Number(item.quantity) <= 0) {
      return 'Each item needs a valid product and quantity > 0';
    }
  }
  return '';
}

// --- Supplier / GST ----------------------------------------------------------
export function supplierStateOf(supplier) {
  if (!supplier) return '';
  return resolveSupplyState(supplier.state, supplier.address, supplier.gstNumber);
}

// Same math as backend createPurchaseOrder + wizard calcTotals:
// amount = rate*qty, discount on amount, gst on (amount-discount),
// CGST+SGST when shop/supplier same state else IGST.
export function calcPOTotals(items, shopState, supplierState, extra = {}) {
  const list = (items || []).map((item) => ({
    quantity: Number(item.quantity) || 0,
    unitRate: Number(item.purchaseRate || 0),
    discountPercent: Number(item.discountPercent) || 0,
    taxPercent: Number(item.taxPercent ?? item.gstPercent ?? 0),
  }));
  const gst = calculateGST(list, 0, shopState, supplierState);
  const subTotal = round2(
    (items || []).reduce((s, it) => s + Number(it.quantity || 0) * Number(it.purchaseRate || 0), 0)
  );
  const discountAmount = round2(
    (items || []).reduce(
      (s, it) => s + Number(it.quantity || 0) * Number(it.purchaseRate || 0) * (Number(it.discountPercent || 0) / 100),
      0
    )
  );
  const transport = round2(extra.transportCharge || 0);
  const other = round2(extra.otherCharges || 0);
  return {
    subTotal,
    discountAmount,
    taxAmount: gst.totalTax,
    cgst: gst.cgst,
    sgst: gst.sgst,
    igst: gst.igst,
    isSameState: gst.isSameState,
    grandTotal: round2(gst.taxableAmount + gst.totalTax + transport + other),
  };
}

// Single distinct tax rate → "@ x%" suffix on CGST/SGST/IGST rows (wizard rule).
export function taxRateSuffix(items) {
  const rates = [...new Set((items || []).map((i) => Number(i.taxPercent ?? i.gstPercent ?? 0)).filter((r) => r > 0))];
  if (rates.length !== 1) return { cgst: '', igst: '' };
  return { cgst: ` @ ${round2(rates[0] / 2)}%`, igst: ` @ ${rates[0]}%` };
}

// --- API payload mapping (backend create/update shape) -----------------------
export function toCreatePayload({ poDate, supplierId, expectedDeliveryDate, paymentTerms, notes, transportCharge, otherCharges, paymentMethod, items }) {
  return {
    poDate,
    supplierId: Number(supplierId),
    expectedDeliveryDate: expectedDeliveryDate || null,
    paymentTerms: paymentTerms || '',
    notes: notes || '',
    transportCharge: Number(transportCharge || 0),
    otherCharges: Number(otherCharges || 0),
    paymentMethod: paymentMethod || '',
    items: (items || []).map((i) => ({
      productId: Number(i.productId),
      quantity: Number(i.quantity),
      unitId: i.unitId ? Number(i.unitId) : null,
      purchaseRate: Number(i.purchaseRate || 0),
      taxPercent: i.taxPercent === '' || i.taxPercent == null ? null : Number(i.taxPercent),
      hsnNumber: i.hsnNumber ? String(i.hsnNumber).trim() : '',
      discountPercent: Number(i.discountPercent || 0),
    })),
  };
}

export function fromPODetail(po) {
  if (!po) return null;
  return {
    poDate: toDateInput(po.poDate) || todayISO(),
    supplierId: po.supplierId ? String(po.supplierId) : '',
    expectedDeliveryDate: toDateInput(po.expectedDeliveryDate),
    paymentTerms: po.paymentTerms || '',
    notes: po.notes || '',
    items: (po.items || []).map((i) => ({
      productId: i.productId ? String(i.productId) : '',
      quantity: i.quantity ?? 1,
      unitId: i.unitId ? String(i.unitId) : '',
      sizeCapacity: i.sizeCapacity || '',
      purchaseRate: i.purchaseRate || 0,
      taxPercent: i.taxPercent ?? i.gstPercent ?? '',
      hsnNumber: i.hsnNumber || '',
      discountPercent: i.discountPercent || 0,
    })),
  };
}
