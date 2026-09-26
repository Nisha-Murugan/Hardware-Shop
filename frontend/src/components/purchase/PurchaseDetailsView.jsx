import {
  FiArrowLeft, FiShoppingCart, FiFileText, FiTruck, FiClock,
  FiCheckCircle, FiInfo, FiBox, FiHash, FiEdit2, FiPlus,
  FiUpload, FiPrinter, FiTrash2, FiX,
} from 'react-icons/fi';
import { uploadFileUrl } from '../../services/purchaseService';

function formatMoney(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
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

export function SectionHeading({ icon: Icon, title, subtitle, action }) {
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

export function InfoItem({ icon: Icon, label, value }) {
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

export default function PurchaseDetailsView({
  po,
  totalOrdered,
  totalReceived,
  totalPending,
  notice,
  onDismissNotice,
  onBack,
  onOpenInvoiceNumber,
  onReceive,
  invoiceFiles,
  filesLoading,
  uploadingFile,
  onFileSelect,
  onPrintFile,
  onFileRemove,
}) {
  const items = Array.isArray(po.items) ? po.items : [];
  const receives = Array.isArray(po.receives) ? po.receives : [];
  const taxRows = [
    ['CGST', Number(po.cgstAmount) || 0],
    ['SGST', Number(po.sgstAmount) || 0],
    ['IGST', Number(po.igstAmount) || 0],
  ].filter(([, value]) => value > 0);
  const hasTaxBreakup = taxRows.length > 0;
  const summaryRows = [
    ['Sub Total', formatMoney(po.subTotal)],
    ['Discount', Number(po.discountAmount) > 0 ? `-${formatMoney(po.discountAmount)}` : formatMoney(po.discountAmount)],
    ...taxRows.map(([label, value]) => [label, formatMoney(value)]),
    [hasTaxBreakup ? 'Total Tax / GST' : 'GST / Tax', formatMoney(po.gstAmount)],
    ['Transport', formatMoney(po.transportCharge)],
    ['Other Charges', formatMoney(po.otherCharges)],
    ['Round Off', formatMoney(po.roundOff)],
    ['Grand Total', formatMoney(po.grandTotal)],
  ];

  return (
    <div className="animate-slide-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
          >
            <FiArrowLeft className="text-base" /> Back to Purchase Orders
          </button>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-600">GRN Number</p>
            <p className="mt-0.5 font-mono text-lg font-bold text-slate-900">
              {receives[0]?.grnNumber || receives[0]?.receiveNumber || '—'}
            </p>
          </div>
        </div>

        {po.status === 'Cancelled' ? (
          po.supplierInvoiceNumber && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm shadow-sm">
              <FiFileText className="text-amber-600" />
              <span className="text-slate-500">Invoice No:</span>
              <span className="font-bold text-slate-800">{po.supplierInvoiceNumber}</span>
            </div>
          )
        ) : po.supplierInvoiceNumber ? (
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm shadow-sm">
            <FiFileText className="text-amber-600" />
            <span className="text-slate-500">Invoice No:</span>
            <span className="font-bold text-slate-800">{po.supplierInvoiceNumber}</span>
            <button
              type="button"
              title="Edit invoice number (allowed after Partially Received / Received)"
              onClick={onOpenInvoiceNumber}
              className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-amber-600"
            >
              <FiEdit2 />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenInvoiceNumber}
            title="Add invoice number (allowed after Partially Received / Received)"
            className="flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-dashed border-amber-300 bg-amber-50 px-5 py-3 text-sm font-semibold text-amber-700 transition-all hover:bg-amber-100"
          >
            <FiPlus className="text-lg" /> Add Invoice No
          </button>
        )}
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <span>{notice}</span>
          <button type="button" className="cursor-pointer text-amber-400 hover:text-amber-600" onClick={onDismissNotice}>
            <FiX />
          </button>
        </div>
      )}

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
            <table className="min-w-[1050px] w-full text-center text-sm">
              <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
                <tr>
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">HSN</th>
                  <th className="px-4 py-2.5">Unit</th>
                  <th className="px-4 py-2.5">Quantity</th>
                  <th className="px-4 py-2.5">Received</th>
                  <th className="px-4 py-2.5">Pending</th>
                  <th className="px-4 py-2.5">Tax %</th>
                  <th className="px-4 py-2.5">Disc %</th>
                  <th className="px-4 py-2.5">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item, index) => {
                  const quantity = Number(item.quantity) || 0;
                  const received = Number(item.receivedQuantity) || 0;
                  const pending = Math.max(quantity - received, 0);
                  return (
                    <tr key={item.id} className="transition-colors hover:bg-amber-50/40">
                      <td className="px-4 py-3 text-center font-bold text-slate-400">{index + 1}</td>
                      <td className="px-4 py-3 text-center font-semibold text-black">{item.productName || `#${item.productId}`}</td>
                      <td className="px-4 py-3 text-center font-mono text-xs text-slate-600">{item.hsnNumber || '—'}</td>
                      <td className="px-4 py-3 text-center text-slate-600">{item.unitName || '—'}</td>
                      <td className="px-4 py-3 text-center text-black">{quantity}</td>
                      <td className="px-4 py-3 text-center font-semibold text-green-600">{received}</td>
                      <td className={`px-4 py-3 text-center font-semibold ${pending > 0 ? 'text-amber-600' : 'text-green-600'}`}>{pending}</td>
                      <td className="px-4 py-3 text-center text-slate-600">{item.taxPercent ?? '—'}{item.taxPercent !== null && item.taxPercent !== undefined && item.taxPercent !== '' ? '%' : ''}</td>
                      <td className="px-4 py-3 text-center text-slate-600">{item.discountPercent ?? '—'}{item.discountPercent !== null && item.discountPercent !== undefined && item.discountPercent !== '' ? '%' : ''}</td>
                      <td className="px-4 py-3 text-center text-slate-600">{formatMoney(item.purchaseRate)}</td>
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
          title="Supplier Invoice"
          subtitle="Invoice number and uploaded invoice files"
          action={(
            <div className="flex items-center gap-1">
              <label
                title="Add / change invoice (upload from device)"
                className={`cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-amber-600 ${uploadingFile ? 'cursor-not-allowed opacity-50' : ''}`}
              >
                <FiEdit2 className="text-lg" />
                <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden" disabled={uploadingFile} onChange={onFileSelect} />
              </label>
              <button
                type="button"
                title="Print uploaded invoice"
                onClick={() => onPrintFile(invoiceFiles[0])}
                disabled={invoiceFiles.length === 0}
                className="cursor-pointer rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-amber-600 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <FiPrinter className="text-lg" />
              </button>
            </div>
          )}
        />

        {filesLoading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-amber-600" /> Loading invoice...
          </div>
        ) : invoiceFiles.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-slate-200 py-8 text-center">
            <FiUpload className="mx-auto mb-2 text-2xl text-slate-300" />
            <p className="text-sm text-slate-400">No invoice uploaded yet.</p>
            <label className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-600 hover:bg-amber-100">
              <FiUpload /> {uploadingFile ? 'Uploading...' : 'Upload Invoice'}
              <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" className="hidden" disabled={uploadingFile} onChange={onFileSelect} />
            </label>
          </div>
        ) : (
          <div className="space-y-2">
            {invoiceFiles.map((file) => (
              <div key={file.name} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:bg-slate-50">
                {file.isImage ? (
                  <a href={uploadFileUrl(file.url)} target="_blank" rel="noreferrer">
                    <img src={uploadFileUrl(file.url)} alt={file.originalName} className="h-14 w-14 rounded-lg border border-slate-200 object-cover" />
                  </a>
                ) : (
                  <a href={uploadFileUrl(file.url)} target="_blank" rel="noreferrer" className="flex h-14 w-14 items-center justify-center rounded-lg bg-red-50 text-red-500">
                    <FiFileText className="text-2xl" />
                  </a>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-800" title={file.originalName}>{file.originalName}</p>
                  <p className="text-xs text-slate-400">
                    {(Number(file.size) / 1024).toFixed(0)} KB{file.uploadedAt ? ` · ${formatDate(file.uploadedAt)}` : ''}
                  </p>
                </div>
                <div className="ml-auto flex items-center gap-1">
                  <button type="button" title="Print" onClick={() => onPrintFile(file)} className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-amber-600">
                    <FiPrinter />
                  </button>
                  <button type="button" title="Remove" onClick={() => onFileRemove(file.name)} className="cursor-pointer rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-500">
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>


      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <SectionHeading
          icon={FiFileText}
          title="Order Summary"
          subtitle="Amounts saved with this purchase order"
          action={<span className="text-sm font-bold text-orange-600">Grand Total: {formatMoney(po.grandTotal)}</span>}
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
          <p className="text-2xl font-extrabold">{formatMoney(po.grandTotal)}</p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-amber-50 px-4 py-3">
            <p className="text-xs font-semibold text-amber-700">Products</p>
            <p className="mt-1 text-lg font-bold text-amber-900">{items.length}</p>
          </div>
          <div className="rounded-xl bg-green-50 px-4 py-3">
            <p className="text-xs font-semibold text-green-700">Received Quantity</p>
            <p className="mt-1 text-lg font-bold text-green-900">{totalReceived}</p>
          </div>
          <div className="rounded-xl bg-orange-50 px-4 py-3">
            <p className="text-xs font-semibold text-orange-700">Pending Quantity</p>
            <p className="mt-1 text-lg font-bold text-orange-900">{totalPending}</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <SectionHeading icon={FiTruck} title="Order Information" subtitle="Supplier, delivery and payment details" />
        <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 xl:grid-cols-3">
          <InfoItem icon={FiHash} label="PO Number" value={po.poNumber} />
          <InfoItem icon={FiClock} label="PO Date" value={formatDate(po.poDate)} />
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
            title="Receiving Status"
            subtitle="Ordered, received and pending quantities"
            action={['Confirmed', 'Partially Received'].includes(po.status) ? (
              <button
                type="button"
                onClick={onReceive}
                className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-green-50 px-4 py-2.5 text-xs font-semibold text-green-700 transition hover:bg-green-100"
              >
                <FiTruck /> Receive
              </button>
            ) : null}
          />
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-slate-50 px-3 py-3 text-center">
              <p className="text-xs font-semibold text-slate-500">Total Ordered</p>
              <p className="mt-1 text-xl font-bold text-slate-800">{totalOrdered}</p>
            </div>
            <div className="rounded-xl bg-green-50 px-3 py-3 text-center">
              <p className="text-xs font-semibold text-green-600">Received</p>
              <p className="mt-1 text-xl font-bold text-green-700">{totalReceived}</p>
            </div>
            <div className="rounded-xl bg-amber-50 px-3 py-3 text-center">
              <p className="text-xs font-semibold text-amber-600">Pending</p>
              <p className={`mt-1 text-xl font-bold ${totalPending > 0 ? 'text-amber-700' : 'text-green-700'}`}>{totalPending}</p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <SectionHeading
            icon={FiBox}
            title="GRN History"
            subtitle="GRN numbers generated for goods received against this order"
            action={<span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{receives.length}</span>}
          />
          {receives.length === 0 ? (
            <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">No goods receipts have been recorded yet.</p>
          ) : (
            <ul className="max-h-48 space-y-2 overflow-y-auto pr-1">
              {receives.map((receipt) => (
                <li key={receipt.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-800">
                      GRN Number: {receipt.grnNumber || receipt.receiveNumber || '—'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">{formatDate(receipt.receiveDate)}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${receipt.status === 'Confirmed' ? 'bg-green-50 text-green-600' : 'bg-white text-slate-600 shadow-sm'}`}>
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
