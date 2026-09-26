// Shared formatting helpers used across the sales (and other) modules.
// Keep these here instead of redefining them in every component.

export const fmt = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

export const paymentBadge = (status) => {
  switch (status) {
    case 'Paid': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Partial': return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'Credit': return 'bg-orange-50 text-orange-700 border-orange-200';
    case 'Unpaid': return 'bg-red-50 text-red-600 border-red-200';
    default: return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};

// Exact payment word for a sale. Older rows may have an empty payment_status,
// so derive it from the amounts: fully covered -> Paid, some amount -> Partial,
// nothing collected -> Unpaid.
export const saleStatusFor = (sale = {}) => {
  if (sale.paymentStatus) return sale.paymentStatus;
  const total = Number(sale.totalAmount ?? sale.grandTotal ?? 0);
  const paid = Number(sale.paidAmount ?? 0);
  const balance = Number(sale.balanceAmount ?? (total - paid));
  if (total > 0 && balance <= 0) return 'Paid';
  if (paid > 0) return 'Partial';
  return 'Unpaid';
};
