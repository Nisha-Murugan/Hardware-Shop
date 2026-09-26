// ============================================================================
// Inward > Purchase Orders — list with backend-supported filters
// (status, supplier, search by PO no / supplier name, date range).
// ============================================================================
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiPlus, FiEye, FiEdit2, FiTrash2, FiSearch, FiLoader, FiX, FiChevronUp, FiChevronDown } from 'react-icons/fi';
import { listPurchaseOrders, removePurchaseOrder, changePurchaseOrderStatus } from './purchaseOrderService';
import { fetchSuppliers } from '../../../services/masterService';
import { PO_FILTER_STATUSES, canDeletePO, canEditPO, canCancelPO, statusStyle } from './poConstants';
import { fmtINR } from './poHelpers';
import { toast } from '../../Toast';

function SortableTh({ columnKey, label, sortKey, sortDir, onSort }) {
  const active = sortKey === columnKey;

  return (
    <th
      className="px-4 py-2.5 text-center"
      aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(columnKey)}
        title={`Sort by ${label}`}
        className={`group flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap font-semibold capitalize transition-colors ${
          active ? 'text-black' : 'text-black hover:text-slate-800'
        }`}
      >
        <span>{label}</span>
        {active ? (
          sortDir === 'asc' ? <FiChevronUp className="text-sm" /> : <FiChevronDown className="text-sm" />
        ) : (
          <FiChevronDown className="text-sm opacity-0 transition-opacity group-hover:opacity-50" />
        )}
      </button>
    </th>
  );
}

const PO_SORT_COLUMNS = {
  poNumber: { type: 'text', accessor: (order) => order.poNumber },
  poDate: { type: 'text', accessor: (order) => order.poDate },
  supplierName: { type: 'text', accessor: (order) => order.supplierName },
  itemCount: { type: 'number', accessor: (order) => order.itemCount },
  grandTotal: { type: 'number', accessor: (order) => order.grandTotal },
  status: { type: 'text', accessor: (order) => order.status },
};

const PO_STATUS_DOT_STYLES = {
  Draft: 'bg-slate-400',
  Sent: 'bg-blue-500',
  Confirmed: 'bg-indigo-500',
  'Partially Received': 'bg-amber-500',
  Received: 'bg-green-500',
  Cancelled: 'bg-red-500',
};

