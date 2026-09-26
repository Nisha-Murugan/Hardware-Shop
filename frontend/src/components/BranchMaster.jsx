import React, { useEffect, useMemo, useState } from 'react';
import { toast } from './Toast';
import { api } from '../services/api';
import {
  FiPlus,
  FiEdit2,
  FiTrash2,
  FiX,
  FiLoader,
  FiSearch,
  FiTag,
  FiMapPin,
  FiHome,
  FiHash,
  FiUser,
  FiPhone,
  FiMail,
  FiBriefcase,
  FiCheckCircle,
  FiChevronDown
} from 'react-icons/fi';

const API_URL = '/branches';

// Branch Type dropdown options
const BRANCH_TYPE_OPTIONS = [
  { value: 'Retail Shop', label: 'Retail Shop' },
  { value: 'Wholesale Shop', label: 'Wholesale Shop' },
  { value: 'Warehouse', label: 'Warehouse' }
];

const EMPTY_FORM = {
  branchName: '',
  branchCode: '',
  gstNo: '',
  branchType: 'Retail Shop',
  addressLine1: '',
  addressLine2: '',
  city: '',
  district: '',
  state: '',
  pincode: '',
  contactPerson: '',
  phone: '',
  email: '',
  status: 'Active'
};

// Section heading used inside the add/edit modal
function SectionTitle({ icon: Icon, title, strong = false }) {
  return (
    <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-2">
      <Icon className="text-base text-amber-500" />
      <h4
        className={
          strong
            ? 'text-base font-bold tracking-wide text-black sm:text-lg'
            : 'text-[13px] font-bold uppercase tracking-wider text-slate-500'
        }
      >
        {title}
      </h4>
    </div>
  );
}

// Reusable labeled input with leading icon (keeps the same look as the Supplier form)
function Field({
  label,
  name,
  icon: Icon,
  value,
  onChange,
  type = 'text',
  required = false,
  maxLength,
  placeholder = '',
  fullWidth = false,
  hint = ''
}) {
  return (
    <div className={fullWidth ? 'mb-[18px] sm:col-span-2 xl:col-span-3' : 'mb-[18px]'}>
      <label className="mb-2 block text-sm font-semibold text-slate-700 sm:text-base">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      <div className="relative flex items-center">
        <Icon className="pointer-events-none absolute left-4 text-slate-400" />
        <input
          type={type}
          name={name}
          required={required}
          maxLength={maxLength}
          className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10"
          placeholder={placeholder}
          value={value}
          onChange={onChange}
        />
      </div>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

// Reusable labeled select with leading icon (keeps the same look as the text Field)
function SelectField({
  label,
  name,
  icon: Icon,
  value,
  onChange,
  options,
  required = false,
  fullWidth = false
}) {
  return (
    <div className={fullWidth ? 'mb-[18px] sm:col-span-2 xl:col-span-3' : 'mb-[18px]'}>
      <label className="mb-2 block text-sm font-semibold text-slate-700 sm:text-base">
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      <div className="relative flex items-center">
        <Icon className="pointer-events-none absolute left-4 text-slate-400" />
        <select
          name={name}
          value={value}
          onChange={onChange}
          className="w-full cursor-pointer appearance-none rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 pl-11 pr-10 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <FiChevronDown className="pointer-events-none absolute right-4 text-slate-400" />
      </div>
    </div>
  );
}

// Small pill badge for the branch type (Retail / Wholesale / Warehouse)
function BranchTypeBadge({ type }) {
  const typeText = type || 'Retail Shop';
  const styles = {
    'Retail Shop': 'bg-amber-50 text-amber-700',
    'Wholesale Shop': 'bg-orange-50 text-orange-700',
    Warehouse: 'bg-slate-100 text-slate-600'
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        styles[typeText] || 'bg-slate-100 text-slate-600'
      }`}
    >
      <FiBriefcase className="text-sm" />
      {typeText}
    </span>
  );
}

// Small pill badge for the branch's Active/Inactive status
function StatusBadge({ status }) {
  const active = String(status || '').toLowerCase() === 'active';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-green-500' : 'bg-slate-400'}`} />
      {status || 'Active'}
    </span>
  );
}

