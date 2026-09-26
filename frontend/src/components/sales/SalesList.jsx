import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiPlus, FiTrash2, FiSearch, FiLoader, FiEye, FiPrinter, FiX
} from 'react-icons/fi';
import { fetchSales, deleteSale } from '../../services/salesService';
import { fmt, paymentBadge, saleStatusFor } from '../../utils/format';

export default function SalesList() {
  const navigate = useNavigate();
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 50;

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await fetchSales({
        search, paymentStatus: filterStatus, dateFrom: filterFrom, dateTo: filterTo, page, limit
      });
      if (res?.data) {
        setSales(res.data);
        setTotal(res.total || 0);
      } else {
        setSales(Array.isArray(res) ? res : []);
        setTotal(Array.isArray(res) ? res.length : 0);
      }
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to load sales');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadData, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, filterStatus, filterFrom, filterTo, page]);

  const handleDelete = async (s) => {
    if (!window.confirm(`Delete invoice "${s.invoiceNumber}"? Stock will be restored.`)) return;
    try {
      const res = await deleteSale(s.id);
      setNotice(res.message || 'Sale deleted');
      loadData();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete sale');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setFilterStatus('');
    setFilterFrom('');
    setFilterTo('');
    setPage(1);
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {notice && (
        <div className="flex items-center justify-between rounded-xl bg-amber-100/80 px-4 py-3 text-sm font-medium text-amber-900 shadow-sm">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="cursor-pointer text-amber-700 hover:text-amber-900">
            <FiX />
          </button>
        </div>
      )}

      {/* Filters — same layout/styling as the Purchase module */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-amber-500 focus-within:ring-4 focus-within:ring-amber-500/10 sm:max-w-md">
          <FiSearch className="shrink-0 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="min-w-0 flex-1 bg-transparent py-0.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search by invoice number or customer..."
            aria-label="Search sales invoices"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
          className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
          aria-label="Filter by payment status"
        >
          <option value="">All Status</option>
          <option value="Paid">Paid</option>
          <option value="Partial">Partially paid</option>
          <option value="Credit">Credit (udhaar)</option>
          <option value="Unpaid">Unpaid</option>
        </select>
        <input
          type="date"
          value={filterFrom}
          max={filterTo || undefined}
          onChange={(e) => { setFilterFrom(e.target.value); setPage(1); }}
          className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
          aria-label="Filter from date"
          title="From date"
        />
        <input
          type="date"
          value={filterTo}
          min={filterFrom || undefined}
          onChange={(e) => { setFilterTo(e.target.value); setPage(1); }}
          className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
          aria-label="Filter to date"
          title="To date"
        />
        {(search || filterStatus || filterFrom || filterTo) && (
          <button
            type="button"
            onClick={resetFilters}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-50 hover:text-red-500"
          >
            <FiX /> Clear
          </button>
        )}
        <button
          onClick={() => navigate('/sales/new')}
          className="ml-auto flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
        >
          <FiPlus className="text-base" /> Quick Bill
        </button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <FiLoader className="animate-spin text-xl" /> Loading...
          </div>
        ) : sales.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">No sales found. Create your first bill!</div>
        ) : (
          <div>
            <table className="min-w-[1000px] w-full text-center text-sm">
              <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
                <tr>
                  <th className="px-4 py-2.5">Invoice</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5">Items</th>
                  <th className="px-4 py-2.5">Total</th>
                  <th className="px-4 py-2.5">Paid</th>
                  <th className="px-4 py-2.5">Balance</th>
                  <th className="px-4 py-2.5">Payment</th>
                  <th className="px-4 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.map((s) => (
                  <tr key={s.id} className="transition-colors hover:bg-amber-50/40">
                    <td className="px-4 py-2 text-center leading-5 text-black">
                      <button
                        onClick={() => navigate(`/sales/${s.id}`)}
                        className="cursor-pointer font-medium text-black hover:underline"
                      >
                        {s.invoiceNumber || `SALE-${s.id}`}
                      </button>
                    </td>
                    <td className="px-4 py-2 text-center leading-5 text-black">
                      {s.saleDate ? new Date(s.saleDate).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="px-4 py-2 text-center leading-5 text-black">
                      {s.customerName || 'Walk-in Customer'}
                    </td>
                    <td className="px-4 py-2 text-center leading-5 text-black">{s.itemCount ?? '—'}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black font-semibold">{fmt(s.totalAmount ?? s.grandTotal)}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black font-semibold text-emerald-700">{fmt(s.paidAmount)}</td>
                    <td className={`px-4 py-2 text-center leading-5 text-black font-semibold ${Number(s.balanceAmount) > 0 ? 'text-orange-600' : 'text-slate-400'}`}>
                      {fmt(s.balanceAmount)}
                    </td>
                    <td className="px-4 py-2 text-center leading-5 text-black">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${paymentBadge(saleStatusFor(s))}`}>
                        {saleStatusFor(s)}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-center leading-5 text-black">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => navigate(`/sales/${s.id}`)}
                          className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                          title="View invoice"
                        >
                          <FiEye /> View
                        </button>
                        <button
                          onClick={() => navigate(`/sales/${s.id}?print=1`)}
                          className="flex cursor-pointer items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100"
                          title="Print invoice"
                        >
                          <FiPrinter /> Print
                        </button>
                        <button
                          onClick={() => handleDelete(s)}
                          className="flex cursor-pointer items-center rounded-lg bg-red-50 px-2 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-100"
                          title="Delete sale (restores stock)"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
            <p className="text-xs text-slate-500">Page {page} of {totalPages} ({total} invoices)</p>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
