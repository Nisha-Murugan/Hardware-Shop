import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  FiArrowLeft, FiPrinter, FiLoader, FiTrash2, FiPlus, FiX,
  FiUser, FiPhone, FiMapPin, FiPackage, FiDollarSign, FiCreditCard
} from 'react-icons/fi';
import { fetchSale, recordSalePayment, deleteSale } from '../../services/salesService';
import { fmt, paymentBadge, saleStatusFor } from '../../utils/format';

const numberToWords = (num) => {
  const n = Number(num);
  if (!Number.isFinite(n)) return '';
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  if (n === 0) return 'Rupees Zero Only';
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

export default function SaleDetails() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({ amount: '', paymentMethod: 'Cash', paymentDate: new Date().toISOString().split('T')[0], notes: '' });
  const [collecting, setCollecting] = useState(false);

  const load = async () => {
    try {
      const data = await fetchSale(id);
      setSale(data);
      setPayForm((f) => ({ ...f, amount: Number(data.balanceAmount) > 0 ? String(data.balanceAmount) : '' }));
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to load invoice');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  useEffect(() => {
    if (searchParams.get('print') === '1' && sale) {
      const t = setTimeout(() => {
        window.print();
        searchParams.delete('print');
        setSearchParams(searchParams, { replace: true });
      }, 500);
      return () => clearTimeout(t);
    }
  }, [sale, searchParams, setSearchParams]);

  const handleCollect = async (e) => {
    e.preventDefault();
    setCollecting(true);
    try {
      const res = await recordSalePayment(id, {
        amount: Number(payForm.amount),
        paymentMethod: payForm.paymentMethod,
        paymentDate: payForm.paymentDate,
        notes: payForm.notes,
      });
      setNotice(res.message || 'Payment collected');
      setPayOpen(false);
      await load();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to record payment');
    } finally {
      setCollecting(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete invoice "${sale?.invoiceNumber}"? Stock will be restored.`)) return;
    try {
      await deleteSale(id);
      navigate('/sales');
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete sale');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-amber-600">
        <FiLoader className="animate-spin text-3xl" />
      </div>
    );
  }

  if (!sale) {
    return (
      <div className="py-20 text-center text-slate-500">
        <p className="text-base font-semibold">Invoice not found.</p>
        <button onClick={() => navigate('/sales')} className="mt-4 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white">Back to Sales</button>
      </div>
    );
  }

  const isIntra = (Number(sale.cgstAmount) || 0) > 0 || (Number(sale.sgstAmount) || 0) > 0;
  const dmy = (d) => (d ? new Date(d).toLocaleDateString('en-IN') : '—');
  const money = (v) => Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const round2 = (v) => Math.round(Number(v || 0) * 100) / 100;

  // Group items by HSN for the tax breakup tables (per-item taxable value & tax amounts)
  const hsnGroups = {};
  for (const item of sale.items || []) {
    const hsn = item.hsnNumber || '—';
    const rate = Number(item.taxPercent) || 0;
    const taxable = Number(item.taxableAmount);
    const cgst = Number(item.cgstAmount) || 0;
    const sgst = Number(item.sgstAmount) || 0;
    const igst = Number(item.igstAmount) || 0;
    if (!hsnGroups[hsn]) hsnGroups[hsn] = { hsn, rate, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
    hsnGroups[hsn].taxable += Number.isFinite(taxable) ? taxable : Math.max(0, (Number(item.amount) || 0) - cgst - sgst - igst);
    hsnGroups[hsn].cgst += cgst;
    hsnGroups[hsn].sgst += sgst;
    hsnGroups[hsn].igst += igst;
    if (rate > hsnGroups[hsn].rate) hsnGroups[hsn].rate = rate;
  }
  const hsnRows = Object.values(hsnGroups);
  const taxableTotal = round2(hsnRows.reduce((s, g) => s + g.taxable, 0));
  // Tamil Nadu supply → CGST+SGST; any other state → IGST
  const isIntraState = String(sale.customerState || '').trim().toLowerCase() === 'tamil nadu';

  return (
    <div className="space-y-5">
      {/* Invoice header card — customer, invoice meta and actions in one place */}
      <div className="rounded-2xl bg-white p-5 shadow-sm print:hidden">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => navigate('/sales')}
            className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
          >
            <FiArrowLeft /> Back to Sales
          </button>
          <div className="mr-auto">
            <p className="font-mono text-lg font-bold leading-tight text-black">{sale.invoiceNumber}</p>
            <p className="text-[11px] text-slate-500">
              {dmy(sale.saleDate)}{sale.salesmanName ? ` · Billed by ${sale.salesmanName}` : ''}
            </p>
          </div>
          <span className={`rounded-xl border px-3 py-2 text-xs font-bold ${paymentBadge(saleStatusFor(sale))}`}>
            {saleStatusFor(sale)}
          </span>
          {Number(sale.balanceAmount) > 0.005 && (
            <button onClick={() => setPayOpen(true)} className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700">
              <FiPlus /> Collect {fmt(sale.balanceAmount)}
            </button>
          )}
          <button onClick={() => window.print()} className="flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50">
            <FiPrinter /> Print
          </button>
          <button onClick={() => navigate('/sales/new')} className="flex cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700">
            <FiPlus /> New Bill
          </button>
          <button onClick={handleDelete} title="Delete invoice" className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-100">
            <FiTrash2 />
          </button>
        </div>

        {/* Customer + note strip */}
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-1.5 border-t border-slate-100 pt-4 text-xs">
          <span className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
            <FiUser className="text-amber-600" /> {sale.customerName}
          </span>
          {sale.customerMobile && (
            <span className="flex items-center gap-1.5 text-slate-500"><FiPhone /> {sale.customerMobile}</span>
          )}
          {sale.customerGstNumber && <span className="font-mono text-slate-500">GSTIN: {sale.customerGstNumber}</span>}
          {(sale.customerAddress || sale.customerCity || sale.customerState) && (
            <span className="flex items-start gap-1.5 text-slate-500">
              <FiMapPin className="mt-0.5 shrink-0" />
              {[sale.customerAddress, sale.customerCity, sale.customerState].filter(Boolean).join(', ')}
            </span>
          )}
          {sale.notes && <span className="w-full italic text-slate-400">Note: {sale.notes}</span>}
        </div>
      </div>

      {notice && (
        <div className="rounded-xl bg-amber-100 p-3.5 text-xs font-medium text-amber-900 print:hidden">{notice}</div>
      )}

      {/* Screen items table */}
      <section className="rounded-2xl bg-white p-6 shadow-sm print:hidden">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <FiPackage className="text-base" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-wide text-black sm:text-lg">Items</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {(sale.items || []).length} product{(sale.items || []).length === 1 ? '' : 's'} &middot;{' '}
                {(sale.items || []).reduce((s, it) => s + (Number(it.quantity) || 0), 0)} total qty
              </p>
            </div>
          </div>
        </div>

        <div className="-mx-6 overflow-x-auto">
          <table className="w-full table-fixed text-left text-sm">
            <thead className="bg-slate-50 text-sm font-semibold capitalize text-slate-500 [&>th]:text-center">
              <tr>
                <th className="w-12 px-4 py-3 text-center">#</th>
                <th className="px-4 py-3">Product</th>
                <th className="w-24 px-3 py-3 text-center">HSN</th>
                <th className="w-16 px-3 py-3 text-center">Qty</th>
                <th className="w-24 px-3 py-3 text-center">Rate</th>
                <th className="w-16 px-3 py-3 text-center">Disc%</th>
                <th className="w-16 px-3 py-3 text-center">GST%</th>
                <th className="w-28 px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(sale.items || []).map((item, idx) => (
                <tr key={item.itemId || idx} className="transition hover:bg-amber-50/40">
                  <td className="px-4 py-3 text-center"><span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">{idx + 1}</span></td>
                  <td className="px-4 py-3">
                    <p className="truncate font-semibold text-slate-800">{item.productName}</p>
                    {item.sku && <p className="truncate font-mono text-[10px] text-slate-400">SKU: {item.sku}</p>}
                  </td>
                  <td className="px-3 py-3 text-center font-mono text-xs text-slate-500">{item.hsnNumber || '—'}</td>
                  <td className="px-3 py-3 text-center"><span className="rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">{item.quantity}</span></td>
                  <td className="px-3 py-3 text-right">{fmt(item.sellingRate ?? item.unitRate)}</td>
                  <td className="px-3 py-3 text-center">{item.discountPercent ? `${item.discountPercent}%` : '—'}</td>
                  <td className="px-3 py-3 text-center">{item.taxPercent ? `${item.taxPercent}%` : '0%'}</td>
                  <td className="px-4 py-3 text-right font-bold">{fmt(item.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {/* Payment History + Invoice Summary — side by side */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 print:hidden">
        {(sale.payments || []).length > 0 && (
          <section className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <FiCreditCard className="text-base" />
                </div>
                <div>
                  <h2 className="text-base font-bold tracking-wide text-black sm:text-lg">Payment History</h2>
                  <p className="mt-0.5 text-xs text-slate-500">{(sale.payments || []).length} payment{(sale.payments || []).length === 1 ? '' : 's'} received</p>
                </div>
              </div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">{fmt(sale.paidAmount)} received</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-left text-sm">
                <thead className="bg-slate-50 text-sm font-semibold capitalize text-slate-500 [&>th]:text-center">
                  <tr>
                    <th className="w-12 px-4 py-3 text-center">#</th>
                    <th className="px-4 py-3">Payment Date</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="w-32 px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(sale.payments || []).map((p, idx) => (
                    <tr key={p.id} className="transition hover:bg-amber-50/40">
                      <td className="px-4 py-2 text-center leading-5 text-black font-bold text-slate-400">{idx + 1}</td>
                      <td className="px-4 py-2 text-center leading-5 text-black">{dmy(p.paymentDate)}</td>
                      <td className="px-4 py-2 text-center leading-5 text-black">
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">{p.paymentMethod}</span>
                        {p.notes && <p className="mt-0.5 truncate text-[10px] text-slate-400">{p.notes}</p>}
                      </td>
                      <td className="px-4 py-2 text-right leading-5 text-black font-semibold">{fmt(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <div className="flex justify-end">
          <div className="w-full space-y-2 rounded-2xl border border-amber-200 bg-white p-5 shadow-sm lg:max-w-sm">
            <h4 className="mb-1 flex items-center gap-2 text-sm font-bold text-slate-800">
              <FiDollarSign className="text-amber-600" /> Invoice Summary
            </h4>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Sub Total</span>
              <span className="font-semibold">{fmt(sale.subtotal)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Discount</span>
              <span className="text-red-500">-{fmt(sale.discountAmount)}</span>
            </div>
            {isIntra ? (
              <>
                <div className="flex justify-between text-sm text-slate-600"><span>CGST</span><span>{fmt(sale.cgstAmount)}</span></div>
                <div className="flex justify-between text-sm text-slate-600"><span>SGST</span><span>{fmt(sale.sgstAmount)}</span></div>
              </>
            ) : (
              <div className="flex justify-between text-sm text-slate-600"><span>IGST</span><span>{fmt(sale.igstAmount)}</span></div>
            )}
            {Number(sale.roundOff) !== 0 && (
              <div className="flex justify-between text-sm text-slate-600"><span>Round Off</span><span>{fmt(sale.roundOff)}</span></div>
            )}
            <div className="border-t border-amber-200 pt-2 flex justify-between text-sm font-bold text-slate-800">
              <span>Grand Total</span>
              <span className="text-amber-600">{fmt(sale.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-sm text-slate-600">
              <span>Paid</span>
              <span className="text-emerald-700">{fmt(sale.paidAmount)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-slate-800">
              <span>Balance</span>
              <span className={Number(sale.balanceAmount) > 0 ? 'text-orange-600' : 'text-slate-400'}>{fmt(sale.balanceAmount)}</span>
            </div>
            <p className="pt-1 text-[11px] text-slate-400">Amount in words: {numberToWords(sale.totalAmount)}</p>
          </div>
        </div>
      </div>

      {/* Print-only tax invoice — normal white background, bold text */}
      <div className="sale-document hidden bg-white font-sans text-[11px] font-medium leading-relaxed text-black print:block" style={{ backgroundColor: '#ffffff' }}>
        {/* Letterhead — placeholder details, will be updated later */}
        <div className="flex items-start justify-between gap-6 border-b-2 border-black bg-white pb-3 text-black">
          <div className="font-medium">
            <h1 className="text-2xl font-extrabold uppercase tracking-wide text-black">Hardware Shop</h1>
            <p className="mt-2">No. 12, Anna Salai, Velachery,</p>
            <p>Chennai - 600042, Tamil Nadu, India</p>
            <p className="font-semibold">Phone: 044-1234 5678   |   Email: support@hardwareshop.in</p>
            <p className="font-bold">GSTIN: 33ABCDE1234F1Z5</p>
          </div>
          <div className="min-w-[290px] rounded border border-slate-400 bg-white px-4 py-2.5 text-black">
            <p className="text-center text-lg font-extrabold uppercase tracking-wide text-black">Tax Invoice</p>
            <table className="mt-1.5 w-full font-medium">
              <tbody>
                <tr><td className="w-24 whitespace-nowrap py-0.5 align-top font-semibold">Invoice No</td><td className="w-3 align-top">:</td><td className="font-bold text-black">{sale.invoiceNumber}</td></tr>
                <tr><td className="whitespace-nowrap py-0.5 align-top font-semibold">Invoice Date</td><td className="align-top">:</td><td className="font-semibold">{dmy(sale.saleDate)}</td></tr>
                <tr><td className="whitespace-nowrap py-0.5 align-top font-semibold">Payment Mode</td><td>:</td><td className="font-semibold">{sale.paymentMethod || 'Cash'}</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Bill To / Shipping Address */}
        <div className="mt-3 grid grid-cols-2 gap-6 font-medium text-black">
          <div>
            <p className="font-bold">Bill To:</p>
            <p className="mt-1 font-bold">{sale.customerName || 'Walk-in Customer'}</p>
            {(sale.customerAddress || sale.customerCity || sale.customerState) && (
              <p className="font-medium">{[sale.customerAddress, [sale.customerCity, sale.customerPincode].filter(Boolean).join(' - ')].filter(Boolean).join(', ')}</p>
            )}
            {sale.customerState && <p className="font-medium">{sale.customerState}, India</p>}
            {sale.customerMobile && <p className="font-medium">Phone: {sale.customerMobile}</p>}
            {sale.customerGstNumber && <p className="font-bold">GSTIN: {sale.customerGstNumber}</p>}
          </div>
          <div>
            <p className="font-bold">Shipping Address:</p>
            <p className="mt-1 font-bold">{sale.customerName || 'Walk-in Customer'}</p>
            {(sale.customerAddress || sale.customerCity || sale.customerState) && (
              <p className="font-medium">{[sale.customerAddress, [sale.customerCity, sale.customerPincode].filter(Boolean).join(' - ')].filter(Boolean).join(', ')}</p>
            )}
            {sale.customerState && <p className="font-medium">{sale.customerState}, India</p>}
            {sale.customerMobile && <p className="font-medium">Phone: {sale.customerMobile}</p>}
          </div>
        </div>
        {/* Items table */}
        <table className="mt-3 w-full border-collapse bg-white text-center text-[11px] font-medium text-black">
          <thead className="[&>th]:text-center">
            <tr className="bg-white font-bold text-black">
              <th className="border border-slate-400 px-2 py-1.5 font-bold">S.No</th>
              <th className="border border-slate-400 px-2 py-1.5 text-left font-bold">Product Description</th>
              <th className="border border-slate-400 px-2 py-1.5 font-bold">HSN/SAC</th>
              <th className="border border-slate-400 px-2 py-1.5 font-bold">Qty</th>
              <th className="border border-slate-400 px-2 py-1.5 font-bold">Unit Price (₹)</th>
              <th className="border border-slate-400 px-2 py-1.5 font-bold">Total Price (₹)</th>
            </tr>
          </thead>
          <tbody className="font-medium text-black">
            {(sale.items || []).map((item, idx) => (
              <tr key={item.itemId || idx} className="bg-white">
                <td className="border border-slate-400 bg-white px-2 py-1 text-center font-semibold">{idx + 1}</td>
                <td className="border border-slate-400 bg-white px-2 py-1 text-left font-semibold">{item.productName}</td>
                <td className="border border-slate-400 bg-white px-2 py-1 text-center font-medium">{item.hsnNumber || '—'}</td>
                <td className="border border-slate-400 bg-white px-2 py-1 text-center font-semibold">{item.quantity} {item.unitName || ''}</td>
                <td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(item.sellingRate ?? item.unitRate)}</td>
                <td className="border border-slate-400 bg-white px-2 py-1 text-right font-bold">{money(item.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Tax breakup table — CGST+SGST for Tamil Nadu, IGST for other states */}
        <div className="mt-3">
          {isIntraState ? (
            <div>
              <p className="border border-slate-400 bg-white px-2 py-1 font-bold uppercase text-black">Tax Breakup (For Tamil Nadu - CGST + SGST)</p>
              <table className="w-full border-collapse bg-white text-center text-[10px] font-medium text-black">
                <thead className="[&>th]:text-center">
                  <tr className="bg-white font-bold text-black">
                    <th className="border border-slate-400 px-1 py-1 font-bold">HSN/SAC</th>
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
                    <td className="border border-slate-400 bg-white px-1 py-1" colSpan={2}>Total Tax (TN)</td>
                    <td className="border border-slate-400 bg-white px-1 py-1">-</td>
                    <td className="border border-slate-400 bg-white px-1 py-1 text-right">{money(sale.cgstAmount)}</td>
                    <td className="border border-slate-400 bg-white px-1 py-1">-</td>
                    <td className="border border-slate-400 bg-white px-1 py-1 text-right">{money(sale.sgstAmount)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <div>
              <p className="border border-slate-400 bg-white px-2 py-1 font-bold uppercase text-black">Tax Breakup (For Other State - IGST)</p>
              <table className="w-full border-collapse bg-white text-center text-[10px] font-medium text-black">
                <thead className="[&>th]:text-center">
                  <tr className="bg-white font-bold text-black">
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
                    <td className="border border-slate-400 bg-white px-1 py-1" colSpan={2}>Total Tax (Other State)</td>
                    <td className="border border-slate-400 bg-white px-1 py-1">-</td>
                    <td className="border border-slate-400 bg-white px-1 py-1 text-right">{money(sale.igstAmount)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
        {/* Totals */}
        <div className="mt-3 flex justify-end">
          <div className="w-full max-w-md">
            <table className="w-full border-collapse bg-white text-[11px] font-medium text-black">
              <tbody>
                <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">Sub Total (₹)</td><td className="w-28 border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(taxableTotal)}</td></tr>
                {Number(sale.discountAmount) > 0 && (
                  <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">Discount (₹)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(sale.discountAmount)}</td></tr>
                )}
                {isIntraState ? (
                  <>
                    <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">CGST (TN {hsnRows[0]?.rate ? hsnRows[0].rate / 2 : 0}%)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(sale.cgstAmount)}</td></tr>
                    <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">SGST (TN {hsnRows[0]?.rate ? hsnRows[0].rate / 2 : 0}%)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(sale.sgstAmount)}</td></tr>
                  </>
                ) : (
                  <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">IGST (Other State {hsnRows[0]?.rate || 0}%)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(sale.igstAmount)}</td></tr>
                )}
                {Number(sale.roundOff) !== 0 && (
                  <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">Round Off (₹)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(sale.roundOff)}</td></tr>
                )}
                <tr className="font-bold text-black"><td className="border border-slate-400 bg-white px-2 py-1">Total Amount (₹)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right">{money(sale.totalAmount)}</td></tr>
                <tr><td className="border border-slate-400 bg-white px-2 py-1 font-semibold">Paid ({sale.paymentMethod || 'Cash'}) (₹)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right font-semibold">{money(sale.paidAmount)}</td></tr>
                <tr className="font-bold text-black"><td className="border border-slate-400 bg-white px-2 py-1">Balance (₹)</td><td className="border border-slate-400 bg-white px-2 py-1 text-right">{money(sale.balanceAmount)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <p className="mt-2 font-bold text-black">Amount in words: {numberToWords(sale.totalAmount)}</p>

        {/* Terms & Conditions */}
        <div className="mt-2 text-black">
          <p className="font-bold">Terms &amp; Conditions</p>
          <ol className="mt-0.5 list-decimal space-y-0.5 pl-4 text-[10px]">
            <li>Goods once sold will not be taken back or exchanged.</li>
            <li>Warranty as per manufacturer's policy only.</li>
            <li>All disputes subject to Chennai jurisdiction.</li>
            <li>Amount is inclusive of all applicable taxes.</li>
          </ol>
        </div>

        <p className="mt-4 text-center font-bold italic text-black">Thank You for Shopping with Us!</p>

        <div className="mt-10 flex items-end justify-between gap-8 text-black">
          <div><div className="h-8" /><div className="border-t border-black pt-1"><p className="font-bold">Customer Signature</p></div></div>
          <div className="text-right"><div className="h-8" /><div className="border-t border-black pt-1"><p className="font-bold uppercase">For Hardware Shop</p><p className="text-[10px] font-medium">Authorised Signature</p></div></div>
        </div>
      </div>

      {/* Collect payment modal */}
      {payOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm print:hidden" onClick={() => setPayOpen(false)}>
          <form onSubmit={handleCollect} onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl bg-amber-50 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-800">Collect Due — {fmt(sale.balanceAmount)}</h3>
              <button type="button" onClick={() => setPayOpen(false)} className="cursor-pointer text-slate-400 hover:text-slate-600"><FiX className="text-xl" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Amount *</label>
                <input
                  type="number" min="0.01" max={sale.balanceAmount} step="0.01" required
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-bold text-slate-800 outline-none focus:border-emerald-500"
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Method</label>
                  <select
                    value={payForm.paymentMethod}
                    onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}
                    className="w-full cursor-pointer rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"
                  >
                    {['Cash', 'UPI', 'Card', 'Bank Transfer'].map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Date</label>
                  <input
                    type="date" value={payForm.paymentDate}
                    onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Note</label>
                <input
                  value={payForm.notes}
                  onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                  placeholder="Received by..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setPayOpen(false)} className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">Cancel</button>
              <button type="submit" disabled={collecting} className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">
                {collecting && <FiLoader className="animate-spin" />} Collect
              </button>
            </div>
          </form>
        </div>
      )}

      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 10mm 12mm; }
          html, body { background: #fff !important; background-color: #fff !important; color: #000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          aside, header, .print\\:hidden { display: none !important; }
          html, body, #root, main { padding: 0 !important; background: #ffffff !important; background-color: #ffffff !important; overflow: visible !important; }
          .sale-document {
            display: block !important;
            background: #ffffff !important;
          }
          /* Print with a clean white background — no grey/sandal shading */
          .sale-document,
          .sale-document div,
          .sale-document table,
          .sale-document thead,
          .sale-document tbody,
          .sale-document tr,
          .sale-document th,
          .sale-document td,
          .sale-document p,
          .sale-document h1,
          .sale-document li {
            background: #ffffff !important;
            background-color: #ffffff !important;
            color: #000000 !important;
          }
          .space-y-5 > *:not(.sale-document) { display: none !important; }
          /* Kill the app's amber page background in print — sandal patch comes from
             html/body/#root/main, not from the document itself */
          .space-y-5 {
            background: #ffffff !important;
            background-color: #ffffff !important;
          }
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; }
        }
      `}</style>
    </div>
  );
}
