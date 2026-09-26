import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from './Toast';
import { api } from '../services/api';
import {
  FiPlus, FiEdit2, FiTrash2, FiX, FiLoader, FiSearch, FiBriefcase,
  FiUser, FiPhone, FiMail, FiMapPin, FiHash, FiNavigation, FiGlobe, FiHome, FiDollarSign
} from 'react-icons/fi';

const API_URL = '/customers';

const CUSTOMER_TYPES = ['B2B', 'B2C'];

const emptyForm = {
  customerName: '',
  customerCode: '',
  customerType: 'B2C',
  contactName: '',
  mobile: '',
  email: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  district: '',
  state: '',
  pincode: '',
  zone: '',
  distance: '',
  gstNumber: '',
  creditLimit: '',
  creditDays: '',
  openingBalance: '',
  notes: ''
};

// Reusable Section Title Component matching the image design
function SectionTitle({ icon: Icon, title }) {
  return (
    <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-2">
      {Icon && <Icon className="text-amber-500 text-lg" />}
      <h4 className="text-base sm:text-lg font-bold text-slate-900">
        {title}
      </h4>
    </div>
  );
}

// Reusable Field Component
function Field({ label, name, icon: Icon, type = 'text', placeholder, value, onChange, required = false, maxLength, readOnly = false, fullWidth = false, children }) {
  const labelClass = "mb-2 block text-sm font-semibold text-slate-700 sm:text-base";
  const inputClass = "w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 placeholder:text-slate-400";
  
  return (
    <div className={`mb-[18px] ${fullWidth ? 'sm:col-span-2 xl:col-span-3' : ''}`}>
      <label className={labelClass}>
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      <div className="relative flex items-center">
        {Icon && <Icon className="pointer-events-none absolute left-3.5 text-slate-400" />}
        {children ? (
          children
        ) : (
          <input
            type={type}
            name={name}
            maxLength={maxLength}
            readOnly={readOnly}
            required={required}
            className={`${inputClass} ${Icon ? 'pl-10 pr-4' : 'px-4'} ${readOnly ? 'bg-amber-50/50 font-medium text-amber-900' : ''}`}
            placeholder={placeholder}
            value={value}
            onChange={onChange}
          />
        )}
      </div>
    </div>
  );
}

