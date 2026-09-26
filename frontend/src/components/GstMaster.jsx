import React, { useEffect, useMemo, useState } from 'react';
import { toast } from './Toast';
import { api } from '../services/api';
import { FiPlus, FiEdit2, FiTrash2, FiX, FiLoader, FiSearch, FiPercent } from 'react-icons/fi';

const API_URL = '/gst';

// Allows only non-negative numbers with at most 2 decimal places (e.g. 5, 5.5, 5.55).
const GST_PERCENT_INPUT_PATTERN = /^(\d*\.?\d{0,2})$/;

function StatusBadge({ status }) {
  const active = status === 'Active';
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${
        active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
      }`}
    >
      {status === 'Active' ? 'Active' : 'Inactive'}
    </span>
  );
}

// Normalise a persisted GST % (e.g. "5.00" from DECIMAL) to a clean display value (5, 5.5, 5.55).
function normalizeGstPercent(value) {
  if (value === null || value === undefined || value === '') return '';
  return String(Number(value));
}

function GstMaster() {
  const [gstRates, setGstRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGst, setEditingGst] = useState(null);
  const [form, setForm] = useState({ gstPercent: '', status: 'Active' });
  const [gstPercentError, setGstPercentError] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  // Mirror inline notice as a toaster popup.
  useEffect(() => {
    if (!notice) return;
    if (/^(Failed|Error|Something)/i.test(notice)) toast.error(notice);
    else toast.success(notice);
  }, [notice]);

  const fetchGstRates = async () => {
    try {
      const response = await api.get(API_URL);
      const sorted = [...response.data].sort(
        (a, b) => Number(a.gstPercent) - Number(b.gstPercent)
      );
      setGstRates(sorted);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to fetch GST rates');
    } finally {
      setLoading(false);
    }
  };

  // Fetch GST rates once on mount (loading state starts as true).
  // All setState calls inside fetchGstRates run asynchronously after the API resolves.
  useEffect(() => {
    // oxlint-disable-next-line -- fetch on mount; setStates run async after the API resolves
    fetchGstRates();
  }, []);

  const filteredGstRates = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return gstRates;
    return gstRates.filter(
      (gst) =>
        normalizeGstPercent(gst.gstPercent).toLowerCase().includes(q) ||
        (gst.status || '').toLowerCase().includes(q)
    );
  }, [gstRates, search]);

  const openAddModal = () => {
    setEditingGst(null);
    setForm({ gstPercent: '', status: 'Active' });
    setFormError('');
    setGstPercentError('');
    setModalOpen(true);
  };

  const openEditModal = (gst) => {
    setEditingGst(gst);
    setForm({ gstPercent: normalizeGstPercent(gst.gstPercent), status: gst.status || 'Active' });
    setFormError('');
    setGstPercentError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingGst(null);
    setFormError('');
    setGstPercentError('');
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Numbers only, with a maximum of 2 decimal places (e.g. 5, 5.5, 5.55 not 5.555).
  // Invalid keystrokes are rejected and the previous valid value is kept.
  const handleGstPercentChange = (e) => {
    const raw = e.target.value;
    let candidate = raw;

    if (raw === '') {
      setForm({ ...form, gstPercent: '' });
      setGstPercentError('');
      return;
    }

    // Allow a bare "." while typing (normalised to "0."), e.g. user typing ".5".
    if (candidate === '.') {
      candidate = '0.';
    } else if (candidate.startsWith('.') && !candidate.startsWith('0')) {
      candidate = `0${candidate}`;
    }

    if (GST_PERCENT_INPUT_PATTERN.test(candidate)) {
      setForm({ ...form, gstPercent: candidate });
      setGstPercentError('');
    } else {
      setGstPercentError('Numbers only with a maximum of 2 decimal places');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const gstValue = Number(form.gstPercent);
    if (form.gstPercent === '' || !Number.isFinite(gstValue)) {
      setFormError('GST % is required');
      return;
    }
    if (gstValue < 0 || gstValue > 100) {
      setFormError('GST % must be between 0 and 100');
      return;
    }

    setFormError('');
    setGstPercentError('');
    setSaving(true);

    try {
      if (editingGst) {
        await api.put(`${API_URL}/${editingGst.id}`, form);
        setNotice('GST updated successfully');
      } else {
        await api.post(API_URL, form);
        setNotice('GST added successfully');
      }
      closeModal();
      fetchGstRates();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (gst) => {
    if (!window.confirm(`Delete GST ${gst.gstPercent}%?`)) return;

    try {
      await api.delete(`${API_URL}/${gst.id}`);
      setNotice('GST deleted successfully');
      fetchGstRates();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete GST');
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {/* Search and action row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-amber-500 focus-within:ring-4 focus-within:ring-amber-500/10 sm:max-w-md">
          <FiSearch className="shrink-0 text-slate-400" />
          <input
            type="text"
            className="min-w-0 flex-1 bg-transparent py-0.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search by GST % or status..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search GST rates"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="cursor-pointer text-slate-400 hover:text-slate-600"
              aria-label="Clear GST search"
            >
              <FiX className="text-sm" />
            </button>
          )}
        </div>

        <button
          className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
          onClick={openAddModal}
        >
          <FiPlus className="text-base" /> Add GST
        </button>
      </div>

      {/* Notice Banner */}
      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <span>{notice}</span>
          <button className="cursor-pointer text-amber-400 transition-colors hover:text-amber-600" onClick={() => setNotice('')}>
            <FiX />
          </button>
        </div>
      )}

      {/* GST Table */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <FiLoader className="animate-spin text-xl" /> Loading GST rates...
          </div>
        ) : filteredGstRates.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">
            {search.trim() ? 'No GST rates match your search.' : 'No GST rates found. Add your first GST!'}
          </div>
        ) : (
          <table className="w-full text-center text-sm">
            <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
              <tr>
                <th className="px-4 py-2.5 text-center">S.No</th>
                <th className="px-4 py-2.5 text-center">GST %</th>
                <th className="px-4 py-2.5 text-center">Status</th>
                <th className="px-4 py-2.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredGstRates.map((gst, i) => (
                <tr key={gst.id} className="transition-colors hover:bg-amber-50/40">
                  <td className="px-4 py-2 text-center font-medium leading-5 text-black">{i + 1}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">
                    <div className="flex items-center justify-center gap-1.5 font-semibold">
                      <FiPercent className="text-slate-400" />
                      {normalizeGstPercent(gst.gstPercent)}%
                    </div>
                  </td>
                  <td className="px-4 py-2 text-center leading-5">
                    <StatusBadge status={gst.status} />
                  </td>
                  <td className="px-4 py-2 leading-5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                        onClick={() => openEditModal(gst)}
                      >
                        <FiEdit2 /> Edit
                      </button>
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100"
                        onClick={() => handleDelete(gst)}
                      >
                        <FiTrash2 /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-md animate-slide-fade-in rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">{editingGst ? 'Edit GST' : 'Add New GST'}</h3>
              <button className="cursor-pointer text-slate-400 transition-colors hover:text-slate-600" onClick={closeModal}>
                <FiX className="text-xl" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="mb-[18px]">
                <label className="mb-2 block text-[13px] font-semibold text-slate-700">GST %</label>
                <div className="relative flex items-center">
                  <FiPercent className="pointer-events-none absolute left-4 text-slate-400" />
                  <input
                    type="text"
                    name="gstPercent"
                    inputMode="decimal"
                    autoComplete="off"
                    className={`w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 ${
                      gstPercentError ? 'border-red-300 bg-red-50/40' : ''
                    }`}
                    placeholder="e.g. 5, 5.5, 5.55"
                    value={form.gstPercent}
                    onChange={handleGstPercentChange}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-400">Numbers only, with a maximum of 2 decimal places.</p>
                {gstPercentError && (
                  <p className="mt-1 text-xs font-medium text-red-500">{gstPercentError}</p>
                )}
              </div>

              <div className="mb-[18px]">
                <label className="mb-2 block text-[13px] font-semibold text-slate-700">Status</label>
                <select
                  name="status"
                  className="w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 px-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10"
                  value={form.status}
                  onChange={handleChange}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50"
                  onClick={closeModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border-none bg-gradient-to-br from-amber-600 to-amber-500 px-5 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <FiLoader className="animate-spin" />}
                  {editingGst ? 'Save Changes' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default GstMaster;
