import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiPlus, FiEdit2, FiTrash2, FiSearch, FiLoader, FiEye, FiPrinter,
  FiFileText, FiFilter, FiX
} from 'react-icons/fi';
import { fetchQuotations, deleteQuotation, updateQuotationStatus } from '../../services/quotationService';
import { fetchCustomers } from '../../services/masterService';

const fmt = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

const statusBadge = (status) => {
  switch (status) {
    case 'Draft':
      return 'bg-slate-100 text-slate-700 border-slate-200';
    case 'Sent':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Accepted':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Converted':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    case 'Rejected':
      return 'bg-red-50 text-red-600 border-red-200';
    case 'Expired':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};

export default function QuotationsList() {
  const navigate = useNavigate();
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');
  const [filterCustomer, setFilterCustomer] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [notice, setNotice] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 50;

  const loadData = async () => {
    setLoading(true);
    try {
      const [quoteRes, custRes] = await Promise.all([
        fetchQuotations({
          search,
          customerId: filterCustomer,
          status: filterStatus,
          dateFrom: filterDateFrom,
          dateTo: filterDateTo,
          page,
          limit
        }),
        fetchCustomers().catch(() => [])
      ]);

      if (quoteRes.data) {
        setQuotations(quoteRes.data);
        setTotal(quoteRes.total || 0);
      } else {
        setQuotations(Array.isArray(quoteRes) ? quoteRes : []);
        setTotal(quoteRes.length || 0);
      }
      setCustomers(custRes || []);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to load quotations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, filterCustomer, filterStatus, filterDateFrom, filterDateTo, page]);

  const handleDelete = async (q) => {
    if (!window.confirm(`Are you sure you want to delete quotation "${q.quotationNumber}"?`)) return;
    try {
      await deleteQuotation(q.id);
      setNotice(`Quotation ${q.quotationNumber} deleted successfully`);
      loadData();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete quotation');
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    setUpdatingId(id);
    try {
      await updateQuotationStatus(id, newStatus);
      setNotice(`Quotation marked as ${newStatus}`);
      loadData();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setFilterCustomer('');
    setFilterStatus('');
    setFilterDateFrom('');
    setFilterDateTo('');
    setPage(1);
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {/* Notice Banner */}
      {notice && (
        <div className="flex items-center justify-between rounded-xl bg-amber-100/80 px-4 py-3 text-sm font-medium text-amber-900 shadow-sm">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="cursor-pointer text-amber-700 hover:text-amber-900">
            <FiX />
          </button>
        </div>
      )}

      {/* Search, filters and action row */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-amber-500 focus-within:ring-4 focus-within:ring-amber-500/10 sm:max-w-md">
          <FiSearch className="shrink-0 text-slate-400" />
          <input
            type="text"
            className="min-w-0 flex-1 bg-transparent py-0.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search by quote number or customer..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            aria-label="Search quotations"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
          aria-label="Filter by status"
          className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
        >
          <option value="">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Sent">Sent</option>
          <option value="Accepted">Accepted</option>
          <option value="Converted">Converted to Sale</option>
          <option value="Rejected">Rejected</option>
          <option value="Expired">Expired</option>
        </select>
        <select
          value={filterCustomer}
          onChange={(e) => { setFilterCustomer(e.target.value); setPage(1); }}
          aria-label="Filter by customer"
          className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
        >
          <option value="">All Customers</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.customerName || c.companyName || c.name}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={filterDateFrom}
          onChange={(e) => { setFilterDateFrom(e.target.value); setPage(1); }}
          aria-label="Filter from date"
          title="From date"
          className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
        />
        <input
          type="date"
          value={filterDateTo}
          onChange={(e) => { setFilterDateTo(e.target.value); setPage(1); }}
          aria-label="Filter to date"
          title="To date"
          className="shrink-0 cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
        />
        {(search || filterCustomer || filterStatus || filterDateFrom || filterDateTo) && (
          <button
            type="button"
            onClick={resetFilters}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-50 hover:text-red-500"
          >
            <FiX /> Clear
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate('/quotations/new')}
          className="ml-auto flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
        >
          <FiPlus className="text-base" /> New Quotation
        </button>
      </div>

      {/* Quotations Table */}
      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-amber-600">
            <FiLoader className="animate-spin text-3xl" />
          </div>
        ) : quotations.length === 0 ? (
          <div className="py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-500">
              <FiFileText className="text-2xl" />
            </div>
            <h3 className="mt-3 text-base font-semibold text-slate-800">No Quotations Found</h3>
            <p className="mt-1 text-sm text-slate-400">
              {search || filterStatus || filterCustomer ? 'Try adjusting your search filters.' : 'Create your first customer quotation to get started.'}
            </p>
            <button
              onClick={() => navigate('/quotations/new')}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              <FiPlus /> New Quotation
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[1100px] w-full text-center text-sm">
              <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
                <tr>
                  <th className="px-4 py-2.5">Quotation No</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Customer</th>
                  <th className="px-4 py-2.5">Valid until</th>
                  <th className="px-4 py-2.5">Items</th>
                  <th className="px-4 py-2.5">Grand Total</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quotations.map((q) => (
                  <tr
                    key={q.id}
                    className="transition-colors hover:bg-amber-50/40"
                  >
                    <td className="px-4 py-2 text-center leading-5 text-black">
                      <button
                        type="button"
                        onClick={() => navigate(`/quotations/${q.id}`)}
                        className="cursor-pointer font-mono text-black hover:text-amber-700 hover:underline"
                      >
                        {q.quotationNumber}
                      </button>
                    </td>
                    <td className="px-4 py-2 text-center leading-5 text-black">
                      {q.quotationDate ? new Date(q.quotationDate).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="px-4 py-2 text-center leading-5 text-black">{q.customerName || 'Walk-in Customer'}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black">
                      {q.validUntil ? new Date(q.validUntil).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="px-4 py-2 text-center leading-5 text-black">{q.itemCount ?? '—'}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black">{fmt(q.grandTotal)}</td>
                    <td className="px-4 py-2 text-center leading-5">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${statusBadge(q.status)}`}>
                        {q.status}
                      </span>
                    </td>
                    <td className="px-4 py-2 leading-5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => navigate(`/quotations/${q.id}`)}
                          className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-100"
                          title="View & Print Quotation"
                        >
                          <FiEye /> View
                        </button>
                        <button
                          onClick={() => navigate(`/quotations/${q.id}?print=1`)}
                          className="flex cursor-pointer items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                          title="Print Quotation"
                        >
                          <FiPrinter /> Print
                        </button>
                        {q.status !== 'Converted' && (
                          <button
                            onClick={() => navigate(`/quotations/${q.id}/edit`)}
                            className="flex cursor-pointer items-center rounded-lg bg-blue-50 px-2 py-1.5 text-xs font-medium text-blue-600 transition hover:bg-blue-100"
                            title="Edit Quotation"
                          >
                            <FiEdit2 />
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(q)}
                          className="flex cursor-pointer items-center rounded-lg bg-red-50 px-2 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-100"
                          title="Delete Quotation"
                        >
                          <FiTrash2 />
                        </button>
                        {q.status === 'Draft' && (
                          <button
                            onClick={() => handleStatusChange(q.id, 'Sent')}
                            disabled={updatingId === q.id}
                            className="flex cursor-pointer items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-60"
                            title="Send this quotation to the customer"
                          >
                            {updatingId === q.id && <FiLoader className="animate-spin" />} Send
                          </button>
                        )}
                        {q.status === 'Sent' && (
                          <button
                            onClick={() => handleStatusChange(q.id, 'Accepted')}
                            disabled={updatingId === q.id}
                            className="flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-600 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                            title="Mark this quotation as accepted by the customer"
                          >
                            {updatingId === q.id && <FiLoader className="animate-spin" />} Accept
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3">
            <p className="text-xs text-slate-500">
              Showing page {page} of {totalPages} ({total} total quotes)
            </p>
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