function BranchMaster() {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  // Mirror inline notice as a toaster popup.
  useEffect(() => {
    if (!notice) return;
    if (/^(Failed|Error|Something)/i.test(notice)) toast.error(notice);
    else toast.success(notice);
  }, [notice]);

  const fetchBranches = async () => {
    try {
      const response = await api.get(API_URL);
      setBranches(response.data);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to fetch branches');
    } finally {
      setLoading(false);
    }
  };

  // Fetch branches once on mount (loading state starts as true).
  // All setState calls inside fetchBranches run asynchronously after the API resolves.
  useEffect(() => {
    // oxlint-disable-next-line -- fetch on mount; setStates run async after the API resolves
    fetchBranches();
  }, []);

  const filteredBranches = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return branches;
    return branches.filter((branch) =>
      (branch.branchName || '').toLowerCase().includes(q) ||
      (branch.branchCode || '').toLowerCase().includes(q) ||
      (branch.branchType || '').toLowerCase().includes(q) ||
      (branch.city || '').toLowerCase().includes(q) ||
      (branch.phone || '').toLowerCase().includes(q)
    );
  }, [branches, search]);

  const openAddModal = () => {
    setEditingBranch(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (branch) => {
    setEditingBranch(branch);
    setForm({
      branchName: branch.branchName || '',
      branchCode: branch.branchCode || '',
      gstNo: branch.gstNo || '',
      branchType: branch.branchType || 'Retail Shop',
      addressLine1: branch.address || '',
      addressLine2: branch.addressLine2 || '',
      city: branch.city || '',
      district: branch.district || '',
      state: branch.state || '',
      pincode: branch.pincode || '',
      contactPerson: branch.contactPerson || '',
      phone: branch.phone || '',
      email: branch.email || '',
      status: branch.status || 'Active'
    });
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingBranch(null);
    setFormError('');
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);

    try {
      if (editingBranch) {
        await api.put(`${API_URL}/${editingBranch.id}`, form);
        setNotice('Branch updated successfully');
      } else {
        await api.post(API_URL, form);
        setNotice('Branch added successfully');
      }
      closeModal();
      fetchBranches();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (branch) => {
    if (!window.confirm(`Delete branch "${branch.branchName}"?`)) return;

    try {
      await api.delete(`${API_URL}/${branch.id}`);
      setNotice('Branch deleted successfully');
      fetchBranches();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete branch');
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
            placeholder="Search by name, code, type, city, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search branches"
          />
        </div>

        <button
          className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
          onClick={openAddModal}
        >
          <FiPlus className="text-base" /> Add Branch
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

      {/* Branches Table */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <FiLoader className="animate-spin text-xl" /> Loading branches...
          </div>
        ) : filteredBranches.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">
            {search.trim() ? 'No branches match your search.' : 'No branches found. Add your first branch!'}
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="  font-semibold capitalize black [&>th]:text-center">
              <tr>
                <th className="px-6 py-4">ID</th>
                <th className="px-6 py-4">Code</th>
                <th className="px-6 py-4">Branch Name</th>
                <th className="px-6 py-4">Type</th>
                <th className="px-6 py-4">City</th>
                <th className="px-6 py-4">Phone</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBranches.map((branch) => (
                <tr key={branch.id} className="transition-colors hover:bg-slate-50">
                  <td className="px-6 py-4 font-medium text-slate-400">{branch.id}</td>
                  <td className="px-6 py-4 font-semibold text-slate-500">{branch.branchCode}</td>
                  <td className="px-6 py-4 font-semibold text-slate-800">{branch.branchName}</td>
                  <td className="px-6 py-4">
                    <BranchTypeBadge type={branch.branchType} />
                  </td>
                  <td className="px-6 py-4 text-slate-600">{branch.city}</td>
                  <td className="px-6 py-4 text-slate-600">{branch.phone}</td>
                  <td className="px-6 py-4">
                    <StatusBadge status={branch.status} />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                        onClick={() => openEditModal(branch)}
                      >
                        <FiEdit2 /> Edit
                      </button>
                      <button
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100"
                        onClick={() => handleDelete(branch)}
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
{/* Add / Edit Modal — same layout and styling as Supplier popup */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/70 p-0 backdrop-blur-sm"
          onClick={closeModal}
        >
          <div
            className="flex h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:m-4 sm:h-[calc(100dvh-2rem)]"
            onClick={(e) => e.stopPropagation()}
            style={{ marginLeft: '16rem', maxWidth: 'calc(100vw - 16rem)' }}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-gradient-to-r from-amber-50 to-orange-50/50 px-6 py-4">
              <h3 className="text-xl font-extrabold tracking-tight text-orange-600">
                {editingBranch ? 'Edit Branch' : 'Add New Branch'}
              </h3>
              <button
                className="cursor-pointer text-slate-400 transition-colors hover:text-slate-600"
                onClick={closeModal}
              >
                <FiX className="text-xl" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {formError && (
                <div className="mb-4 animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">
                  {formError}
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <section>
                  <SectionTitle icon={FiTag} title="Branch Information" strong />
                  <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">
                    <Field label="Branch Name" name="branchName" icon={FiTag} required maxLength={200}
                      placeholder="e.g. Main Road Retail Shop" value={form.branchName} onChange={handleChange} />
                    <Field label="Branch Code" name="branchCode" icon={FiHash} required maxLength={50}
                      placeholder="e.g. BR-001" value={form.branchCode} onChange={handleChange} />
                    <Field label="GST No" name="gstNo" icon={FiHash} maxLength={15}
                      placeholder="e.g. 33ABCDE1234F1Z5" value={form.gstNo} onChange={handleChange} />
                    <SelectField label="Branch Type" name="branchType" icon={FiBriefcase}
                      value={form.branchType} onChange={handleChange} options={BRANCH_TYPE_OPTIONS} />
                    <SelectField label="Status" name="status" icon={FiCheckCircle}
                      value={form.status} onChange={handleChange}
                      options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]} />
                  </div>
                </section>

                <section className="mt-2">
                  <SectionTitle icon={FiMapPin} title="Address Details" strong />
                  <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                    <Field
                      label="Address Line 1"
                      name="addressLine1"
                      icon={FiHome}
                      maxLength={255}
                      placeholder="Flat / House No. / Street / Area"
                      value={form.addressLine1}
                      onChange={handleChange}
                    />
                    <Field
                      label="Address Line 2"
                      name="addressLine2"
                      icon={FiHome}
                      maxLength={255}
                      placeholder="Landmark / Locality (optional)"
                      value={form.addressLine2}
                      onChange={handleChange}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Field
                      label="City"
                      name="city"
                      icon={FiMapPin}
                      maxLength={100}
                      placeholder="City"
                      value={form.city}
                      onChange={handleChange}
                    />
                    <Field
                      label="District"
                      name="district"
                      icon={FiMapPin}
                      maxLength={100}
                      placeholder="District"
                      value={form.district}
                      onChange={handleChange}
                    />
                    <Field
                      label="State"
                      name="state"
                      icon={FiMapPin}
                      maxLength={100}
                      placeholder="State"
                      value={form.state}
                      onChange={handleChange}
                    />
                    <Field
                      label="Pincode"
                      name="pincode"
                      icon={FiHash}
                      maxLength={10}
                      placeholder="560001"
                      value={form.pincode}
                      onChange={handleChange}
                    />
                  </div>
                </section>

                <section className="mt-2">
                  <SectionTitle icon={FiUser} title="Contact Details" strong />
                  <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">
                    <Field label="Contact Person" name="contactPerson" icon={FiUser} maxLength={150}
                      placeholder="e.g. Ramesh Kumar" value={form.contactPerson} onChange={handleChange} />
                    <Field label="Phone Number" name="phone" icon={FiPhone} type="tel" required maxLength={20}
                      placeholder="e.g. 9876543210" value={form.phone} onChange={handleChange} />
                    <Field label="Email" name="email" icon={FiMail} type="email" maxLength={150}
                      placeholder="name@company.com" value={form.email} onChange={handleChange} />
                  </div>
                </section>

                <div className="sticky bottom-4 -mx-6 flex justify-end gap-3 border-t border-slate-100 bg-white/95 px-6 py-4 backdrop-blur-sm">
                  <button type="button"
                    className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50"
                    onClick={closeModal}>
                    Cancel
                  </button>
                  <button type="submit" disabled={saving}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border-none bg-gradient-to-br from-amber-600 to-orange-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)] disabled:cursor-not-allowed disabled:opacity-60">
                    {saving && <FiLoader className="animate-spin" />}
                    {editingBranch ? 'Save Changes' : 'Save'}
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

export default BranchMaster;


