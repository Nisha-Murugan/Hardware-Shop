import { FiX, FiLoader, FiShoppingCart, FiFileText, FiBox } from 'react-icons/fi';
import { statusStyle } from './poConstants';
import { fmtINR } from './poHelpers';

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

function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(status)}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {status || '—'}
    </span>
  );
}

export default function PreviousOrderPreview({ detail, loading, onClose }) {
  if (!loading && !detail) return null;

  const items = Array.isArray(detail?.items) ? detail.items : [];
  const receives = Array.isArray(detail?.receives) ? detail.receives : [];
  const totalQuantity = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const receivedQuantity = items.reduce((sum, item) => sum + (Number(item.receivedQuantity) || 0), 0);
  const pendingQuantity = Math.max(totalQuantity - receivedQuantity, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/70 p-0 backdrop-blur-sm" onClick={onClose}>
      {/* Full-screen panel — same size/placement as the Supplier module popup */}
      <div
        className="flex h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:m-4 sm:h-[calc(100dvh-2rem)]"
        onClick={(event) => event.stopPropagation()}
        style={{ marginLeft: '16rem', maxWidth: 'calc(100vw - 16rem)' }}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-amber-50 to-orange-50/50 px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">Read-only previous order</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 className="font-mono text-xl font-extrabold text-orange-600">{detail?.poNumber || 'Loading...'}</h2>
              {detail && <StatusBadge status={detail.status} />}
            </div>
            {detail && <p className="mt-1 text-sm text-slate-500">{detail.supplierName || 'Supplier not set'} · {formatDate(detail.poDate)}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={loading} aria-label="Close previous order details" className="cursor-pointer rounded-lg p-2 text-slate-400 transition hover:bg-white hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50">
            <FiX className="text-xl" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-slate-500"><FiLoader className="animate-spin text-xl" /> Loading previous order details...</div>
          ) : (
            <>
              <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['Products', items.length],
                  ['Ordered Quantity', totalQuantity],
                  ['Received Quantity', receivedQuantity],
                  ['Pending Quantity', pendingQuantity],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3">
                    <p className="text-xs font-semibold text-slate-500">{label}</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
                  </div>
                ))}
              </div>

              <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
                  <FiShoppingCart className="text-amber-600" />
                  <h3 className="text-base font-bold text-slate-900">Product Items</h3>
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-700">{items.length}</span>
                </div>
                {items.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-400">No products were found in this order.</p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="min-w-[900px] w-full text-center text-sm">
                      <thead className="bg-slate-50 font-semibold capitalize text-black [&>th]:text-center">
                        <tr>
                          <th className="px-3 py-2.5">Product</th>
                          <th className="px-3 py-2.5">HSN</th>
                          <th className="px-3 py-2.5">Ordered</th>
                          <th className="px-3 py-2.5">Received</th>
                          <th className="px-3 py-2.5">Pending</th>
                          <th className="px-3 py-2.5">Receipt Status</th>
                          <th className="px-3 py-2.5">Rate</th>
                          <th className="px-3 py-2.5">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {items.map((item) => {
                          const ordered = Number(item.quantity) || 0;
                          const received = Number(item.receivedQuantity) || 0;
                          const pending = Math.max(ordered - received, 0);
                          const receiptLabel = received <= 0 ? 'Not received' : pending === 0 ? 'Received' : 'Partially received';
                          const receiptClass = received <= 0 ? 'bg-slate-100 text-slate-600' : pending === 0 ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700';

                          return (
                            <tr key={item.id} className="transition-colors hover:bg-amber-50/40">
                              <td className="px-3 py-3 text-left font-semibold text-slate-800">{item.productName || `#${item.productId}`}</td>
                              <td className="px-3 py-3 font-mono text-xs text-slate-600">{item.hsnNumber || '—'}</td>
                              <td className="px-3 py-3 text-slate-700">{ordered}{item.unitName ? ` ${item.unitName}` : ''}</td>
                              <td className="px-3 py-3 font-semibold text-green-600">{received}</td>
                              <td className="px-3 py-3 font-semibold text-amber-600">{pending}</td>
                              <td className="px-3 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${receiptClass}`}>{receiptLabel}</span></td>
                              <td className="px-3 py-3 text-slate-600">{fmtINR(item.purchaseRate)}</td>
                              <td className="px-3 py-3 font-semibold text-slate-800">{fmtINR(item.amount)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
                <section className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
                  <div className="mb-3 flex items-center gap-2"><FiFileText className="text-amber-600" /><h3 className="font-bold text-slate-900">Order Summary</h3></div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between"><span className="text-slate-500">Sub Total</span><span className="font-semibold text-slate-800">{fmtINR(detail.subTotal)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Discount</span><span className="font-semibold text-red-500">-{fmtINR(detail.discountAmount)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">GST</span><span className="font-semibold text-slate-800">{fmtINR(detail.gstAmount)}</span></div>
                    <div className="mt-3 flex justify-between border-t border-slate-200 pt-3 text-base"><span className="font-bold text-slate-900">Grand Total</span><span className="font-extrabold text-orange-600">{fmtINR(detail.grandTotal)}</span></div>
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
                  <div className="mb-3 flex items-center gap-2"><FiBox className="text-amber-600" /><h3 className="font-bold text-slate-900">GRN History ({receives.length})</h3></div>
                  {receives.length === 0 ? (
                    <p className="text-sm text-slate-500">No goods receipts recorded.</p>
                  ) : (
                    <ul className="space-y-2">
                      {receives.map((receipt) => (
                        <li key={receipt.id} className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-sm">
                          <span className="font-semibold text-slate-700">GRN</span>
                          <span className="text-xs text-slate-500">{formatDate(receipt.receiveDate)} · {receipt.status || '—'}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

