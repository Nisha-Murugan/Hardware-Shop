// ============================================================================
// Inward > Purchase Order — details (header, items, receives, status change)
// ----------------------------------------------------------------------------
// Read model mirrors backend getPurchaseOrderById: header + items (with
// receivedQuantity) + receives list. Status change uses PUT :id/status.
// ============================================================================
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  FiArrowLeft, FiLoader, FiEdit2, FiTrash2, FiShoppingCart, FiFileText,
  FiTruck, FiCalendar, FiClock, FiInfo, FiBox, FiCheckCircle, FiHash,
} from 'react-icons/fi';
import { getPurchaseOrder, changePurchaseOrderStatus, removePurchaseOrder } from './purchaseOrderService';
import { canDeletePO, canEditPO, nextStatusesFor, statusStyle } from './poConstants';
import { fmtINR } from './poHelpers';
import { toast } from '../../Toast';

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

const STATUS_DOT_STYLES = {
  Draft: 'bg-slate-400',
  Sent: 'bg-blue-500',
  Confirmed: 'bg-indigo-500',
  'Partially Received': 'bg-amber-500',
  Received: 'bg-green-500',
  Cancelled: 'bg-red-500',
};

function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(status)}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT_STYLES[status] || 'bg-slate-400'}`} />
      {status || '—'}
    </span>
  );
}

function SectionHeading({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
          <Icon className="text-base" />
        </div>
        <div>
          <h2 className="text-base font-bold tracking-wide text-black sm:text-lg">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function InfoItem({ icon: Icon, label, value }) {
  const displayValue = value === null || value === undefined || value === '' ? '—' : value;
  return (
    <div className="flex items-start gap-3 rounded-xl p-2 transition hover:bg-slate-50">
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
        <Icon className="text-base" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-bold text-slate-700">{label}</p>
        <div className="mt-0.5 break-words text-sm text-slate-600">{displayValue}</div>
      </div>
    </div>
  );
}

export default function PurchaseOrderDetails() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [po, setPo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [changing, setChanging] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setPo(await getPurchaseOrder(id));
    } catch {
      toast.error('Failed to load purchase order');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const onStatus = async (status) => {
    if (!status || status === po.status) return;
    setChanging(true);
    try {
      await changePurchaseOrderStatus(id, status);
      toast.success(`Status changed to ${status}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status change failed');
    } finally {
      setChanging(false);
    }
  };

  const onDelete = async () => {
    if (!window.confirm('Delete this Draft PO?')) return;
    try {
      await removePurchaseOrder(id);
      toast.success('Purchase Order deleted');
      navigate('/inward/purchase-orders');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed (only Draft POs can be deleted)');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
        <FiLoader className="animate-spin" /> Loading purchase order...
      </div>
    );
  }

  if (!po) {
    return <p className="py-16 text-center text-sm text-slate-400">Purchase Order not found.</p>;
  }

  const next = nextStatusesFor(po.status);
  const items = Array.isArray(po.items) ? po.items : [];
  const receives = Array.isArray(po.receives) ? po.receives : [];
  const totalQuantity = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const receivedQuantity = items.reduce((sum, item) => sum + (Number(item.receivedQuantity) || 0), 0);
  const pendingQuantity = Math.max(totalQuantity - receivedQuantity, 0);
  const hasTaxBreakup = Number(po.cgstAmount) > 0 || Number(po.sgstAmount) > 0 || Number(po.igstAmount) > 0;
  const taxBreakdownRows = [
    ['CGST', Number(po.cgstAmount) || 0],
    ['SGST', Number(po.sgstAmount) || 0],
    ['IGST', Number(po.igstAmount) || 0],
  ].filter(([, value]) => value > 0);
  const summaryRows = [
    ['Sub Total', fmtINR(po.subTotal)],
    ['Discount', Number(po.discountAmount) > 0 ? `-${fmtINR(po.discountAmount)}` : fmtINR(po.discountAmount)],
    ...taxBreakdownRows.map(([label, value]) => [label, fmtINR(value)]),
    [hasTaxBreakup ? 'Total Tax / GST' : 'GST / Tax', fmtINR(po.gstAmount)],
    ['Transport', fmtINR(po.transportCharge)],
    ['Other Charges', fmtINR(po.otherCharges)],
    ['Round Off', fmtINR(po.roundOff)],
    ['Grand Total', fmtINR(po.grandTotal)],
  ];

  return (
    <div className="animate-slide-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/inward/purchase-orders')}
            className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
          >
            <FiArrowLeft className="text-base" /> Back to Purchase Orders
          </button>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">Purchase Order</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              <h2 className="font-mono text-lg font-bold text-slate-900">{po.poNumber || '—'}</h2>
              <StatusBadge status={po.status} />
            </div>
            <p className="mt-0.5 truncate text-sm text-slate-500">
              {po.supplierName || 'Supplier not set'} <span className="mx-1">·</span> {formatDate(po.poDate)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canEditPO(po.status) && (
            <button
              type="button"
              onClick={() => navigate(`/inward/purchase-orders/${id}/edit`)}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(234,88,12,0.35)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-orange-700 hover:shadow-[0_8px_22px_rgba(234,88,12,0.4)]"
            >
              <FiEdit2 className="text-base" /> Edit
            </button>
          )}
          {canDeletePO(po.status) && (
            <button
              type="button"
              onClick={onDelete}
              className="flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-500 transition-all duration-300 hover:-translate-y-0.5 hover:bg-red-500 hover:text-white"
            >
              <FiTrash2 className="text-base" /> Delete
            </button>
          )}
        </div>
      </div>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <SectionHeading
          icon={FiShoppingCart}
          title="Product Information"
          subtitle="Products included in this purchase order"
          action={<span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">{items.length} {items.length === 1 ? 'item' : 'items'}</span>}
        />

        {items.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-slate-200 px-6 py-12 text-center text-sm text-slate-400">
            No products are attached to this purchase order.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-[900px] w-full text-center text-sm">
              <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
                <tr>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">HSN</th>
                  <th className="px-4 py-2.5">Quantity</th>
                  <th className="px-4 py-2.5">Received</th>
                  <th className="px-4 py-2.5">Pending</th>
                  <th className="px-4 py-2.5">Rate</th>
                  <th className="px-4 py-2.5">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const quantity = Number(item.quantity) || 0;
                  const received = Number(item.receivedQuantity) || 0;
                  const pending = Math.max(quantity - received, 0);

                  return (
                    <tr key={item.id} className="transition-colors hover:bg-amber-50/40">
                      <td className="px-4 py-3 text-center font-semibold text-black">{item.productName || `#${item.productId}`}</td>
                      <td className="px-4 py-3 text-center font-mono text-xs text-slate-600">{item.hsnNumber || '—'}</td>
                      <td className="px-4 py-3 text-center text-black">
                        {quantity}{item.unitName ? ` ${item.unitName}` : ''}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold text-green-600">{received}</td>
                      <td className="px-4 py-3 text-center font-semibold text-amber-600">{pending}</td>
                      <td className="px-4 py-3 text-center text-slate-600">{fmtINR(item.purchaseRate)}</td>
                      <td className="px-4 py-3 text-center font-semibold text-black">{fmtINR(item.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <SectionHeading
          icon={FiFileText}
          title="Order Summary"
          subtitle="Amounts saved with this purchase order"
          action={<span className="text-sm font-bold text-orange-600">Grand Total: {fmtINR(po.grandTotal)}</span>}
        />

        <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-100 bg-slate-50/50">
          {summaryRows.map(([label, value]) => {
            const isTax = ['CGST', 'SGST', 'IGST', 'Total Tax / GST', 'GST / Tax'].includes(label);
            const isGrandTotal = label === 'Grand Total';
            return (
              <div key={label} className={`flex items-center justify-between gap-4 px-4 py-3 ${isGrandTotal ? 'bg-amber-50/70' : ''}`}>
                <span className={`text-sm font-semibold ${isGrandTotal ? 'text-orange-700' : label === 'Discount' ? 'text-red-500' : isTax ? 'text-amber-700' : 'text-slate-600'}`}>{label}</span>
                <span className={`text-sm font-bold ${isGrandTotal ? 'text-lg text-orange-700' : label === 'Discount' ? 'text-red-500' : isTax ? 'text-amber-700' : 'text-slate-900'}`}>{value}</span>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 px-5 py-4 text-white shadow-[0_8px_22px_rgba(217,119,6,0.25)]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-100">Total payable</p>
            <p className="mt-0.5 text-sm text-amber-50">Includes product value, taxes, transport and other charges</p>
          </div>
          <p className="text-2xl font-extrabold">{fmtINR(po.grandTotal)}</p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-amber-50 px-4 py-3">
            <p className="text-xs font-semibold text-amber-700">Products</p>
            <p className="mt-1 text-lg font-bold text-amber-900">{items.length}</p>
          </div>
          <div className="rounded-xl bg-green-50 px-4 py-3">
            <p className="text-xs font-semibold text-green-700">Received Quantity</p>
            <p className="mt-1 text-lg font-bold text-green-900">{receivedQuantity}</p>
          </div>
          <div className="rounded-xl bg-orange-50 px-4 py-3">
            <p className="text-xs font-semibold text-orange-700">Pending Quantity</p>
            <p className="mt-1 text-lg font-bold text-orange-900">{pendingQuantity}</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <SectionHeading icon={FiTruck} title="Order Information" subtitle="Supplier, delivery and payment details" />
        <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
          <InfoItem icon={FiHash} label="PO Number" value={po.poNumber} />
          <InfoItem icon={FiCalendar} label="PO Date" value={formatDate(po.poDate)} />
          <InfoItem icon={FiTruck} label="Supplier" value={po.supplierName} />
          <InfoItem icon={FiClock} label="Expected Delivery" value={formatDate(po.expectedDeliveryDate)} />
          <InfoItem icon={FiFileText} label="Payment Terms" value={po.paymentTerms} />
          <InfoItem icon={FiCheckCircle} label="Payment Method" value={po.paymentMethod} />
          <InfoItem icon={FiHash} label="Supplier Invoice" value={po.supplierInvoiceNumber} />
          <InfoItem icon={FiInfo} label="Notes" value={po.notes} />
        </div>
      </section>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <SectionHeading
            icon={FiCheckCircle}
            title="Status & Actions"
            subtitle="Move this purchase order through its workflow"
            action={<StatusBadge status={po.status} />}
          />
          {next.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
              No further status changes are available for “{po.status}”.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {next.map((status) => (
                <button
                  key={status}
                  type="button"
                  disabled={changing}
                  onClick={() => onStatus(status)}
                  className={`cursor-pointer rounded-xl border px-4 py-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    status === 'Cancelled'
                      ? 'border-red-200 bg-red-50 text-red-600 hover:bg-red-100'
                      : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                  }`}
                >
                  Mark as {status}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <SectionHeading
            icon={FiBox}
            title="GRN History"
            subtitle="GRN numbers generated for goods received against this order"
            action={<span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{receives.length}</span>}
          />
          {receives.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
              No goods receipts have been recorded yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {receives.map((receipt) => (
                <li key={receipt.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800">GRN</p>
                    <p className="mt-0.5 text-xs text-slate-500">{formatDate(receipt.receiveDate)}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 shadow-sm">
                    {receipt.status || '—'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

    </div>
  );
}
