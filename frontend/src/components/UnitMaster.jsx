import React, { useEffect, useMemo, useState } from 'react';
import { toast } from './Toast';
import { api } from '../services/api';
import { FiPlus, FiEdit2, FiTrash2, FiX, FiLoader, FiSearch } from 'react-icons/fi';

const API_URL = '/units';

function StatusBadge({ status }) {
  const active = status === 'Active';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-green-500' : 'bg-slate-400'}`} />
      {status === 'Active' ? 'Active' : 'Inactive'}
    </span>
  );
}

function UnitMaster() {
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState(null);

  const [form, setForm] = useState({
    unitName: '',
    shortName: '',
    decimalPlaces: '2',
    status: 'Active'
  });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  // Mirror inline notice as a toaster popup.
  useEffect(() => {
    if (!notice) return;

    if (/^(Failed|Error|Something)/i.test(notice)) {
      toast.error(notice);
    } else {
      toast.success(notice);
    }
  }, [notice]);

  const fetchUnits = async () => {
    try {
      const response = await api.get(API_URL);

      const sorted = [...response.data].sort((a, b) =>
        (a.unitName || '').localeCompare(
          b.unitName || '',
          undefined,
          { numeric: true }
        )
      );

      setUnits(sorted);
    } catch (err) {
      setNotice(
        err.response?.data?.message || 'Failed to fetch units'
      );
    } finally {
      setLoading(false);
    }
  };

  // Fetch units once on mount.
  useEffect(() => {
    // oxlint-disable-next-line -- fetch on mount; setStates run async after the API resolves
    fetchUnits();
  }, []);

  const filteredUnits = useMemo(() => {
    const q = search.toLowerCase().trim();

    if (!q) return units;

    return units.filter((unit) =>
      (unit.unitName || '').toLowerCase().includes(q)
    );
  }, [units, search]);

  const openAddModal = () => {
    setEditingUnit(null);

    setForm({
      unitName: '',
      shortName: '',
      decimalPlaces: '2',
      status: 'Active'
    });

    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (unit) => {
    setEditingUnit(unit);

    setForm({
      unitName: unit.unitName || '',
      shortName: unit.unitCode || '',
      decimalPlaces: String(unit.description || 2),
      status: unit.status || 'Active'
    });

    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingUnit(null);
    setFormError('');
  };

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.unitName) {
      setFormError('Please select a unit name');
      return;
    }

    setFormError('');
    setSaving(true);

    const payload = {
      unitName: form.unitName,
      unitCode: form.shortName,
      description: form.decimalPlaces,
      status: form.status
    };

    try {
      if (editingUnit) {
        await api.put(`${API_URL}/${editingUnit.id}`, payload);
        setNotice('Unit updated successfully');
      } else {
        await api.post(API_URL, payload);
        setNotice('Unit added successfully');
      }

      closeModal();
      fetchUnits();
    } catch (err) {
      setFormError(
        err.response?.data?.message || 'Something went wrong'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (unit) => {
    if (!window.confirm(`Delete unit "${unit.unitName}"?`)) return;

    try {
      await api.delete(`${API_URL}/${unit.id}`);

      setNotice('Unit deleted successfully');
      fetchUnits();
    } catch (err) {
      setNotice(
        err.response?.data?.message || 'Failed to delete unit'
      );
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
            placeholder="Search units..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search units"
          />
        </div>

        <button
          className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
          onClick={openAddModal}
        >
          <FiPlus className="text-base" /> Add Unit
        </button>
      </div>

      {/* Notice Banner */}
      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <span>{notice}</span>

          <button
            className="cursor-pointer text-amber-400 transition-colors hover:text-amber-600"
            onClick={() => setNotice('')}
          >
            <FiX />
          </button>
        </div>
      )}

      {/* Units Table */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <FiLoader className="animate-spin text-xl" />
            Loading units...
          </div>
        ) : filteredUnits.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">
            {search.trim()
              ? 'No units match your search.'
              : 'No units found. Add your first unit!'}
          </div>
        ) : (
          <table className="w-full text-center text-sm">
            <thead className="bg-slate-50 text-sm font-semibold text-black [&>th]:text-center">
              <tr>
                <th className="px-4 py-2.5 text-center">S.No</th>
                <th className="px-4 py-2.5 text-center">Unit Name</th>
                <th className="px-4 py-2.5 text-center">Short Name</th>
                <th className="px-4 py-2.5 text-center">Decimal Places</th>
                <th className="px-4 py-2.5 text-center">Status</th>
                <th className="px-4 py-2.5 text-center">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filteredUnits.map((unit, i) => (
                <tr
                  key={unit.id}
                  className="transition-colors hover:bg-amber-50/40"
                >
                  <td className="px-4 py-2 text-center font-medium leading-5 text-black">
                    {i + 1}
                  </td>

                  <td className="px-4 py-2 text-center leading-5 text-black">
                    {unit.unitName}
                  </td>

                  <td className="px-4 py-2 text-center leading-5 text-black">
                    {unit.unitCode || '—'}
                  </td>

                  <td className="px-4 py-2 text-center leading-5 text-black">
                    {unit.description || '2'}
                  </td>

                  <td className="px-4 py-2 text-center leading-5">
                    <StatusBadge status={unit.status} />
                  </td>

                  <td className="px-4 py-2 leading-5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                        onClick={() => openEditModal(unit)}
                      >
                        <FiEdit2 />
                        Edit
                      </button>

                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100"
                        onClick={() => handleDelete(unit)}
                      >
                        <FiTrash2 />
                        Delete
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
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/70 p-0 backdrop-blur-sm"
          onClick={closeModal}
        >
          <div
            className="flex h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:m-4 sm:h-[calc(100dvh-2rem)]"
            onClick={(e) => e.stopPropagation()}
            style={{
              marginLeft: '16rem',
              maxWidth: 'calc(100vw - 16rem)'
            }}
          >

            {/* Modal Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-gradient-to-r from-amber-50 to-orange-50/50 px-6 py-4">

              <h3 className="text-xl font-extrabold tracking-tight text-orange-600">
                {editingUnit ? 'Edit Unit' : 'Add New Unit'}
              </h3>

              <button
                className="cursor-pointer rounded-lg p-2 text-slate-400 transition-colors hover:bg-white hover:text-slate-600"
                onClick={closeModal}
              >
                <FiX className="text-xl" />
              </button>

            </div>

            {/* Modal Body */}
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">

              {formError && (
                <div className="mb-4 animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmit}>

                <div className="grid grid-cols-1 gap-x-5 sm:grid-cols-2">

                  {/* Unit Name */}
                  <div className="mb-[18px]">
                    <label className="mb-2 block text-sm font-semibold text-slate-700 sm:text-base">
                      Unit Name
                    </label>

                    <input
                      type="text"
                      name="unitName"
                      className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 px-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10"
                      placeholder="e.g. Piece, Box, Packet, Kilogram"
                      value={form.unitName}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Short Name */}
                  <div className="mb-[18px]">
                    <label className="mb-2 block text-sm font-semibold text-slate-700 sm:text-base">
                      Short Name
                    </label>

                    <input
                      type="text"
                      name="shortName"
                      className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 px-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10"
                      placeholder="e.g. Pc, Box, Kg"
                      value={form.shortName}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Decimal Places */}
                  <div className="mb-[18px]">
                    <label className="mb-2 block text-sm font-semibold text-slate-700 sm:text-base">
                      Decimal Places
                    </label>

                    <input
                      type="number"
                      name="decimalPlaces"
                      min="0"
                      step="1"
                      className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 px-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10"
                      value={form.decimalPlaces}
                      onChange={handleChange}
                    />
                  </div>

                  {/* Status */}
                  <div className="mb-[18px]">
                    <label className="mb-2 block text-sm font-semibold text-slate-700 sm:text-base">
                      Status
                    </label>

                    <select
                      name="status"
                      className="w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 px-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10"
                      value={form.status}
                      onChange={handleChange}
                    >
                      <option value="Active">
                        Active
                      </option>

                      <option value="Inactive">
                        Inactive
                      </option>
                    </select>
                  </div>

                </div>

                {/* Bottom Action Buttons */}
                <div className="sticky bottom-0 mt-6 -mx-6 flex justify-end gap-3 border-t border-slate-100 bg-white/95 px-6 py-4 backdrop-blur-sm">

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
                    {saving && (
                      <FiLoader className="animate-spin" />
                    )}

                    {editingUnit ? 'Save Changes' : 'Add'}
                  </button>

                </div>

              </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default UnitMaster;