import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  FiArrowLeft, FiPrinter, FiEdit2, FiLoader, FiUser, FiPackage,
  FiCalendar, FiCheckCircle, FiShare2, FiShoppingCart, FiClock, FiFileText,
  FiHash, FiPhone, FiMail, FiMapPin,
  FiChevronRight, FiShield,
} from 'react-icons/fi';
import {
  fetchQuotation,
  updateQuotationStatus,
  convertToSale
} from '../../services/quotationService';

const fmt = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const money = (v) => Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round2 = (v) => Math.round(Number(v || 0) * 100) / 100;

// Stored CGST/SGST/IGST amounts decide the tax rows shown;
// 'flat' falls back to the combined total for records saved before state-based GST.
const gstBreakdownMode = (q) => {
  const cgst = Number(q.cgstAmount) || 0;
  const sgst = Number(q.sgstAmount) || 0;
  const igst = Number(q.igstAmount) || 0;
  if (cgst > 0 || sgst > 0) return 'intra';
  if (igst > 0) return 'inter';
  return 'flat';
};

const numberToWords = (num) => {
  if (!num && num !== 0) return '';
  const n = Number(num);
  if (isNaN(n)) return '';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  if (n === 0) return 'Zero';
  const convert = (x) => {
    if (x < 20) return ones[x];
    if (x < 100) return tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '');
    if (x < 1000) return ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + convert(x % 100) : '');
    if (x < 100000) return convert(Math.floor(x / 1000)) + ' Thousand' + (x % 1000 ? ' ' + convert(x % 1000) : '');
    if (x < 10000000) return convert(Math.floor(x / 100000)) + ' Lakh' + (x % 100000 ? ' ' + convert(x % 100000) : '');
    return convert(Math.floor(x / 10000000)) + ' Crore' + (x % 10000000 ? ' ' + convert(x % 10000000) : '');
  };
  let result = convert(Math.floor(n));
  const paise = Math.round((n - Math.floor(n)) * 100);
  if (paise > 0) result += ' and ' + convert(paise) + ' Paise';
  return 'Rupees ' + result + ' Only';
};

