import React, { useEffect, useState } from 'react';
import {
  FiArrowLeft,
  FiEdit2,
  FiTrash2,
  FiCheckCircle,
  FiXCircle,
  FiBriefcase,
  FiHash,
  FiLayers,
  FiAward,
  FiBox,
  FiMapPin,
  FiFileText,
  FiPackage,
  FiAlertTriangle,
  FiRefreshCw,
  FiMaximize,
  FiDollarSign,
  FiShoppingCart,
  FiPercent,
  FiShield,
  FiClock,
  FiCalendar,
  FiLoader
} from 'react-icons/fi';

function DetailItem({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
        <Icon className="text-base" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-bold capitalize tracking-wider text-black">{label}</p>
        <div className="mt-0.5 break-words text-sm font-normal capitalize text-black">{value || '—'}</div>
      </div>
    </div>
  );
}

function DetailSection({ icon: Icon, title, children }) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-2">
        <Icon className="text-base text-orange-600" />
        <h4 className="text-base font-bold tracking-wide text-black sm:text-lg">{title}</h4>
      </div>
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

function formatAmount(value) {
  if (value === null || value === undefined || value === '') return '—';
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(value) {
  if (!value) return '—';
  const raw = String(value);
  const datePart = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const date = datePart
    ? new Date(Number(datePart[1]), Number(datePart[2]) - 1, Number(datePart[3]))
    : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function StatusBadge({ status }) {
  const active = String(status || '').toLowerCase() === 'active';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        active ? 'bg-orange-50 text-orange-700' : 'bg-red-50 text-red-500'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-orange-600' : 'bg-red-500'}`} />
      {status || 'Active'}
    </span>
  );
}

function YesNoBadge({ value }) {
  const yes = String(value || '').toLowerCase() === 'yes';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        yes ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-500'
      }`}
    >
      {yes ? <FiCheckCircle className="text-sm" /> : <FiXCircle className="text-sm" />}
      {value || 'No'}
    </span>
  );
}

export default function ProductDetails({ product, onBack, onEdit, onDelete }) {
  if (!product) return null;

  return (
    <div className="animate-slide-fade-in space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <button
          className="flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-slate-50"
          onClick={onBack}
        >
          <FiArrowLeft className="text-base" /> Back to Products
        </button>
        <div className="flex items-center gap-3">
          <button
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(234,88,12,0.35)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-orange-700 hover:shadow-[0_8px_22px_rgba(234,88,12,0.4)]"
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

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-amber-600 to-orange-600 p-6 text-white shadow-[0_10px_30px_rgba(217,119,6,0.35)]">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-2xl font-bold text-white backdrop-blur-sm">
            {(product.productName || 'P').charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">{product.productName}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-amber-100">
              <span>
                <span className="font-semibold text-amber-200">Part No:</span>{' '}
                <span className="font-semibold text-white">{product.sku || '—'}</span>
              </span>
              <span>
                <span className="font-semibold text-amber-200">HSN Code:</span>{' '}
                <span className="font-semibold text-white">{product.hsnNumber || '—'}</span>
              </span>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={product.productStatus} />
        </div>
      </div>

      <DetailSection icon={FiBriefcase} title="Product Information">
        <DetailItem icon={FiBriefcase} label="Product Name" value={product.productName} />
        <DetailItem icon={FiHash} label="Part No" value={product.sku} />
        <DetailItem icon={FiLayers} label="Product Type" value={product.productType || product.categoryName} />
        <DetailItem icon={FiLayers} label="Sub Category" value={product.subCategory} />
        <DetailItem icon={FiAward} label="Brand" value={product.brandName} />
        <DetailItem icon={FiBox} label="Unit" value={product.unitName} />
        <DetailItem icon={FiMaximize} label="Size / Capacity" value={product.sizeCapacity} />
        <DetailItem icon={FiMapPin} label="Storage Location" value={product.godownName ? `${product.godownName}${product.rack ? ' → ' + product.rack : ''}${product.shelf ? ' → ' + product.shelf : ''}` : ''} />
        <DetailItem icon={FiFileText} label="Description" value={product.description} />
      </DetailSection>

      <DetailSection icon={FiRefreshCw} title="Stock & Activity">
        <DetailItem icon={FiPackage} label="Opening Stock" value={product.openingStock ?? '—'} />
        <DetailItem icon={FiPackage} label="Current Stock" value={product.currentStock ?? '—'} />
        <DetailItem icon={FiAlertTriangle} label="Min Stock Level" value={product.minStockLevel ?? '—'} />
        <DetailItem icon={FiRefreshCw} label="Reorder Level" value={product.reorderLevel ?? '—'} />
        <DetailItem icon={FiMaximize} label="Max Stock Level" value={product.maxStockLevel ?? '—'} />
        <DetailItem icon={FiCalendar} label="Recent Issue Date" value={formatDate(product.recentIssueDate)} />
        <DetailItem icon={FiClock} label="Last Purchase Date" value={formatDate(product.lastPurchaseDate)} />
        <DetailItem icon={FiClock} label="Last Sale Date" value={formatDate(product.lastSaleDate)} />
      </DetailSection>

      <DetailSection icon={FiDollarSign} title="Pricing">
        <DetailItem icon={FiDollarSign} label="MRP" value={formatAmount(product.mrp)} />
        <DetailItem icon={FiShoppingCart} label="Purchase Price" value={formatAmount(product.purchasePrice)} />
        <DetailItem icon={FiDollarSign} label="Wholesale Price" value={formatAmount(product.wholesalePrice)} />
        <DetailItem icon={FiDollarSign} label="Selling Price" value={formatAmount(product.sellingPrice)} />
        <DetailItem icon={FiPercent} label="GST %" value={product.gstPercent ? `${product.gstPercent}%` : '—'} />
        <DetailItem icon={FiHash} label="HSN Number" value={product.hsnNumber || '—'} />
        <DetailItem icon={FiPercent} label="Discount Available" value={product.discountAvailable || (Number(product.discountPercent) > 0 ? 'Yes' : 'No')} />
      </DetailSection>

      <DetailSection icon={FiMapPin} title="Location">
        <DetailItem icon={FiMapPin} label="Floor / Area" value={product.godownName || '—'} />
        <DetailItem icon={FiMapPin} label="Rack" value={product.rack || '—'} />
        <DetailItem icon={FiMapPin} label="Shelf / Bin" value={product.shelf || '—'} />
        <DetailItem icon={FiMapPin} label="Location Code" value={product.locationCode || '—'} />
      </DetailSection>

      <DetailSection icon={FiCheckCircle} title="Specifications">
        {product.specifications && product.specifications.length > 0 ? (
          <div className="sm:col-span-2 lg:col-span-3">
            <div className="overflow-hidden rounded-xl border border-slate-100">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-sm font-semibold capitalize text-slate-500 [&>th]:text-center">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {product.specifications.map((spec) => (
                    <tr key={spec.id} className="transition-colors hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-700">{spec.specName}</td>
                      <td className="px-4 py-3 text-slate-600">{spec.specValue}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="sm:col-span-2 lg:col-span-3 text-sm text-slate-500">No specifications added.</div>
        )}

        {(() => {
          const suggested = product.suggestedSpecs || [];
          if (!suggested.length) return null;
          const existingNames = new Set(
            (product.specifications || []).map((s) =>
              (s.specName || '').toLowerCase()
            )
          );
          const missing = suggested.filter(
            (s) => !existingNames.has(s.name.toLowerCase())
          );
          if (!missing.length) return null;

          return (
            <div className="sm:col-span-2 lg:col-span-3 mt-4">
              <p className="text-xs font-semibold text-slate-500">
                Recommended for {product.categoryName || 'this category'}:
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {missing.map((s, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600"
                  >
                    {s.name}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Click Edit to add these specifications
              </p>
            </div>
          );
        })()}
      </DetailSection>

      <DetailSection icon={FiShield} title="Warranty">
        {product.warranty ? (() => {
          const isYes = product.warranty.isAvailable === 'Yes' || product.warranty.isAvailable === 1 || product.warranty.isAvailable === '1' || product.warranty.isAvailable === true;
          return (
            <>
              <DetailItem icon={FiShield} label="Warranty Available" value={<YesNoBadge value={isYes ? 'Yes' : 'No'} />} />
              {isYes && (
                <>
                  <DetailItem icon={FiClock} label="Period" value={product.warranty.period ? `${product.warranty.period} ${product.warranty.periodUnit || 'Years'}` : '—'} />
                  <DetailItem icon={FiFileText} label="Warranty Type" value={product.warranty.warrantyType || '—'} />
                  <DetailItem icon={FiFileText} label="Terms" value={product.warranty.terms || '—'} />
                </>
              )}
            </>
          );
        })() : (
          <div className="sm:col-span-2 lg:col-span-3 text-sm text-slate-500">No warranty information added.</div>
        )}
      </DetailSection>
    </div>
  );
}

const EMPTY_SPEC = { specName: '', specValue: '' };

export function SpecForm({ onSave, onCancel, editingSpec, suggestedSpecs = [] }) {
  const [form, setForm] = useState(editingSpec || EMPTY_SPEC);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editingSpec) {
      setForm({
        specName: editingSpec.specName || '',
        specValue: editingSpec.specValue || ''
      });
    } else {
      setForm(EMPTY_SPEC);
    }
    setError('');
  }, [editingSpec]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async () => {
    setError('');
    setSaving(true);

    try {
      const payload = {
        specName: form.specName,
        specValue: form.specValue,
        unit: ''
      };
      await onSave(payload);
      setForm(EMPTY_SPEC);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  return (

    <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      {error && (
        <div className="mb-3 animate-shake rounded-[10px] bg-red-50 px-3 py-2 text-xs font-medium text-red-500">
          {error}
        </div>
      )}
        <div className="sm:col-span-5 mb-[14px]">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Name</label>
          <input
            type="text"
            name="specName"
            list="spec-name-suggestions"
            className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white py-2.5 pl-3 pr-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
            placeholder="e.g. Material"
            value={form.specName}
            onChange={handleChange}
          />
          {suggestedSpecs.length > 0 && (
            <datalist id="spec-name-suggestions">
              {suggestedSpecs.map((spec) => (
                <option key={spec.name} value={spec.name} />
              ))}
            </datalist>
          )}
        </div>
        <div className="sm:col-span-5 mb-[14px]">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Value</label>
          <input
            type="text"
            name="specValue"
            className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white py-2.5 pl-3 pr-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
            placeholder="e.g. Stainless Steel"
            value={form.specValue}
            onChange={handleChange}
          />
        </div>
        <div className="sm:col-span-2 flex items-end gap-2">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="flex h-[38px] w-full cursor-pointer items-center justify-center rounded-lg bg-orange-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? <FiLoader className="animate-spin" /> : editingSpec ? 'Update' : 'Add'}
          </button>
          {editingSpec && (
            <button
              type="button"
              onClick={onCancel}
              className="flex h-[38px] w-full cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
          )}
        </div>

     </div>
    );
}



export function WarrantyForm({ onSave, onDelete, warranty, canDelete = false, onChange = null }) {
  const [form, setForm] = useState({
    isAvailable: 'No',
    period: '',
    periodUnit: 'Years',
    warrantyType: '',
    terms: ''
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (warranty) {
      const isYes = warranty.isAvailable === 'Yes' || warranty.isAvailable === 1 || warranty.isAvailable === '1' || warranty.isAvailable === true;
      const initialForm = {
        isAvailable: isYes ? 'Yes' : 'No',
        period: warranty.period !== null && warranty.period !== undefined ? warranty.period : '',
        periodUnit: warranty.periodUnit || 'Years',
        warrantyType: warranty.warrantyType || '',
        terms: warranty.terms || ''
      };
      setForm(initialForm);
      if (onChange) {
        onChange(initialForm);
      }
    } else {
      const emptyForm = {
        isAvailable: 'No',
        period: '',
        periodUnit: 'Years',
        warrantyType: '',
        terms: ''
      };
      setForm(emptyForm);
      if (onChange) {
        onChange(emptyForm);
      }
    }
    setError('');
    setSuccess('');
  }, [warranty]);

  const handleChange = (e) => {
    setError('');
    setSuccess('');
    const updated = { ...form, [e.target.name]: e.target.value };
    setForm(updated);
    if (onChange) {
      onChange(updated);
    }
  };

  const handleSave = async () => {
    if (!onSave) return;
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const isYes = form.isAvailable === 'Yes';
      await onSave({
        isAvailable: isYes ? 'Yes' : 'No',
        period: isYes && form.period !== '' && form.period !== null && form.period !== undefined ? Number(form.period) : null,
        periodUnit: form.periodUnit || 'Years',
        warrantyType: isYes ? (form.warrantyType || '') : '',
        terms: isYes ? (form.terms || '') : ''
      });
      setSuccess('Warranty saved successfully');
      setTimeout(() => setSuccess(''), 3500);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!onDelete) return;
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      await onDelete();
      setSuccess('Warranty removed');
      setTimeout(() => setSuccess(''), 3500);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  // NOTE: rendered as a <div>, NOT a <form> — this component lives inside
  // the Edit Product <form> via ProductForm, and a nested <form> would cause
  // the Save Warranty button to submit the OUTER product form instead.
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      {error && (
        <div className="mb-3 animate-shake rounded-[10px] bg-red-50 px-3 py-2 text-xs font-medium text-red-500">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-3 flex items-center gap-2 rounded-[10px] bg-green-50 px-3 py-2 text-xs font-medium text-green-700">
          <FiCheckCircle className="text-sm shrink-0" />
          <span>{success}</span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
        <div className="mb-[14px]">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">Warranty Available</label>
          <select
            name="isAvailable"
            value={form.isAvailable}
            onChange={handleChange}
            className="w-full cursor-pointer rounded-lg border-[1.5px] border-slate-200 bg-white py-2.5 pl-3 pr-8 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
          >
            <option value="Yes">Yes</option>
            <option value="No">No</option>
          </select>
        </div>
        {form.isAvailable === 'Yes' && (
          <>
            <div className="mb-[14px]">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Period</label>
              <input
                type="number"
                name="period"
                min="0"
                className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white py-2.5 pl-3 pr-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
                placeholder="e.g. 12"
                value={form.period}
                onChange={handleChange}
              />
            </div>
            <div className="mb-[14px]">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Period Unit</label>
              <select
                name="periodUnit"
                value={form.periodUnit}
                onChange={handleChange}
                className="w-full cursor-pointer rounded-lg border-[1.5px] border-slate-200 bg-white py-2.5 pl-3 pr-8 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
              >
                <option value="Months">Months</option>
                <option value="Years">Years</option>
              </select>
            </div>
            <div className="mb-[14px]">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Warranty Type</label>
              <input
                type="text"
                name="warrantyType"
                className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white py-2.5 pl-3 pr-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
                placeholder="e.g. Manufacturer, Extended"
                value={form.warrantyType}
                onChange={handleChange}
              />
            </div>
            <div className="mb-[14px] sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">Terms</label>
              <textarea
                name="terms"
                rows={2}
                className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white py-2.5 pl-3 pr-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10"
                placeholder="Warranty terms and conditions"
                value={form.terms}
                onChange={handleChange}
              />
            </div>
          </>
        )}
      </div>
      {onSave && (
        <div className="mt-4 flex justify-end gap-3">
          {canDelete && warranty && (
            <button
              type="button"
              onClick={handleRemove}
              className="cursor-pointer rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100"
            >
              Remove Warranty
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex cursor-pointer items-center gap-2 rounded-lg border-none bg-gradient-to-br from-orange-600 to-orange-700 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(234,88,12,0.35)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(234,88,12,0.4)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving && <FiLoader className="animate-spin" />}
            {warranty ? 'Update Warranty' : 'Save Warranty'}
          </button>
        </div>
      )}
    </div>
  );
}














