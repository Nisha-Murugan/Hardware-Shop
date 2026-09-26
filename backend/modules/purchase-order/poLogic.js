// ============================================================================
// Inward > Purchase Order module — backend domain logic (pure functions)
// ----------------------------------------------------------------------------
// Extracted from backend/controllers/purchaseOrderController.js so the new
// Inward module has its own documented logic copy. Nothing here is wired
// into server.js — existing routes/controllers are untouched. A future
// inward-specific route can require this file instead of duplicating rules.
//
// Rules covered:
//  - PO number format PO-YYYYMM-XXXX (generatePONumber)
//  - status enum + edit/delete/transition guards
//  - item validation + amount/discount/gst math
//  - list-filter builder (status, supplierId, search, dates)
// ============================================================================

const VALID_STATUSES = ['Draft', 'Sent', 'Confirmed', 'Partially Received', 'Received', 'Cancelled'];
const EDITABLE_STATUSES = ['Draft', 'Sent'];
const DELETABLE_STATUSES = ['Draft'];

const STATUS_TRANSITIONS = {
  Draft: ['Sent', 'Cancelled'],
  Sent: ['Confirmed', 'Cancelled'],
  Confirmed: ['Partially Received', 'Received', 'Cancelled'],
  'Partially Received': ['Received', 'Cancelled'],
  Received: [],
  Cancelled: [],
};

function generatePONumber(count) {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `PO-${y}${m}-${String(count).padStart(4, '0')}`;
}

function round2(v) {
  return Math.round(Number(v) * 100) / 100;
}

function validateItems(items) {
  if (!Array.isArray(items) || items.length === 0) return 'At least one item is required';
  for (const item of items) {
    if (!item.productId || !item.quantity || Number(item.quantity) <= 0) {
      return 'Each item needs a valid product and quantity > 0';
    }
  }
  return null;
}

function normalizeItem(item) {
  const purchaseRate = Number(item.purchaseRate || 0);
  const gstPercent = Number(item.gstPercent || item.taxPercent || 0);
  const discountPercent = Number(item.discountPercent || 0);
  const taxPercent =
    item.taxPercent === '' || item.taxPercent === null || item.taxPercent === undefined
      ? null
      : Number(item.taxPercent);
  const hsnNumber = item.hsnNumber ? String(item.hsnNumber).trim() : '';
  const quantity = Number(item.quantity);
  const amount = purchaseRate * quantity;
  return { purchaseRate, gstPercent, discountPercent, taxPercent, hsnNumber, quantity, amount };
}

function summarizeItems(items) {
  let subTotal = 0;
  let discountAmount = 0;
  let gstAmount = 0;
  for (const raw of items) {
    const it = normalizeItem(raw);
    const discount = (it.amount * it.discountPercent) / 100;
    const gst = ((it.amount - discount) * it.gstPercent) / 100;
    subTotal += it.amount;
    discountAmount += discount;
    gstAmount += gst;
  }
  return { subTotal: round2(subTotal), discountAmount: round2(discountAmount), gstAmount: round2(gstAmount) };
}

function canEdit(status) {
  return EDITABLE_STATUSES.includes(status);
}

function canDelete(status) {
  return DELETABLE_STATUSES.includes(status);
}

function nextStatuses(current) {
  return STATUS_TRANSITIONS[current] || [];
}

function isValidStatus(status) {
  return VALID_STATUSES.includes(status);
}

// WHERE-clause builder mirroring getAllPurchaseOrders filters.
function buildListFilter({ status, supplierId, search, startDate, endDate } = {}) {
  const params = [];
  const filters = [];
  if (status) {
    filters.push('po.status = ?');
    params.push(status);
  }
  if (supplierId) {
    filters.push('po.supplier_id = ?');
    params.push(supplierId);
  }
  if (startDate) {
    filters.push('po.po_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    filters.push('po.po_date <= ?');
    params.push(endDate);
  }
  if (search) {
    filters.push('(po.po_number LIKE ? OR s.supplier_name LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  return { where: filters.length ? `WHERE ${filters.join(' AND ')}` : '', params };
}

module.exports = {
  VALID_STATUSES,
  EDITABLE_STATUSES,
  DELETABLE_STATUSES,
  STATUS_TRANSITIONS,
  generatePONumber,
  round2,
  validateItems,
  normalizeItem,
  summarizeItems,
  canEdit,
  canDelete,
  nextStatuses,
  isValidStatus,
  buildListFilter,
};