const statusBadgeColor = (status) => {
  switch (status) {
    case 'Draft':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'Sent':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Accepted':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Converted':
      return 'bg-amber-100 text-amber-800 border-amber-300';
    case 'Rejected':
      return 'bg-red-50 text-red-600 border-red-200';
    case 'Expired':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};

function DetailItem({ icon: Icon, label, value, accent = 'amber' }) {
  const accents = {
    amber: 'bg-amber-50 text-amber-600 ring-amber-100',
    emerald: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
    slate: 'bg-slate-100 text-slate-500 ring-slate-200',
  };
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3">
      <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ${accents[accent] || accents.amber}`}>
        <Icon className="text-base" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <div className="mt-0.5 break-words text-sm font-semibold text-slate-800">{value || '—'}</div>
      </div>
    </div>
  );
}

function DetailSection({ icon: Icon, title, subtitle, children, action }) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm">
      <div className="mb-5 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <Icon className="text-base" />
          </div>
          <div>
            <h4 className="text-base font-bold tracking-wide text-black sm:text-lg">{title}</h4>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

export default function QuotationDetails() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [quotation, setQuotation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [converting, setConverting] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const loadQuotation = async () => {
    try {
      const data = await fetchQuotation(id);
      setQuotation(data);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to load quotation');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQuotation();
  }, [id]);

  // Auto-print when the page was opened with ?print=1 (e.g. the Print button
  // on the quotations list). Waits until the quotation document is fully
  // rendered, then triggers the browser print dialog and cleans the flag.
  useEffect(() => {
    if (searchParams.get('print') !== '1' || !quotation) return;
    // Give the print-only document time to lay out, otherwise the dialog can
    // capture an empty or partially painted page.
    const t = setTimeout(() => {
      window.print();
      searchParams.delete('print');
      setSearchParams(searchParams, { replace: true });
    }, 500);
    return () => clearTimeout(t);
  }, [quotation, searchParams, setSearchParams]);

  const handlePrint = () => {
    window.print();
  };

  const handleStatusChange = async (newStatus) => {
    try {
      await updateQuotationStatus(id, newStatus);
      setNotice(`Quotation marked as ${newStatus}`);
      loadQuotation();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleConvertToSale = async () => {
    const ok = window.confirm(`Convert Quotation "${quotation?.quotationNumber}" into a Sale invoice? This will deduct inventory stock.`);
    if (!ok) return;
    setConverting(true);
    try {
      const res = await convertToSale(id);
      setNotice(`Converted successfully! Sale Invoice: ${res.invoiceNumber}`);
      await loadQuotation();
      setConverting(false);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to convert quotation to sale');
      setConverting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-amber-600">
        <FiLoader className="animate-spin text-3xl" />
      </div>
    );
  }

  if (!quotation) {
    return (
      <div className="py-20 text-center text-slate-500">
        <p className="text-base font-semibold">Quotation not found.</p>
        <button
          onClick={() => navigate('/quotations')}
          className="mt-4 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
        >
          Back to Quotations
        </button>
      </div>
    );
  }

  const itemCount = (quotation.items || []).length;
  const totalQty = (quotation.items || []).reduce((s, it) => s + Number(it.quantity || 0), 0);
  const isExpired = quotation.validUntil && new Date(quotation.validUntil) < new Date(new Date().setHours(0, 0, 0, 0));

  // Group items by HSN for the tax breakup tables (taxable value derived from stored amount + tax%)
  const hsnGroups = {};
  for (const item of quotation.items || []) {
    const hsn = item.hsnNumber || '—';
    const rate = Number(item.taxPercent) || 0;
    const amount = Number(item.amount) || 0;
    const taxable = round2(amount / (1 + rate / 100));
    const tax = round2(amount - taxable);
    if (!hsnGroups[hsn]) hsnGroups[hsn] = { hsn, rate, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
    hsnGroups[hsn].taxable = round2(hsnGroups[hsn].taxable + taxable);
    hsnGroups[hsn].cgst = round2(hsnGroups[hsn].cgst + tax / 2);
    hsnGroups[hsn].sgst = round2(hsnGroups[hsn].sgst + tax / 2);
    hsnGroups[hsn].igst = round2(hsnGroups[hsn].igst + tax);
    if (rate > hsnGroups[hsn].rate) hsnGroups[hsn].rate = rate;
  }
  const hsnRows = Object.values(hsnGroups);
  const taxableTotal = round2(hsnRows.reduce((s, g) => s + g.taxable, 0));
  // Tamil Nadu supply → CGST+SGST; any other state → IGST.
  // Prefer the stored tax split (saved at creation time); fall back to the state name.
  const hasCgstSgst = (Number(quotation.cgstAmount) || 0) > 0 || (Number(quotation.sgstAmount) || 0) > 0;
  const hasIgst = (Number(quotation.igstAmount) || 0) > 0;
  const stateIsTn = String(quotation.customerState || quotation.billState || '').trim().toLowerCase() === 'tamil nadu';
  const isIntraState = hasCgstSgst || (!hasIgst && stateIsTn);
  const dmy = (d) => (d ? new Date(d).toLocaleDateString('en-IN') : '—');

  return (
    <div className="space-y-5">
      {/* ── HERO HEADER ── */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-5 text-slate-800 shadow-sm print:hidden sm:p-6">
        <div className="relative flex flex-wrap items-center gap-3">
          {/* Back + Edit Buttons */}
          <button
            className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
            onClick={() => navigate('/quotations')}
          >
            <FiArrowLeft className="text-sm" /> Quotations
          </button>
          <span className="hidden items-center gap-1 text-[11px] text-slate-400 sm:flex">
            Quotations <FiChevronRight className="text-[10px]" />
            <span className="font-mono font-semibold text-amber-700">{quotation.quotationNumber}</span>
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
          {/* Status badge & selector */}
          <select
            value={quotation.status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold outline-none ${statusBadgeColor(quotation.status)}`}
            title="Change Quotation Status"
          >
            <option value="Draft">Draft</option>
            <option value="Sent">Sent</option>
            <option value="Accepted">Accepted</option>
            <option value="Converted" disabled>Converted</option>
            <option value="Rejected">Rejected</option>
            <option value="Expired">Expired</option>
          </select>

          {/* Print Button */}
          <button
            onClick={handlePrint}
            className="flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
            title="Print this quotation"
          >
            <FiPrinter className="text-sm" /> Print
          </button>

          {/* Convert to Sale Button */}
          {quotation.status !== 'Converted' ? (
            <button
              onClick={handleConvertToSale}
              disabled={converting}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_2px_10px_rgba(16,185,129,0.3)] transition hover:bg-emerald-700 disabled:opacity-60"
              title="Convert this quote directly into an active sale"
            >
              {converting ? <FiLoader className="animate-spin" /> : <FiShoppingCart />}
              Convert to Sale
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
              <FiCheckCircle /> Converted to Sale
            </span>
          )}

          {/* Edit Button */}
          {quotation.status !== 'Converted' && (
            <button
              onClick={() => navigate(`/quotations/${id}/edit`)}
              className="flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
            >
              <FiEdit2 /> Edit
            </button>
          )}
          </div>
        </div>
        <div className="relative mt-5 flex flex-col gap-5 lg:flex-row">
          <div>
            <div className="flex flex-wrap items-center gap-2">
             
              
              {isExpired && quotation.status !== 'Converted' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-[11px] font-bold text-red-600">
                  <FiClock className="text-[11px]" /> Expired
                </span>
              )}
            </div>
            
           
          </div>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl bg-amber-100 p-3.5 text-xs font-medium text-amber-900 shadow-sm print:hidden">
          {notice}
        </div>
      )}

      {/* Quotation details (screen only) — printing uses the print-only letter below */}
      <div className="space-y-5 print:hidden">
        <DetailSection icon={FiFileText} title="Quotation Info" subtitle="Reference & validity">
          <DetailItem icon={FiHash} label="Quotation No" value={<span className="font-mono">{quotation.quotationNumber}</span>} />
          <DetailItem icon={FiCalendar} label="Quotation Date" value={new Date(quotation.quotationDate).toLocaleDateString('en-IN')} />
          <DetailItem icon={FiClock} label="Valid Until" value={quotation.validUntil ? new Date(quotation.validUntil).toLocaleDateString('en-IN') : '30 Days'} />
          <DetailItem icon={FiUser} label="Prepared By" value={quotation.salesmanName} />
        </DetailSection>

        <DetailSection icon={FiUser} title="Customer" subtitle="Bill-to details">
          <DetailItem icon={FiUser} label="Customer" value={quotation.customerName || 'Walk-in Customer'} />
          <DetailItem icon={FiPhone} label="Mobile" value={quotation.customerMobile} />
          <DetailItem icon={FiMail} label="Email" value={quotation.customerEmail} />
          <DetailItem icon={FiMapPin} label="Address" value={quotation.customerAddress} />
          <DetailItem icon={FiMapPin} label="City / State" value={[quotation.customerCity, quotation.customerState, quotation.customerPincode].filter(Boolean).join(', ')} />
          <DetailItem icon={FiFileText} label="GSTIN" value={quotation.customerGstNumber} />
        </DetailSection>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                <FiPackage className="text-base" />
              </div>
              <div>
                <h4 className="text-base font-bold tracking-wide text-black sm:text-lg">Items</h4>
                <p className="mt-0.5 text-xs text-slate-500">{itemCount} products &middot; {totalQty} total qty</p>
              </div>
            </div>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-700">{itemCount} lines</span>
          </div>
          <div className="-mx-6 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="print-table-head [&>th]:text-center">
                <tr className="bg-slate-50 text-sm font-bold uppercase tracking-wider text-slate-500">
                  <th className="w-12 px-4 py-3 text-center">#</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="w-20 px-3 py-3 text-center">HSN</th>
                  <th className="w-16 px-3 py-3 text-center">Qty</th>
                  <th className="w-20 px-3 py-3 text-center">Unit</th>
                  <th className="w-24 px-3 py-3 text-right">Rate</th>
                  <th className="w-16 px-3 py-3 text-center">Disc%</th>
                  <th className="w-16 px-3 py-3 text-center">GST%</th>
                  <th className="w-28 px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {(quotation.items || []).map((item, idx) => (
                  <tr key={item.itemId || idx} className="transition hover:bg-amber-50/40">
                    <td className="px-4 py-3 text-center"><span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">{idx + 1}</span></td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{item.productName}</p>
                      {item.sku && <p className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">SKU: {item.sku}</p>}
                    </td>
                    <td className="px-3 py-3 text-center font-mono text-xs text-slate-500">{item.hsnNumber || '—'}</td>
                    <td className="px-3 py-3 text-center"><span className="rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">{item.quantity}</span></td>
                    <td className="px-3 py-3 text-center text-xs text-slate-500">{item.unitName || '—'}</td>
                    <td className="px-3 py-3 text-right font-medium text-slate-700">{fmt(item.unitRate)}</td>
                    <td className="px-3 py-3 text-center">{item.discountPercent ? <span className="rounded-lg bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-600">{item.discountPercent}%</span> : <span className="text-slate-300">—</span>}</td>
                    <td className="px-3 py-3 text-center">{item.taxPercent ? <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-600">{item.taxPercent}%</span> : <span className="text-xs text-slate-400">0%</span>}</td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">{fmt(item.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-3 border-b border-slate-100 pb-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <FiShield className="text-base" />
            </div>
            <div>
              <h4 className="text-base font-bold tracking-wide text-black sm:text-lg">Payment Summary</h4>
              <p className="mt-0.5 text-xs text-slate-500">GST-inclusive billing breakdown</p>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <div className="w-full max-w-sm space-y-0 rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-2">
              <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2.5 text-sm">
                <span className="text-slate-500">Subtotal</span>
                <span className="font-semibold text-slate-800">{fmt(quotation.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2.5 text-sm">
                <span className="text-slate-500">Total Discount</span>
                <span className="font-semibold text-red-500">-{fmt(quotation.discountAmount)}</span>
              </div>
              {gstBreakdownMode(quotation) === 'intra' ? (
                <>
                  <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2.5 text-sm">
                    <span className="text-slate-500">CGST</span>
                    <span className="font-semibold text-amber-700">{fmt(quotation.cgstAmount)}</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2.5 text-sm">
                    <span className="text-slate-500">SGST</span>
                    <span className="font-semibold text-amber-700">{fmt(quotation.sgstAmount)}</span>
                  </div>
                </>
              ) : gstBreakdownMode(quotation) === 'inter' ? (
                <div className="flex items-center justify-between border-b border-dashed border-slate-200 py-2.5 text-sm">
                  <span className="text-slate-500">IGST</span>
                  <span className="font-semibold text-amber-700">{fmt(quotation.igstAmount)}</span>
                </div>
              ) : (
                <div className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-slate-500">GST / Tax Amount</span>
                  <span className="font-semibold text-slate-800">{fmt(quotation.taxAmount)}</span>
                </div>
              )}

              <div className="mt-3 flex w-full items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 px-4 py-3 text-white shadow-[0_8px_22px_rgba(217,119,6,0.25)]">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-100">Grand Total</p>
                  <p className="mt-0.5 text-xs text-amber-50">Total payable for this quotation</p>
                </div>
                <p className="text-xl font-extrabold">{fmt(quotation.grandTotal)}</p>
              </div>
            </div>
            <p className="w-full max-w-sm pt-2 text-[11px] text-slate-400">Taxes calculated as per applicable GST slabs at quotation time.</p>
          </div>
        </section>

      </div>

      {/* Print-only quotation document — styled GST quotation (hidden on screen) */}
      <div className="quotation-document hidden bg-white font-sans text-[11px] font-medium leading-relaxed text-black print:block" style={{ backgroundColor: '#ffffff' }}>
        {/* Letterhead — placeholder details, will be updated later */}
        <div className="flex items-start justify-between gap-6 border-b-2 border-black bg-white pb-3 text-black">
          <div className="font-medium">
            <h1 className="text-2xl font-extrabold uppercase tracking-wide text-black">Hardware Shop</h1>
            <p className="mt-2">No. 12, Anna Salai, Velachery,</p>
            <p>Chennai - 600042, Tamil Nadu, India</p>
            <p>Phone: 044-1234 5678   |   Email: support@hardwareshop.in</p>
            <p className="font-bold">GSTIN: 33ABCDE1234F1Z5</p>
          </div>
          <div className="min-w-[290px] rounded border border-slate-400 bg-white px-4 py-2.5 text-black">
            <p className="text-center text-lg font-extrabold uppercase tracking-wide text-black">Quotation</p>
            <p className="text-center text-[9px] font-semibold uppercase tracking-wider text-black">
              {quotation.status} &middot; Ref: {quotation.quotationNumber}
            </p>
            <table className="mt-1.5 w-full font-medium">
              <tbody>
                <tr><td className="w-24 whitespace-nowrap py-0.5 align-top font-semibold">Quotation No</td><td className="w-3 align-top">:</td><td className="font-bold text-black">{quotation.quotationNumber}</td></tr>
                <tr><td className="whitespace-nowrap py-0.5 align-top font-semibold">Quotation Date</td><td className="align-top">:</td><td className="font-semibold">{dmy(quotation.quotationDate)}</td></tr>
                {quotation.validUntil && (
                  <tr><td className="whitespace-nowrap py-0.5 align-top font-semibold">Valid Until</td><td>:</td><td className="font-semibold">{dmy(quotation.validUntil)}</td></tr>
                )}
                {quotation.salesmanName && (
                  <tr><td className="whitespace-nowrap py-0.5 align-top font-semibold">Prepared By</td><td>:</td><td className="font-semibold">{quotation.salesmanName}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bill To / Shipping Address */}
        <div className="mt-3 grid grid-cols-2 gap-6 font-medium text-black">
          <div>
            <p className="font-bold">Bill To:</p>
            <p className="mt-1 font-bold">{quotation.customerName || 'Walk-in Customer'}</p>
            {(quotation.customerAddress || quotation.customerCity || quotation.customerState) && (
              <p className="font-medium">{[quotation.customerAddress, [quotation.customerCity, quotation.customerPincode].filter(Boolean).join(' - ')].filter(Boolean).join(', ')}</p>
            )}
            {quotation.customerState && <p className="font-medium">{quotation.customerState}, India</p>}
            {quotation.customerMobile && <p className="font-medium">Phone: {quotation.customerMobile}</p>}
            {quotation.customerEmail && <p className="font-medium">Email: {quotation.customerEmail}</p>}
            {quotation.customerGstNumber && <p className="font-bold">GSTIN: {quotation.customerGstNumber}</p>}
          </div>
          <div>
            <p className="font-bold">Shipping Address:</p>
            <p className="mt-1 font-bold">{quotation.customerName || 'Walk-in Customer'}</p>
            {(quotation.customerAddress || quotation.customerCity || quotation.customerState) && (
              <p className="font-medium">{[quotation.customerAddress, [quotation.customerCity, quotation.customerPincode].filter(Boolean).join(' - ')].filter(Boolean).join(', ')}</p>
            )}
            {quotation.customerState && <p className="font-medium">{quotation.customerState}, India</p>}
            {quotation.customerMobile && <p className="font-medium">Phone: {quotation.customerMobile}</p>}
          </div>
        </div>

        {/* Items table */}
        <table className="mt-3 w-full border-collapse bg-white text-center text-[11px] font-medium text-black">
          <thead className="print-table-head [&>th]:text-center">
            <tr className="bg-white text-black">
              <th className="border border-slate-400 px-2 py-1.5 font-bold">S.No</th>
              <th className="border border-slate-400 px-2 py-1.5 text-left font-bold">Product Description</th>
              <th className="border border-slate-400 px-2 py-1.5 font-bold">HSN</th>
              <th className="border border-slate-400 px-2 py-1.5 font-bold">Qty</th>
              <th className="border border-slate-400 px-2 py-1.5 font-bold">Disc %</th>
              <th className="border border-slate-400 px-2 py-1.5 font-bold">GST %</th>
              <th className="border border-slate-400 px-2 py-1.5 font-bold">Unit Price (₹)</th>
              <th className="border border-slate-400 px-2 py-1.5 font-bold">Taxable (₹)</th>
              <th className="border border-slate-400 px-2 py-1.5 font-bold">Total Price (₹)</th>
            </tr>
          </thead>
          <tbody className="font-medium text-black">
            {(quotation.items || []).map((item, idx) => {
              const rate = Number(item.taxPercent) || 0;
              const gross = Number(item.amount) || 0;
              const lineTaxable = round2(gross / (1 + rate / 100));
              return (
                <tr key={item.itemId || idx} className="print-row bg-white">
                  <td className="border border-slate-400 bg-white px-2 py-1 text-center font-semibold">{idx + 1}</td>
                  <td className="border border-slate-400 bg-white px-2 py-1 text-left font-semibold">
                    {item.productName}
                    {item.sku && <span className="block text-[9px] font-medium">SKU: {item.sku}</span>}
                  </td>
                  <td className="border border-slate-400 bg-white px-2 py-1 text-center font-medium">{item.hsnNumber || '—'}</td>
                  <td className="border border-slate-400 bg-white px-2 py-1 text-center font-semibold">{item.quantity} {item.unitName || ''}</td>
                  <td className="border border-slate-400 bg-white px-2 py-1 text-center font-medium">{Number(item.discountPercent) || 0}%</td>
                  <td className="border border-slate-400 bg-white px-2 py-1 text-center font-medium">{rate}%</td>
                  <td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(item.unitRate)}</td>
                  <td className="border border-slate-400 bg-white px-2 py-1 text-right font-medium">{money(lineTaxable)}</td>
                  <td className="border border-slate-400 bg-white px-2 py-1 text-right font-bold">{money(item.amount)}</td>
                </tr>
              );
            })}
            <tr className="print-row bg-white font-bold text-black">
              <td className="border border-slate-400 bg-white px-2 py-1" colSpan={3}>Total — {itemCount} item{itemCount === 1 ? '' : 's'}</td>
              <td className="border border-slate-400 bg-white px-2 py-1 text-center">{totalQty}</td>
              <td className="border border-slate-400 bg-white px-2 py-1" colSpan={4} />
              <td className="border border-slate-400 bg-white px-2 py-1 text-right">{money(taxableTotal)}</td>
              <td className="border border-slate-400 bg-white px-2 py-1 text-right">{money(quotation.subtotal)}</td>
            </tr>
          </tbody>
        </table>

        {/* Tax breakup table — CGST+SGST for Tamil Nadu, IGST for other states */}
        <div className="mt-3 print-keep-together">
          {isIntraState ? (
            <div>
              <p className="border border-slate-400 bg-white px-2 py-1 font-bold uppercase text-black">Tax Breakup (For Tamil Nadu - CGST + SGST)</p>
              <table className="w-full border-collapse bg-white text-center text-[10px] font-medium text-black">
                <thead className="print-table-head [&>th]:text-center">
                  <tr className="bg-white text-black">
                    <th className="border border-slate-400 px-1 py-1 font-bold">HSN</th>
                    <th className="border border-slate-400 px-1 py-1 font-bold">Taxable Value (₹)</th>
                    <th className="border border-slate-400 px-1 py-1 font-bold">CGST (%)</th>
                    <th className="border border-slate-400 px-1 py-1 font-bold">CGST (₹)</th>
                    <th className="border border-slate-400 px-1 py-1 font-bold">SGST (%)</th>
                    <th className="border border-slate-400 px-1 py-1 font-bold">SGST (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {hsnRows.map((g) => (
                    <tr key={`tn-${g.hsn}`}>
                      <td className="border border-slate-400 px-1 py-0.5">{g.hsn}</td>
                      <td className="border border-slate-400 px-1 py-0.5 text-right">{money(g.taxable)}</td>
                      <td className="border border-slate-400 px-1 py-0.5">{g.rate / 2}%</td>
                      <td className="border border-slate-400 px-1 py-0.5 text-right">{money(g.cgst)}</td>
                      <td className="border border-slate-400 px-1 py-0.5">{g.rate / 2}%</td>
                      <td className="border border-slate-400 px-1 py-0.5 text-right">{money(g.sgst)}</td>
                    </tr>
                  ))}
                  <tr className="bg-white font-bold text-black">
                    <td className="border border-slate-400 px-1 py-1" colSpan={2}>Total Tax (TN)</td>
                    <td className="border border-slate-400 px-1 py-1">-</td>
                    <td className="border border-slate-400 px-1 py-1 text-right">{money(quotation.cgstAmount)}</td>
                    <td className="border border-slate-400 px-1 py-1">-</td>
                    <td className="border border-slate-400 px-1 py-1 text-right">{money(quotation.sgstAmount)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <div>
              <p className="border border-slate-400 bg-white px-2 py-1 font-bold uppercase text-black">Tax Breakup (For Other State - IGST)</p>
              <table className="w-full border-collapse bg-white text-center text-[10px] font-medium text-black">
                <thead className="print-table-head [&>th]:text-center">
                  <tr className="bg-white text-black">
                    <th className="border border-slate-400 px-1 py-1 font-bold">HSN/SAC</th>
                    <th className="border border-slate-400 px-1 py-1 font-bold">Taxable Value (₹)</th>
                    <th className="border border-slate-400 px-1 py-1 font-bold">IGST (%)</th>
                    <th className="border border-slate-400 px-1 py-1 font-bold">IGST (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {hsnRows.map((g) => (
                    <tr key={`os-${g.hsn}`}>
                      <td className="border border-slate-400 px-1 py-0.5">{g.hsn}</td>
                      <td className="border border-slate-400 px-1 py-0.5 text-right">{money(g.taxable)}</td>
                      <td className="border border-slate-400 px-1 py-0.5">{g.rate}%</td>
                      <td className="border border-slate-400 px-1 py-0.5 text-right">{money(g.igst)}</td>
                    </tr>
                  ))}
                  <tr className="bg-white font-bold text-black">
                    <td className="border border-slate-400 px-1 py-1" colSpan={2}>Total Tax (Other State)</td>
                    <td className="border border-slate-400 px-1 py-1">-</td>
                    <td className="border border-slate-400 px-1 py-1 text-right">{money(quotation.igstAmount)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Totals */}
        <div className="mt-3 flex justify-end print-keep-together">
          <div className="w-full max-w-md">
            <table className="w-full border-collapse bg-white text-[11px] font-medium text-black">
              <tbody>
                <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">Sub Total (₹)</td><td className="w-28 border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(taxableTotal)}</td></tr>
                {Number(quotation.discountAmount) > 0 && (
                  <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">Discount (₹)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">− {money(quotation.discountAmount)}</td></tr>
                )}
                {isIntraState ? (
                  <>
                    <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">CGST (TN {hsnRows[0]?.rate ? hsnRows[0].rate / 2 : 0}%)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(quotation.cgstAmount)}</td></tr>
                    <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">SGST (TN {hsnRows[0]?.rate ? hsnRows[0].rate / 2 : 0}%)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(quotation.sgstAmount)}</td></tr>
                  </>
                ) : (
                  <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">IGST (Other State {hsnRows[0]?.rate || 0}%)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(quotation.igstAmount)}</td></tr>
                )}
                <tr className="print-total-row font-bold text-black"><td className="border border-slate-400 bg-white px-2 py-1.5">Total Amount (₹)</td><td className="border border-slate-400 bg-white px-2 py-1.5 text-right text-[13px] font-extrabold">{money(quotation.grandTotal)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-black">
          <p className="font-bold">Amount in words: {numberToWords(quotation.grandTotal)}</p>
          <p className="text-[10px] font-medium">
            {itemCount} item{itemCount === 1 ? '' : 's'} &middot; {totalQty} unit{totalQty === 1 ? '' : 's'} &middot; Total {fmt(quotation.grandTotal)} inclusive of GST
          </p>
        </div>

        {/* Terms & Conditions and Notes */}
        <div className="mt-3 grid grid-cols-2 gap-6 text-black">
          <div>
            <p className="font-bold">Terms &amp; Conditions</p>
            {quotation.termsConditions ? (
              <div className="mt-0.5 whitespace-pre-line text-[10px] font-medium">{quotation.termsConditions}</div>
            ) : (
              <ol className="mt-0.5 list-decimal space-y-0.5 pl-4 text-[10px]">
                <li>Prices are valid until the validity date mentioned above.</li>
                <li>This is a quotation and not an invoice — payment is due only on confirmation.</li>
                <li>Taxes charged as per applicable GST slabs of the place of supply.</li>
                <li>Goods once sold will not be taken back or exchanged.</li>
                <li>Interest may be charged on overdue payments as per company policy.</li>
              </ol>
            )}
          </div>
          <div>
            <p className="font-bold">Notes</p>
            {quotation.notes ? (
              <div className="mt-0.5 whitespace-pre-line text-[10px] font-medium">{quotation.notes}</div>
            ) : (
              <p className="mt-0.5 text-[10px] font-medium">—</p>
            )}
            <p className="mt-2 font-bold">Place of Supply</p>
            <p className="mt-0.5 text-[10px] font-medium">
              {[quotation.customerCity, quotation.customerState, quotation.customerPincode].filter(Boolean).join(', ') || 'Tamil Nadu'}, India
            </p>
          </div>
        </div>

        {/* Terms, notes and signature kept together */}
        <div className="print-keep-together">
          <p className="mt-4 text-center font-bold italic text-black">Thank You for Your Enquiry — We Look Forward to Serving You!</p>

          {/* Signature */}
          <div className="mt-10 flex items-end justify-between gap-8 text-black">
          <div>
            <div className="h-8" />
            <div className="border-t border-black pt-1">
              <p className="font-bold">Customer Acceptance</p>
              <p className="text-[10px] font-medium">Signature &amp; Date</p>
            </div>
          </div>
          <div className="text-right">
            <div className="h-8" />
            <div className="border-t border-black pt-1">
              <p className="font-bold uppercase">For Hardware Shop</p>
              <p className="text-[10px] font-medium">Authorised Signature</p>
            </div>
          </div>
          </div>
        </div>
      </div>

      {/* Print-specific Stylesheet */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm 12mm;
          }
          body {
            background: #ffffff !important;
            color: #000000 !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          aside, header, .print\\:hidden {
            display: none !important;
          }
          html, body, #root, main {
            padding: 0 !important;
            background: #ffffff !important;
            background-color: #ffffff !important;
            overflow: visible !important;
          }
          .quotation-document {
            display: block !important;
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
          }
          /* Print with a clean white background — no grey/sandal shading */
          .quotation-document,
          .quotation-document div,
          .quotation-document table,
          .quotation-document thead,
          .quotation-document tbody,
          .quotation-document tr,
          .quotation-document th,
          .quotation-document td,
          .quotation-document p,
          .quotation-document h1 {
            background: #ffffff !important;
            background-color: #ffffff !important;
            color: #000000 !important;
          }
          /* Light grey header shading + bold rules, kept after the white reset above */
          .quotation-document th,
          .quotation-document .print-total-row td {
            background: #f1f5f9 !important;
            background-color: #f1f5f9 !important;
          }
          .quotation-document th {
            border-bottom-width: 1.5px !important;
          }
          .space-y-5 > *:not(.quotation-document) {
            display: none !important;
          }
          /* Kill the app's amber page background in print — sandal patch comes from
             html/body/#root/main, not from the document itself */
          .space-y-5 {
            background: #ffffff !important;
            background-color: #ffffff !important;
          }
          table {
            page-break-inside: auto;
          }
          tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          /* Repeat column headers on every printed page */
          .quotation-document .print-table-head {
            display: table-header-group !important;
          }
          /* Keep the tax breakup, totals and signature blocks on one page */
          .quotation-document .print-keep-together {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          /* Print-optimised page break helpers */
          .print-page-break {
            page-break-after: always;
            break-after: page;
          }
        }
      `}</style>
    </div>
  );
}
