import React, { useEffect, useMemo, useState } from 'react';
import { toast } from './Toast';
import { api } from '../services/api';
import {
  FiPlus,
  FiEye,
  FiEdit2,
  FiTrash2,
  FiX,
  FiLoader,
  FiSearch,
  FiBriefcase,
  FiUser,
  FiMail,
  FiPhone,
  FiMapPin,
  FiHome,
  FiHash,
  FiCreditCard,
  FiArrowLeft,
  FiCalendar,
  FiCheckCircle,
  FiChevronDown,
  FiClock,
  FiDollarSign,
  FiShield
} from 'react-icons/fi';

const API_URL = '/suppliers';

const EMPTY_FORM = {
  supplierName: '',
  contactPerson: '',
  phone: '',
  altPhone: '',
  email: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  district: '',
  state: '',
  pincode: '',
  gstNumber: '',
  bankName: '',
  accountHolderName: '',
  accountNumber: '',
  ifscCode: '',
  branchName: '',
  openingBalance: '',
  creditPeriod: '',
  creditLimit: '',
  supplierStatus: 'Active'
};

// Section heading used inside the add/edit modal
// `strong` renders the larger bold-black variant used by the popup; the
// details view keeps the original compact slate style.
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

// Reusable labeled input with leading icon (module-level so it stays stable across renders)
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
  disabled = false,
  hint = ''
}) {
  return (
    <div className={fullWidth ? 'mb-[18px] sm:col-span-2 xl:col-span-3' : 'mb-[18px]'}>
      <label className={`mb-2 block text-sm font-semibold sm:text-base ${disabled ? 'text-slate-400' : 'text-slate-700'}`}>
        {label} {required && <span className="text-red-400">*</span>}
      </label>
      <div className="relative flex items-center">
        <Icon className={`pointer-events-none absolute left-4 ${disabled ? 'text-slate-300' : 'text-slate-400'}`} />
        <input
          type={type}
          name={name}
          required={required}
          maxLength={maxLength}
          disabled={disabled}
          className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-100 disabled:text-slate-400"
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

// Small pill badge for the supplier's Active/Inactive status
function StatusBadge({ status }) {
  const active = String(status || '').toLowerCase() === 'active';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        active ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-500'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-amber-500' : 'bg-red-500'}`} />
      {status || 'Active'}
    </span>
  );
}

// Label + value pair used inside the Supplier Details sections
function DetailItem({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-500">
        <Icon className="text-base" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
        <div className="mt-0.5 break-words text-sm font-medium text-slate-800">{value || '—'}</div>
      </div>
    </div>
  );
}

// Card section used to group details in the Supplier Details view
function DetailSection({ icon: Icon, title, children }) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm">
      <SectionTitle icon={Icon} title={title} />
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

// Format a DB timestamp to a friendly date string
function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Format a numeric value as an Indian-rupee amount
function formatAmount(value) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Dedicated Supplier Details view — shows every saved field, grouped by section
function SupplierDetails({ supplier, onBack, onEdit, onDelete }) {
  return (
    <div className="animate-slide-fade-in space-y-6">
      {/* Details header with navigation + actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          className="flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
          onClick={onBack}
        >
          <FiArrowLeft className="text-base" /> Back to Suppliers
        </button>
        <div className="flex items-center gap-3">
<button
          className="flex cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
          onClick={onEdit}
        >
          <FiEdit2 className="text-base" /> Edit
        </button>
          <button
            className="flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-500 transition-all duration-300 hover:-translate-y-0.5 hover:bg-red-500 hover:text-white"
            onClick={onDelete}
          >
            <FiTrash2 className="text-base" /> Delete
          </button>
        </div>
      </div>

      {/* Summary banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-amber-900 to-orange-900 p-6 text-white shadow-md">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/25 text-2xl font-bold text-amber-300">
            {(supplier.supplierName || 'S').charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-lg font-bold">{supplier.supplierName}</h2>
            <p className="text-sm text-amber-200">
              <span className="text-amber-300">#{supplier.id}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={supplier.supplierStatus} />
        </div>
      </div>

      {/* Basic Details */}
      <DetailSection icon={FiBriefcase} title="Basic Details">
        <DetailItem icon={FiBriefcase} label="Supplier Name" value={supplier.supplierName} />
        <DetailItem icon={FiCalendar} label="Added On" value={formatDate(supplier.createdAt)} />
        <DetailItem icon={FiCheckCircle} label="Status" value={supplier.supplierStatus} />
      </DetailSection>

      {/* Contact Details */}
      <DetailSection icon={FiUser} title="Contact Details">
        <DetailItem icon={FiUser} label="Contact Person" value={supplier.contactPerson} />
        <DetailItem icon={FiPhone} label="Phone Number" value={supplier.phone} />
        <DetailItem icon={FiPhone} label="Alternate Phone" value={supplier.altPhone} />
        <DetailItem icon={FiMail} label="Email" value={supplier.email} />
      </DetailSection>

      {/* Address Details */}
      <DetailSection icon={FiMapPin} title="Address Details">
        <DetailItem icon={FiHome} label="Address Line 1" value={supplier.address} />
        <DetailItem icon={FiHome} label="Address Line 2" value={supplier.addressLine2} />
        <DetailItem icon={FiMapPin} label="City" value={supplier.city} />
        <DetailItem icon={FiMapPin} label="District" value={supplier.district} />
        <DetailItem icon={FiMapPin} label="State" value={supplier.state} />
        <DetailItem icon={FiHash} label="Pincode" value={supplier.pincode} />
        <DetailItem icon={FiHash} label="GST Number" value={supplier.gstNumber} />
      </DetailSection>

{/* Payment & Credit Details */}
      <DetailSection icon={FiDollarSign} title="Payment & Credit Details">
        <DetailItem
          icon={FiDollarSign}
          label="Opening Balance"
          value={formatAmount(supplier.openingBalance)}
        />
        <DetailItem icon={FiClock} label="Credit Period" value={supplier.creditPeriod ? `${supplier.creditPeriod} days` : '—'} />
        <DetailItem icon={FiShield} label="Credit Limit" value={formatAmount(supplier.creditLimit)} />
      </DetailSection>

      {/* Account / Bank Details */}
      <DetailSection icon={FiCreditCard} title="Account Details">
        <DetailItem icon={FiBriefcase} label="Bank Name" value={supplier.bankName} />
        <DetailItem icon={FiMapPin} label="Branch Name" value={supplier.branchName} />
        <DetailItem icon={FiUser} label="Account Holder" value={supplier.accountHolderName} />
        <DetailItem icon={FiCreditCard} label="Account Number" value={supplier.accountNumber} />
        <DetailItem icon={FiHash} label="IFSC Code" value={supplier.ifscCode} />
      </DetailSection>
    </div>
  );
}

function SupplierMaster() {
  const [suppliers, setSuppliers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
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
  const [view, setView] = useState('list'); // 'list' | 'details'
  const [selectedSupplier, setSelectedSupplier] = useState(null);

  const filteredSuppliers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return suppliers;

    return suppliers.filter((supplier) =>
      [
        supplier.id,
        supplier.supplierName,
        supplier.contactPerson,
        supplier.phone,
        supplier.city,
        supplier.gstNumber,
        supplier.supplierStatus
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query))
    );
  }, [search, suppliers]);

  const fetchSuppliers = async () => {
    try {
      const response = await api.get(API_URL);
      setSuppliers(response.data);
      return response.data;
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to fetch suppliers');
      return [];
    } finally {
      setLoading(false);
    }
  };

  // Fetch suppliers once on mount (loading state starts as true).
  // All setState calls inside fetchSuppliers run asynchronously after the API resolves.
  useEffect(() => {
    // oxlint-disable-next-line -- fetch on mount; setStates run async after the API resolves
    fetchSuppliers();
  }, []);

  const openAddModal = () => {
    setEditingSupplier(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (supplier) => {
    setEditingSupplier(supplier);
    setForm({
      supplierName: supplier.supplierName || '',
      contactPerson: supplier.contactPerson || '',
      phone: supplier.phone || '',
      altPhone: supplier.altPhone || '',
      email: supplier.email || '',
      addressLine1: supplier.address || '',
      addressLine2: supplier.addressLine2 || '',
      city: supplier.city || '',
      district: supplier.district || '',
      state: supplier.state || '',
      pincode: supplier.pincode || '',
      gstNumber: supplier.gstNumber || '',
      bankName: supplier.bankName || '',
      accountHolderName: supplier.accountHolderName || '',
      accountNumber: supplier.accountNumber || '',
      ifscCode: supplier.ifscCode || '',
      branchName: supplier.branchName || '',
      openingBalance: supplier.openingBalance ?? '',
      creditPeriod: supplier.creditPeriod ?? '',
      creditLimit: supplier.creditLimit ?? '',
      supplierStatus: supplier.supplierStatus || 'Active'
    });
    setFormError('');
    setModalOpen(true);
  };

  // Open the dedicated Supplier Details view
  const openDetails = (supplier) => {
    setSelectedSupplier(supplier);
    setView('details');
  };

  // Return to the Supplier List
  const backToList = () => {
    setSelectedSupplier(null);
    setView('list');
    setNotice('');
  };

  // Delete directly from the Supplier Details view
  const handleDeleteFromDetails = async (supplier) => {
    if (!window.confirm(`Delete supplier "${supplier.supplierName}"?`)) return;

    try {
      await api.delete(`${API_URL}/${supplier.id}`);
      setNotice('Supplier deleted successfully');
      setSelectedSupplier(null);
      setView('list');
      fetchSuppliers();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete supplier');
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingSupplier(null);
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
      if (editingSupplier) {
        await api.put(`${API_URL}/${editingSupplier.id}`, form);
        setNotice('Supplier updated successfully');
      } else {
        await api.post(API_URL, form);
        setNotice('Supplier added successfully');
      }
      closeModal();
      const data = await fetchSuppliers();
      if (view === 'details' && selectedSupplier) {
        const updated = (data || []).find((s) => s.id === selectedSupplier.id);
        if (updated) setSelectedSupplier(updated);
      }
    } catch (err) {
      setFormError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (supplier) => {
    if (!window.confirm(`Delete supplier "${supplier.supplierName}"?`)) return;

    try {
      await api.delete(`${API_URL}/${supplier.id}`);
      setNotice('Supplier deleted successfully');
      fetchSuppliers();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete supplier');
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {view === 'details' && selectedSupplier ? (
        <SupplierDetails
          supplier={selectedSupplier}
          onBack={backToList}
          onEdit={() => openEditModal(selectedSupplier)}
          onDelete={() => handleDeleteFromDetails(selectedSupplier)}
        />
      ) : (
        <>
      {/* Search and action row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-amber-500 focus-within:ring-4 focus-within:ring-amber-500/10 sm:max-w-md">
          <FiSearch className="shrink-0 text-slate-400" />
          <input
            type="text"
            className="min-w-0 flex-1 bg-transparent py-0.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search by supplier, contact, phone, city, GST, or status..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search suppliers"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="cursor-pointer text-slate-400 hover:text-slate-600"
              aria-label="Clear supplier search"
            >
              <FiX className="text-sm" />
            </button>
          )}
        </div>

        <button
          className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
          onClick={openAddModal}
        >
          <FiPlus className="text-base" /> Add Supplier
        </button>
      </div>

      {/* Suppliers Table */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <FiLoader className="animate-spin text-xl" /> Loading suppliers...
          </div>
        ) : filteredSuppliers.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">
            {search.trim() ? `No suppliers match "${search}".` : 'No suppliers found. Add your first supplier!'}
          </div>
        ) : (
          <table className="w-full text-center text-sm">
            <thead className="bg-slate-50 text-sm font-semibold capitalize text-semibold black [&>th]:text-center">
              <tr>
                <th className="px-4 py-2.5 text-center">ID</th>
                <th className="px-4 py-2.5 text-center">Supplier Name</th>
                <th className="px-4 py-2.5 text-center">Contact Person</th>
                <th className="px-4 py-2.5 text-center">Phone</th>
                <th className="px-4 py-2.5 text-center">City</th>
                <th className="px-4 py-2.5 text-center">GST No.</th>
                <th className="px-4 py-2.5 text-center">Status</th>
                <th className="px-4 py-2.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSuppliers.map((supplier) => (
                <tr
                  key={supplier.id}
                  className="transition-colors hover:bg-amber-50/40"
                >
                  <td className="px-4 py-2 text-center font-medium leading-5 text-black">{supplier.id}</td>
                  <td className="px-4 py-2 text-center leading-5">
                    <div className="text-black">{supplier.supplierName}</div>
                  </td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{supplier.contactPerson || '—'}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{supplier.phone}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{supplier.city || '—'}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{supplier.gstNumber || '—'}</td>
                  <td className="px-4 py-2 text-center leading-5">
                    <StatusBadge status={supplier.supplierStatus} />
                  </td>
                  <td className="px-4 py-2 leading-5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-200"
                        onClick={() => openDetails(supplier)}
                      >
                        <FiEye /> View
                      </button>
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                        onClick={(e) => { e.stopPropagation(); openEditModal(supplier); }}
                      >
                        <FiEdit2 /> Edit
                      </button>
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100"
                        onClick={(e) => { e.stopPropagation(); handleDelete(supplier); }}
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

      </>
      )}

      {/* Notice Banner */}
      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
          <span>{notice}</span>
          <button className="cursor-pointer text-amber-400 transition-colors hover:text-amber-600" onClick={() => setNotice('')}>
            <FiX />
          </button>
        </div>
      )}

      {/* Add / Edit Modal — full-screen layout with sidebar gap */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/70 p-0 backdrop-blur-sm"
          onClick={closeModal}
        >
          {/* Full-screen panel — leaves gap for sidebar on desktop (sidebar is w-64 = 256px = 16rem) and margin on other sides */}
          <div
            className="flex h-[calc(100vh-2rem)] w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:m-4 sm:h-[calc(100dvh-2rem)]"
            onClick={(e) => e.stopPropagation()}
            style={{ marginLeft: '16rem', maxWidth: 'calc(100vw - 16rem)' }}
          >
            {/* Header — stays fixed while the form body scrolls */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-gradient-to-r from-amber-50 to-orange-50/50 px-6 py-4">
              <h3 className="text-xl font-extrabold tracking-tight text-orange-600">{editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}</h3>
              <button className="cursor-pointer text-slate-400 transition-colors hover:text-slate-600" onClick={closeModal}>
                <FiX className="text-xl" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {formError && (
              <div className="mb-4 animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {/* Supplier Details */}
              <section>
                <SectionTitle icon={FiBriefcase} title="Supplier Details" strong />
                <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">
                  <Field
                    label="Supplier Name"
                    name="supplierName"
                    icon={FiBriefcase}
                    required
                    maxLength={150}
                    placeholder="e.g. Shree Cement Traders"
                    value={form.supplierName}
                    onChange={handleChange}
                  />
                  <Field
                    label="Contact Person"
                    name="contactPerson"
                    icon={FiUser}
                    maxLength={100}
                    placeholder="Person to reach"
                    value={form.contactPerson}
                    onChange={handleChange}
                  />
                  <Field
                    label="Phone Number"
                    name="phone"
                    icon={FiPhone}
                    type="tel"
                    required
                    maxLength={20}
                    placeholder="98765 43210"
                    value={form.phone}
                    onChange={handleChange}
                  />
                  <Field
                    label="Alternate Phone"
                    name="altPhone"
                    icon={FiPhone}
                    type="tel"
                    maxLength={20}
                    placeholder="Optional"
                    value={form.altPhone}
                    onChange={handleChange}
                  />
                  <Field
                    label="Email"
                    name="email"
                    icon={FiMail}
                    type="email"
                    maxLength={100}
                    placeholder="name@company.com"
                    value={form.email}
                    onChange={handleChange}
                  />
                  <Field
                    label="GST Number"
                    name="gstNumber"
                    icon={FiHash}
                    maxLength={20}
                    placeholder="29ABCDE1234F1Z5"
                    value={form.gstNumber}
                    onChange={handleChange}
                  />
                </div>
              </section>
{/* Address Details */}
<section className="mt-2">
  <SectionTitle icon={FiMapPin} title="Address Details" strong />

  {/* Row 1: Address Line 1 & Address Line 2 */}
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

  {/* Row 2: City, District, State, Pincode */}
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

              {/* Account & General Details */}
              <section className="mt-2">
                <SectionTitle icon={FiCreditCard} title="Account & General Details" strong />
                <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">
                  <Field
                    label="Bank Name"
                    name="bankName"
                    icon={FiBriefcase}
                    maxLength={150}
                    placeholder="e.g. State Bank of India"
                    value={form.bankName}
                    onChange={handleChange}
                  />
                  <Field
                    label="Branch Name"
                    name="branchName"
                    icon={FiMapPin}
                    maxLength={100}
                    placeholder="e.g. Hosur Road Branch"
                    value={form.branchName}
                    onChange={handleChange}
                  />
                  <Field
                    label="Account Holder Name"
                    name="accountHolderName"
                    icon={FiUser}
                    maxLength={150}
                    placeholder="Name as per bank records"
                    value={form.accountHolderName}
                    onChange={handleChange}
                  />
                  <Field
                    label="Account Number"
                    name="accountNumber"
                    icon={FiCreditCard}
                    maxLength={35}
                    placeholder="XXXXXXXXXXXXXX"
                    value={form.accountNumber}
                    onChange={handleChange}
                  />
                  <Field
                    label="IFSC Code"
                    name="ifscCode"
                    icon={FiHash}
                    maxLength={15}
                    placeholder="SBIN0001234"
                    value={form.ifscCode}
                    onChange={handleChange}
                  />
                  <SelectField
                    label="Supplier Status"
                    name="supplierStatus"
                    icon={FiCheckCircle}
                    value={form.supplierStatus}
                    onChange={handleChange}
                    options={[
                      { value: 'Active', label: 'Active' },
                      { value: 'Inactive', label: 'Inactive' }
                    ]}
                  />
                </div>
              </section>

              {/* Payment & Credit Details */}
              <section className="mt-2">
                <SectionTitle icon={FiDollarSign} title="Payment & Credit Details" strong />
                <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">
                  <Field
                    label="Opening Balance"
                    name="openingBalance"
                    icon={FiDollarSign}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={form.openingBalance}
                    onChange={handleChange}
                  />
                  <Field
                    label="Credit Period (days)"
                    name="creditPeriod"
                    icon={FiClock}
                    type="number"
                    min="0"
                    placeholder="e.g. 30"
                    value={form.creditPeriod}
                    onChange={handleChange}
                  />
                  <Field
                    label="Credit Limit (₹)"
                    name="creditLimit"
                    icon={FiShield}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 50000"
                    value={form.creditLimit}
                    onChange={handleChange}
                  />
                </div>
              </section>

              {/* Sticky action bar */}
              <div className="sticky bottom-4 -mx-6 flex justify-end gap-3 border-t border-slate-100 bg-white/95 px-6 py-4 backdrop-blur-sm">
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
                  className="flex cursor-pointer items-center gap-2 rounded-xl border-none bg-gradient-to-br from-amber-600 to-orange-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <FiLoader className="animate-spin" />}
                  {editingSupplier ? 'Save Changes' : 'Save'}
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

export default SupplierMaster;
