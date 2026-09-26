// ============================================================================
// Inward > Purchase Order module — domain constants
// ----------------------------------------------------------------------------
// Mirrors the rules already enforced by the existing purchase backend:
//   backend/controllers/purchaseOrderController.js
//   backend/sql/purchase_management_tables.sql
// This file is standalone (new module) — it does not import from the old
// purchase components, so the existing module stays untouched.
// ============================================================================

export const PO_STATUSES = Object.freeze([
  'Draft',
  'Sent',
  'Confirmed',
  'Partially Received',
  'Received',
  'Cancelled',
]);

export const PO_FILTER_STATUSES = Object.freeze(['', ...PO_STATUSES]);

// Backend rule: only Draft/Sent POs can be edited (updatePurchaseOrder).
export const PO_EDITABLE_STATUSES = Object.freeze(['Draft', 'Sent']);

// Backend rule: only Draft POs can be deleted (deletePurchaseOrder).
export const PO_DELETABLE_STATUSES = Object.freeze(['Draft']);

// Backend VALID_STATUSES for PUT /purchase-orders/:id/status.
export const PO_STATUS_TRANSITIONS = Object.freeze({
  Draft: ['Sent', 'Cancelled'],
  Sent: ['Confirmed', 'Cancelled'],
  Confirmed: ['Partially Received', 'Received', 'Cancelled'],
  'Partially Received': ['Received', 'Cancelled'],
  Received: [],
  Cancelled: [],
});

export const PAYMENT_METHODS = Object.freeze(['Cash', 'Bank Transfer', 'UPI', 'Cheque']);

export const PO_STATUS_STYLES = Object.freeze({
  Draft: 'bg-slate-100 text-slate-600',
  Sent: 'bg-blue-50 text-blue-600',
  Confirmed: 'bg-indigo-50 text-indigo-600',
  'Partially Received': 'bg-amber-50 text-amber-600',
  Received: 'bg-green-50 text-green-600',
  Cancelled: 'bg-red-50 text-red-500',
});

export function canEditPO(status) {
  return PO_EDITABLE_STATUSES.includes(status);
}

export function canDeletePO(status) {
  return PO_DELETABLE_STATUSES.includes(status);
}

export const PO_CANCELABLE_STATUSES = Object.freeze(['Draft', 'Sent', 'Confirmed', 'Partially Received']);

export function canCancelPO(status) {
  return PO_CANCELABLE_STATUSES.includes(status);
}

// Allowed next statuses for the status-change dropdown (same VALID_STATUSES,
// but restricted to sensible forward transitions in the UI).
export function nextStatusesFor(current) {
  return PO_STATUS_TRANSITIONS[current] || [];
}

export function statusStyle(status) {
  return PO_STATUS_STYLES[status] || 'bg-slate-100 text-slate-600';
}