function StatusBadge({ status }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(status)}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${PO_STATUS_DOT_STYLES[status] || 'bg-slate-400'}`} />
      {status || '—'}
    </span>
  );
}

function sortValueOf(column, order) {
  const raw = column.accessor(order);
  if (column.type === 'number') {
    const number = Number(raw);
    return Number.isFinite(number) ? number : 0;
  }
  return String(raw || '').toLowerCase();
}

export default function PurchaseOrderList() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ status: '', supplierId: '', search: '', startDate: '', endDate: '' });
  const [sortKey, setSortKey] = useState('');
  const [sortDir, setSortDir] = useState('asc');

  const load = async (f = filters) => {
    setLoading(true);
    try {
      const params = {};
      if (f.status) params.status = f.status;
      if (f.supplierId) params.supplierId = f.supplierId;
      if (f.search) params.search = f.search;
      if (f.startDate) params.startDate = f.startDate;
      if (f.endDate) params.endDate = f.endDate;
      setOrders(await listPurchaseOrders(params));
    } catch {
      toast.error('Failed to load purchase orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers().then(setSuppliers).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-apply: table reloads whenever any filter changes (debounced for typing).
  useEffect(() => {
    const t = setTimeout(() => load(), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.status, filters.supplierId, filters.search, filters.startDate, filters.endDate]);

  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v }));

  const visibleOrders = useMemo(() => {
    const column = PO_SORT_COLUMNS[sortKey];
    if (!column) return orders;

    const direction = sortDir === 'desc' ? -1 : 1;
    return [...orders].sort((a, b) => {
      const valueA = sortValueOf(column, a);
      const valueB = sortValueOf(column, b);
      if (typeof valueA === 'number' && typeof valueB === 'number') {
        return (valueA - valueB) * direction;
      }
      return String(valueA).localeCompare(String(valueB)) * direction;
    });
  }, [orders, sortKey, sortDir]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'));
      return;
    }
    setSortKey(key);
    setSortDir('asc');
  };

  const clearSort = () => {
    setSortKey('');
    setSortDir('asc');
  };

  const hasFilters = Object.values(filters).some(Boolean);

  const onCancel = async (id) => {
    if (!window.confirm('Cancel this Purchase Order?')) return;
    try {
      await changePurchaseOrderStatus(id, 'Cancelled');
      toast.success('Purchase Order cancelled');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cancel failed');
    }
  };

  const onDelete = async (id) => {
    if (!window.confirm('Delete this Draft PO?')) return;
    try {
      await removePurchaseOrder(id);
      toast.success('Purchase Order deleted');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed (only Draft POs can be deleted)');
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {/* Search, filters and action row */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-amber-500 focus-within:ring-4 focus-within:ring-amber-500/10 sm:max-w-md">
          <FiSearch className="shrink-0 text-slate-400" />
          <input
            type="text"
            className="min-w-0 flex-1 bg-transparent py-0.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search by PO number or supplier..."
            value={filters.search}
            onChange={(e) => set('search', e.target.value)}
            aria-label="Search purchase orders"
          />
        </div>

        <select
          className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
          value={filters.status}
          onChange={(e) => set('status', e.target.value)}
          aria-label="Filter by status"
        >
          {PO_FILTER_STATUSES.map((status) => (
            <option key={status || 'all'} value={status}>{status || 'All Status'}</option>
          ))}
        </select>

        <select
          className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
          value={filters.supplierId}
          onChange={(e) => set('supplierId', e.target.value)}
          aria-label="Filter by supplier"
        >
          <option value="">All Suppliers</option>
          {suppliers.map((supplier) => (
            <option key={supplier.id} value={supplier.id}>{supplier.supplierName}</option>
          ))}
        </select>

        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => set('startDate', e.target.value)}
          aria-label="Filter from date"
          title="From date"
          className="rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
        />
        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => set('endDate', e.target.value)}
          aria-label="Filter to date"
          title="To date"
          className="rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
        />

        {sortKey && (
          <button
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border-[1.5px] border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700 transition-colors hover:bg-amber-100"
            onClick={clearSort}
            title="Clear column sorting"
          >
            <FiX /> Clear Sort
          </button>
        )}

        <button
          className="ml-auto flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
          onClick={() => navigate('/inward/purchase-orders/new')}
        >
          <FiPlus className="text-base" /> New Purchase Order
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <FiLoader className="animate-spin text-xl" /> Loading purchase orders...
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">
            {hasFilters ? 'No purchase orders match your filters.' : 'No purchase orders found. Create your first purchase order!'}
          </div>
        ) : (
          <table className="min-w-[1100px] w-full text-center text-sm">
            <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
              <tr>
                <SortableTh columnKey="poNumber" label="PO Number" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <SortableTh columnKey="poDate" label="Date" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <SortableTh columnKey="supplierName" label="Supplier" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <SortableTh columnKey="itemCount" label="Items" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <SortableTh columnKey="grandTotal" label="Grand Total" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <SortableTh columnKey="status" label="Status" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                <th className="px-4 py-2.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleOrders.map((order) => (
                <tr
                  key={order.id}
                  onClick={() => navigate(`/inward/purchase-orders/${order.id}`)}
                  className="cursor-pointer transition-colors hover:bg-amber-50/40"
                >
                  <td className="px-4 py-2 text-center leading-5 text-black">{order.poNumber || '—'}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">
                    {order.poDate ? new Date(order.poDate).toLocaleDateString('en-IN') : '—'}
                  </td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{order.supplierName || '—'}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{order.itemCount ?? '—'}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{fmtINR(order.grandTotal)}</td>
                  <td className="px-4 py-2 text-center leading-5">
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="px-4 py-2 leading-5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                        onClick={(event) => {
                          event.stopPropagation();
                          navigate(`/inward/purchase-orders/${order.id}`);
                        }}
                      >
                        <FiEye /> View
                      </button>
                      {canEditPO(order.status) && (
                        <button
                          type="button"
                          className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                          onClick={(event) => {
                            event.stopPropagation();
                            navigate(`/inward/purchase-orders/${order.id}/edit`);
                          }}
                        >
                          <FiEdit2 /> Edit
                        </button>
                      )}
                      {canDeletePO(order.status) && (
                        <button
                          type="button"
                          className="flex cursor-pointer items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100"
                          onClick={(event) => {
                            event.stopPropagation();
                            onDelete(order.id);
                          }}
                        >
                          <FiTrash2 /> Delete
                        </button>
                      )}
                      {canCancelPO(order.status) && (
                        <button
                          type="button"
                          className="flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-200"
                          onClick={(event) => {
                            event.stopPropagation();
                            onCancel(order.id);
                          }}
                        >
                          <FiX /> Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