function CustomerMaster() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  // Mirror inline notice as a toaster popup
  useEffect(() => {
    if (!notice) return;
    if (/^(Failed|Error|Something)/i.test(notice)) {
      toast.error(notice);
    } else {
      toast.success(notice);
    }
  }, [notice]);

  const [gstError, setGstError] = useState('');
  const gstDebounceRef = useRef(null);

  const fetchCustomers = async () => {
    try {
      const response = await api.get(API_URL);
      setCustomers(response.data);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to fetch customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const filteredCustomers = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return customers;
    return customers.filter((c) =>
      [c.customerCode, c.customerName, c.contactName, c.mobile, c.city, c.zone, c.gstNumber].some((v) =>
        (v || '').toLowerCase().includes(q)
      )
    );
  }, [customers, search]);

  const openAddModal = () => {
    setEditingCustomer(null);
    setForm(emptyForm);
    setFormError('');
    setGstError('');
    setModalOpen(true);
  };

  const openEditModal = (customer) => {
    setEditingCustomer(customer);
    setGstError('');
    setForm({
      customerName: customer.customerName || '',
      customerCode: customer.customerCode || '',
      customerType: customer.customerType || 'B2C',
      contactName: customer.contactName || '',
      mobile: customer.mobile || '',
      email: customer.email || '',
      addressLine1: customer.addressLine1 || customer.address || '',
      addressLine2: customer.addressLine2 || '',
      city: customer.city || '',
      district: customer.district || '',
      pincode: customer.pincode || '',
      state: customer.state || '',
      zone: customer.zone || '',
      distance: customer.distance ?? '',
      gstNumber: customer.gstNumber || '',
      creditLimit: customer.creditLimit ?? '',
      creditDays: customer.creditDays ?? '',
      openingBalance: customer.openingBalance ?? '',
      notes: customer.notes || ''
    });
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    if (gstDebounceRef.current) clearTimeout(gstDebounceRef.current);
    setModalOpen(false);
    setEditingCustomer(null);
    setFormError('');
    setGstError('');
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleGstinChange = (e) => {
    const raw = e.target.value.trim();
    const value = raw.toUpperCase();
    setForm((prev) => ({ ...prev, gstNumber: value }));
    setGstError('');

    if (gstDebounceRef.current) clearTimeout(gstDebounceRef.current);

    gstDebounceRef.current = setTimeout(async () => {
      const code = value.slice(0, 2);
      if (!value) return;
      if (!/^\d{2}$/.test(code)) {
        setGstError('Invalid GST State Code');
        return;
      }
      try {
        const response = await api.get('/gstin-state', { params: { gstin_code: code } });
        if (response.data.success) {
          setGstError('');
        }
      } catch (err) {
        setGstError(err.response?.data?.message || 'Invalid GST State Code');
      }
    }, 300);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.customerType === 'B2B' && !form.customerName.trim()) {
      setFormError('Customer / Shop name is required for B2B customers');
      return;
    }
    if (!form.mobile.trim() || !/^[0-9]{10}$/.test(form.mobile.trim())) {
      setFormError('Enter a valid 10-digit mobile number');
      return;
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError('Enter a valid email address');
      return;
    }
    if (form.pincode.trim() && !/^[0-9]{6}$/.test(form.pincode.trim())) {
      setFormError('Pincode must be 6 digits');
      return;
    }
    setFormError('');
    setSaving(true);

    try {
      if (editingCustomer) {
        await api.put(`${API_URL}/${editingCustomer.id}`, form);
        setNotice('Customer updated successfully');
      } else {
        await api.post(API_URL, form);
        setNotice('Customer added successfully');
      }
      closeModal();
      fetchCustomers();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (customer) => {
    if (!window.confirm(`Delete customer "${customer.customerName}"?`)) return;

    try {
      await api.delete(`${API_URL}/${customer.id}`);
      setNotice('Customer deleted successfully');
      fetchCustomers();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete customer');
    }
  };

  const selectClass = "w-full cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 px-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10";

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {/* Search and action row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-3 py-2 shadow-sm focus-within:border-amber-500 focus-within:ring-4 focus-within:ring-amber-500/10 sm:max-w-md">
          <FiSearch className="shrink-0 text-slate-400" />
          <input
            type="text"
            className="min-w-0 flex-1 bg-transparent py-0.5 text-sm text-slate-900 outline-none placeholder:text-slate-400"
            placeholder="Search by code, name, contact, mobile, city, or zone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search customers"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="cursor-pointer text-slate-400 hover:text-slate-600"
              aria-label="Clear customer search"
            >
              <FiX className="text-sm" />
            </button>
          )}
        </div>

        <button
          className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
          onClick={openAddModal}
        >
          <FiPlus className="text-base" /> Add Customer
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

      {/* Customers Table */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <FiLoader className="animate-spin text-xl" /> Loading customers...
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">
            {search.trim() ? 'No customers match your search.' : 'No customers found. Add your first customer!'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-center text-sm">
              <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
                <tr>
                  <th className="px-4 py-2.5 text-center">ID</th>
                  <th className="px-4 py-2.5 text-center">Customer Code</th>
                  <th className="px-4 py-2.5 text-center">Type</th>
                  <th className="px-4 py-2.5 text-center">Shop / Customer Name</th>
                  <th className="px-4 py-2.5 text-center">Mobile</th>
                  <th className="px-4 py-2.5 text-center">GSTIN</th>
                  <th className="px-4 py-2.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="transition-colors hover:bg-amber-50/40">
                    <td className="px-4 py-2 text-center font-medium leading-5 text-black">{customer.id}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black">{customer.customerCode}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black">{customer.customerType}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black">{customer.customerName}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black">{customer.mobile || '—'}</td>
                    <td className="px-4 py-2 text-center leading-5 text-black">{customer.gstNumber || '—'}</td>
                    <td className="px-4 py-2 leading-5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                          onClick={() => openEditModal(customer)}
                        >
                          <FiEdit2 /> Edit
                        </button>
                        <button
                          className="flex cursor-pointer items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100"
                          onClick={() => handleDelete(customer)}
                        >
                          <FiTrash2 /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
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
                {editingCustomer ? 'Edit Customer' : 'Add New Customer'}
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

              <form onSubmit={handleSubmit} className="space-y-6">
                
                {/* 1. Customer Details */}
                <section>
                  <SectionTitle icon={FiBriefcase} title="Customer Details" />
                  <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">
                    
                    {/* Customer / Shop Name FIRST */}
                    <Field
                      label="Customer / Shop Name"
                      name="customerName"
                      icon={FiBriefcase}
                      required={form.customerType === 'B2B'}
                      placeholder={form.customerType === 'B2B' ? 'e.g. BuildMart' : 'e.g. Ramesh'}
                      value={form.customerName}
                      onChange={handleChange}
                    />

                    {/* Customer Code */}
                    <Field
                      label="Customer Code"
                      name="customerCode"
                      icon={FiHash}
                      placeholder="Auto-generated"
                      value={form.customerCode}
                      onChange={handleChange}
                    />

                    {/* Customer Type */}
                    <Field label="Customer Type" name="customerType" required>
                      <select
                        name="customerType"
                        className={selectClass}
                        value={form.customerType}
                        onChange={handleChange}
                      >
                        {CUSTOMER_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </Field>

                    {/* Contact Person */}
                    <Field
                      label="Contact Person"
                      name="contactName"
                      icon={FiUser}
                      placeholder="e.g. Ramesh Kumar"
                      value={form.contactName}
                      onChange={handleChange}
                    />

                    {/* Mobile Number */}
                    <Field
                      label="Mobile Number"
                      name="mobile"
                      icon={FiPhone}
                      type="tel"
                      required
                      maxLength="10"
                      placeholder="e.g. 9876543210"
                      value={form.mobile}
                      onChange={handleChange}
                    />

                    {/* Email */}
                    <Field
                      label="Email"
                      name="email"
                      icon={FiMail}
                      type="email"
                      placeholder="name@company.com"
                      value={form.email}
                      onChange={handleChange}
                    />

                  </div>
                </section>

                {/* 2. Address Details */}
                <section className="mt-2">
                  <SectionTitle icon={FiMapPin} title="Address Details" />
                  
                  {/* Address Line 1 and Line 2 in Same Row */}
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

                  {/* Rest of Address Fields in 3 Columns */}
                  <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">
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
                      placeholder="6-digit pincode"
                      value={form.pincode}
                      onChange={handleChange}
                    />
                    <Field label="Zone" name="zone" icon={FiGlobe}>
                      <select
                        name="zone"
                        className={`${selectClass} pl-10`}
                        value={form.zone}
                        onChange={handleChange}
                        required
                      >
                        <option value="">Select Zone</option>
                        <option value="North">North</option>
                        <option value="East">East</option>
                        <option value="West">West</option>
                        <option value="South">South</option>
                      </select>
                    </Field>
                    <Field
                      label="Distance (km)"
                      name="distance"
                      icon={FiNavigation}
                      type="number"
                      placeholder="e.g. 12.5"
                      value={form.distance}
                      onChange={handleChange}
                    />
                  </div>
                </section>

                {/* 3. Financial & Tax Details */}
                <section className="mt-2">
                  <SectionTitle icon={FiDollarSign} title="Financial & Tax Details" />
                  <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">
                    <div>
                      <Field
                        label="GSTIN"
                        name="gstNumber"
                        icon={FiHash}
                        maxLength={15}
                        placeholder="e.g. 33ABCDE1234F1Z5"
                        value={form.gstNumber}
                        onChange={handleGstinChange}
                      />
                      {gstError && (
                        <p className="-mt-3 mb-2 text-[11px] font-medium text-red-500">{gstError}</p>
                      )}
                    </div>

                    <Field
                      label="Credit Limit (₹)"
                      name="creditLimit"
                      type="number"
                      placeholder="0.00"
                      value={form.creditLimit}
                      onChange={handleChange}
                    />

                    <Field
                      label="Credit Days"
                      name="creditDays"
                      type="number"
                      placeholder="0"
                      value={form.creditDays}
                      onChange={handleChange}
                    />

                    <Field
                      label="Opening Balance (₹)"
                      name="openingBalance"
                      type="number"
                      placeholder="0.00"
                      value={form.openingBalance}
                      onChange={handleChange}
                    />
                  </div>
                </section>

                {/* 4. Additional Notes */}
                <section className="mt-2">
                  <SectionTitle title="Additional Notes" />
                  <div className="grid grid-cols-1">
                    <div className="mb-[18px]">
                      <label className="mb-2 block text-sm font-semibold text-slate-700 sm:text-base">
                        Notes
                      </label>
                      <textarea
                        name="notes"
                        rows="2"
                        className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 px-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 placeholder:text-slate-400"
                        placeholder="Additional remarks or notes..."
                        value={form.notes}
                        onChange={handleChange}
                      />
                    </div>
                  </div>
                </section>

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
                    {saving && <FiLoader className="animate-spin" />}
                    {editingCustomer ? 'Save Changes' : 'Save'}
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

export default CustomerMaster;