import React, { useEffect, useState } from 'react';
import {
  FiX,
  FiLoader,
  FiBriefcase,
  FiHash,
  FiLayers,
  FiAward,
  FiBox,
  FiMapPin,
  FiFileText,
  FiDollarSign,
  FiShoppingCart,
  FiPercent,
  FiPackage,
  FiAlertTriangle,
  FiRefreshCw,
  FiCalendar,
  FiMaximize,
  FiCheckCircle,
  FiShield
} from 'react-icons/fi';
import { SpecForm, WarrantyForm } from './ProductDetails';
import { fetchSuggestedSpecs, fetchBrands } from '../../services/masterService';
import { api } from '../../services/api';

// ======================================================
// Reusable Input Field
// ======================================================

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
  hint = '',
  step,
  min,
  max,
  list
}) {
  return (
    <div className={fullWidth ? 'mb-[18px] sm:col-span-2 xl:col-span-3' : 'mb-[18px]'}>
      <label
        className={`mb-2 block text-sm font-semibold sm:text-base ${
          disabled ? 'text-slate-400' : 'text-slate-700'
        }`}
      >
        {label}

        {required && (
          <span className="ml-1 text-red-500">*</span>
        )}
      </label>

      <div className="relative flex items-center">
        <Icon
          className={`pointer-events-none absolute left-4 ${
            disabled ? 'text-slate-300' : 'text-slate-400'
          }`}
        />

        <input
          type={type}
          name={name}
          value={value ?? ''}
          onChange={onChange}
          required={required}
          maxLength={maxLength}
          disabled={disabled}
          step={step}
          min={min}
          max={max}
          list={list}
          placeholder={placeholder}
          className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-100 disabled:text-slate-400"
        />
      </div>

      {hint && (
        <p className="mt-1 text-xs text-slate-400">
          {hint}
        </p>
      )}
    </div>
  );
}

// ======================================================
// Reusable Select Field
// ======================================================

function SelectField({
  label,
  name,
  icon: Icon,
  value,
  onChange,
  options = [],
  required = false,
  fullWidth = false,
  disabled = false
}) {
  return (
    <div className={fullWidth ? 'mb-[18px] sm:col-span-2 xl:col-span-3' : 'mb-[18px]'}>
      <label
        className={`mb-2 block text-sm font-semibold sm:text-base ${
          disabled ? 'text-slate-400' : 'text-slate-700'
        }`}
      >
        {label}

        {required && (
          <span className="ml-1 text-red-500">*</span>
        )}
      </label>

      <div className="relative flex items-center">
        <Icon
          className={`pointer-events-none absolute left-4 ${
            disabled ? 'text-slate-300' : 'text-slate-400'
          }`}
        />

        <select
          name={name}
          value={value ?? ''}
          onChange={onChange}
          required={required}
          disabled={disabled}
          className="w-full cursor-pointer appearance-none rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 pl-11 pr-10 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-100 disabled:text-slate-400"
        >
          <option value="">— Select —</option>

          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
            >
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

// ======================================================
// Empty Form
// ======================================================

const EMPTY_FORM = {
  productName: '',
  sku: '',

  categoryId: '',
  subCategory: '',
  brandId: '',
  brandName: '',
  unitId: '',
  sizeCapacity: '',
  floor: '',
  rack: '',
  shelf: '',
  locationCode: '',
  supplierId: '',

  description: '',

  mrp: '',
  purchasePrice: '',
  wholesalePrice: '',
  sellingPrice: '',
   gstPercent: '',
   taxPercent: '',
   hsnNumber: '',
  discountAvailable: 'No',
  discountPercent: '',

  openingStock: '',
  minStockLevel: '',
  reorderLevel: '',
  maxStockLevel: '',
  recentIssueDate: '',

  productStatus: 'Active'
};

// ======================================================
// Specification row (category-scoped draft)
// ======================================================

function SpecDraftRow({ row, isSaving = false, onChange, onSave, onRemove }) {
  const saved = Boolean(row.specId);
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
        {row.isCustom ? (
          <input
            type="text"
            placeholder="Specification name *"
            value={row.specName}
            onChange={(e) => onChange(row.key, 'specName', e.target.value)}
            className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
          />
        ) : (
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2">
            <span className="text-sm font-semibold text-slate-800">{row.specName}</span>
            {saved && (
              <span className="rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-green-700">
                Saved
              </span>
            )}
          </div>
        )}
        <input
          type="text"
          placeholder="Value *"
          value={row.specValue}
          onChange={(e) => onChange(row.key, 'specValue', e.target.value)}
          className="w-full rounded-lg border-[1.5px] border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onSave(row)}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-br from-amber-600 to-orange-600 px-3 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving && <FiLoader className="animate-spin" />}
            {saved ? 'Update' : 'Add'}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onRemove(row)}
            className="cursor-pointer rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100 disabled:opacity-60"
          >
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}

// ======================================================
// Specification helpers (Edit Product)
// ======================================================

function normalizeSuggestedSpecs(data) {
  if (Array.isArray(data)) return data.filter(Boolean).map(String);
  if (Array.isArray(data?.specs)) return data.specs.filter(Boolean).map(String);
  return [];
}

function specKey(name) {
  return String(name || '').trim().toLowerCase();
}

// Build editable draft rows for the *currently selected* category:
// - one row per suggested spec name (pre-filled with the saved value when present)
// - plus any custom rows the user added in this session (isCustom)
function buildDraftsForCategory(suggestedNames = [], savedSpecs = [], prevDrafts = []) {
  const savedByKey = new Map();
  (Array.isArray(savedSpecs) ? savedSpecs : []).forEach((s) => {
    const k = specKey(s.specName);
    if (k && !savedByKey.has(k)) savedByKey.set(k, s);
  });
  const prevByKey = new Map();
  (Array.isArray(prevDrafts) ? prevDrafts : []).forEach((d) => {
    const k = specKey(d.specName);
    if (k && !prevByKey.has(k)) prevByKey.set(k, d);
  });
  const suggestedKeys = new Set(
    (Array.isArray(suggestedNames) ? suggestedNames : []).map(specKey).filter(Boolean)
  );

  const drafts = (Array.isArray(suggestedNames) ? suggestedNames : []).map((name) => {
    const k = specKey(name);
    const saved = savedByKey.get(k);
    const prev = prevByKey.get(k);
    if (saved) {
      return {
        key: `saved-${saved.id}`,
        specId: saved.id,
        specName: saved.specName || name,
        specValue: saved.specValue ?? prev?.specValue ?? '',
        isCustom: false
      };
    }
    return {
      key: `sugg-${k}`,
      specId: null,
      specName: name,
      // Preserve in-progress typing when the suggestion list refreshes.
      specValue: prev?.specValue ?? '',
      isCustom: false
    };
  });

  // Keep all saved custom rows that are not in suggestions
  (Array.isArray(savedSpecs) ? savedSpecs : []).forEach((s) => {
    const k = specKey(s.specName);
    if (!k || suggestedKeys.has(k)) return;
    const prev = prevByKey.get(k);
    drafts.push({
      key: `saved-${s.id}`,
      specId: s.id,
      specName: s.specName,
      specValue: s.specValue ?? prev?.specValue ?? '',
      isCustom: true
    });
  });

  // Keep user-added custom rows from this session
  (Array.isArray(prevDrafts) ? prevDrafts : []).forEach((d) => {
    if (d.isCustom && !d.specId && !drafts.some((m) => m.key === d.key)) {
      drafts.push(d);
    }
  });

  return drafts;
}

// ======================================================
// Product Form
// ======================================================

export default function ProductForm({
  isOpen,
  onClose,
  onSubmit,

  editingProduct,

  categories = [],
  brands = [],
  setBrands = null,
  units = [],
  suppliers = [],

  specs = [],
  editingSpec = null,
  specError = '',
  warranty = null,
  warrantyError = '',
  onSpecSave,
  onSpecEdit,
  onSpecDelete,
  onSpecCancel,
  onWarrantySave,
  onWarrantyDelete,
  asContent = false
}) {
  const [form, setForm] = useState(EMPTY_FORM);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [suggestedSpecs, setSuggestedSpecs] = useState([]);
  const [specDrafts, setSpecDrafts] = useState([]);
  const [draftSavingKey, setDraftSavingKey] = useState('');
  const [draftError, setDraftError] = useState('');
  const [warrantyDraft, setWarrantyDraft] = useState(null);

  useEffect(() => {
    setWarrantyDraft(warranty);
  }, [warranty, isOpen]);

  // Tracks whether the user manually edited Location Code in this session.
  // Auto-generation from floor/rack/shelf only runs until the first manual edit.
  const locationCodeTouchedRef = React.useRef(false);

  // ====================================================
  // Load Product For Edit
  // ====================================================

  useEffect(() => {
    if (!isOpen) return;

    if (editingProduct) {
      setForm({
        productName: editingProduct.productName || '',
        sku: editingProduct.sku || '',

        categoryId:
          editingProduct.categoryId !== null &&
          editingProduct.categoryId !== undefined
            ? String(editingProduct.categoryId)
            : '',

        subCategory: editingProduct.subCategory || '',

        brandId:
          editingProduct.brandId !== null &&
          editingProduct.brandId !== undefined
            ? String(editingProduct.brandId)
            : '',

        brandName: editingProduct.brandName || '',

        unitId:
          editingProduct.unitId !== null &&
          editingProduct.unitId !== undefined
            ? String(editingProduct.unitId)
            : '',

        sizeCapacity: editingProduct.sizeCapacity || '',

         floor: editingProduct.godownName || editingProduct.floor || '',

        rack: editingProduct.rack || '',

        shelf: editingProduct.shelf || '',

        locationCode: editingProduct.locationCode || '',

        supplierId:
          editingProduct.supplierId !== null &&
          editingProduct.supplierId !== undefined
            ? String(editingProduct.supplierId)
            : '',

        description: editingProduct.description || '',

        mrp:
          editingProduct.mrp ?? '',

        purchasePrice:
          editingProduct.purchasePrice ?? '',

        wholesalePrice:
          editingProduct.wholesalePrice ?? '',

        sellingPrice:
          editingProduct.sellingPrice ?? '',

        gstPercent:
           editingProduct.gstPercent ?? '',

        taxPercent:
           editingProduct.taxPercent ?? '',

        hsnNumber:
           editingProduct.hsnNumber ?? '',

        discountAvailable:
          editingProduct.discountAvailable ||
          (editingProduct.discountPercent &&
            Number(editingProduct.discountPercent) > 0
            ? 'Yes'
            : 'No'),

        discountPercent:
           editingProduct.discountPercent ?? '',

        openingStock:
          editingProduct.openingStock ?? '',

        minStockLevel:
          editingProduct.minStockLevel ?? '',

        reorderLevel:
          editingProduct.reorderLevel ?? '',

        maxStockLevel:
          editingProduct.maxStockLevel ?? '',

        recentIssueDate:
          editingProduct.recentIssueDate ?? '',

        productStatus:
          editingProduct.productStatus || 'Active'
      });
    } else {
      setForm(EMPTY_FORM);
    }

    locationCodeTouchedRef.current = false;
    setSpecDrafts([]);
    setDraftError('');
    setFormError('');

    setFormError('');
  }, [isOpen, editingProduct]);

  useEffect(() => {
    // Use the *currently selected* category (form state) so switching the
    // Category dropdown in Edit mode reloads the relevant specifications.
    // Falls back to the product's saved category on first open.
    const categoryId =
      form.categoryId || (editingProduct ? editingProduct.categoryId : '');

    if (!categoryId) {
      setSuggestedSpecs([]);
      return;
    }

    let cancelled = false;

    fetchSuggestedSpecs(categoryId)
      .then((data) => {
        if (cancelled) return;
        const names = normalizeSuggestedSpecs(data);
        setSuggestedSpecs(names);
        // Draft rows are (re)built by the merge effect below, which combines
        // these names with the saved `specs` prop. Doing it there avoids
        // stale `specs` closures when specs arrive after suggestions.
        setDraftError('');
      })
      .catch(() => {
        if (!cancelled) {
          setSuggestedSpecs([]);
        }
      });

    return () => {
      cancelled = true;
    };
    // `specs` intentionally excluded: merging on every specs change would
    // wipe in-progress typing. A dedicated effect below re-merges when the
    // saved `specs` prop arrives/changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingProduct, form.categoryId]);

  // Re-merge when the saved `specs` prop arrives (async) or changes after a
  // spec add/update/delete — preserves user typing & custom rows, only fills
  // in saved values for the current category's suggestion rows. Rows whose
  // name matches a *known standard* spec from another category are dropped so
  // unrelated categories are never shown.
  useEffect(() => {
    if (!editingProduct) {
      setSpecDrafts((prev) => prev.filter((d) => d.isCustom));
      return;
    }
    setSpecDrafts((prev) => {
      const savedByKey = new Map();
      (Array.isArray(specs) ? specs : []).forEach((s) => {
        const k = specKey(s.specName);
        if (k && !savedByKey.has(k)) savedByKey.set(k, s);
      });
      const suggestedKeys = new Set(
        (Array.isArray(suggestedSpecs) ? suggestedSpecs : [])
          .map(specKey)
          .filter(Boolean)
      );
      const merged = [];
      // 1. Current category suggestion rows (with saved values when present).
      suggestedKeys.forEach(() => {});
      (Array.isArray(suggestedSpecs) ? suggestedSpecs : []).forEach((name) => {
        const k = specKey(name);
        const saved = savedByKey.get(k);
        const prevRow = prev.find((d) => specKey(d.specName) === k && !d.isCustom);
        const prevCustom = prev.find((d) => specKey(d.specName) === k && d.isCustom);
        if (saved) {
          merged.push({
            key: 'saved-' + saved.id,
            specId: saved.id,
            specName: saved.specName || name,
            specValue: saved.specValue ?? prevRow?.specValue ?? prevCustom?.specValue ?? '',
            isCustom: false
          });
        } else if (prevCustom) {
          merged.push(prevCustom);
        } else {
          merged.push({
            key: `sugg-${k}`,
            specId: null,
            specName: name,
            specValue: prevRow?.specValue ?? '',
            isCustom: false
          });
        }
      });
      // 2. Saved specs that are not part of category suggestions — always
      //    shown as custom rows with their saved values so no spec is hidden.
      (Array.isArray(specs) ? specs : []).forEach((s) => {
        const k = specKey(s.specName);
        if (!k || suggestedKeys.has(k)) return;
        const prevRow = prev.find((d) => d.specId === s.id || (d.isCustom && specKey(d.specName) === k));
        merged.push({
          key: `saved-${s.id}`,
          specId: s.id,
          specName: s.specName,
          specValue: s.specValue ?? prevRow?.specValue ?? '',
          isCustom: true
        });
      });
      // 3. Session custom rows (unsaved) that the user added in this session.
      prev.forEach((d) => {
        if (
          d.isCustom &&
          !d.specId &&
          !merged.some((m) => m.key === d.key)
        ) {
          merged.push(d);
        }
      });
      return merged;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specs, suggestedSpecs, editingProduct]);

  // ====================================================
  // Handle Input Change
  // ====================================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value
    }));

    // Category change -> clear subcategory text
    if (name === 'categoryId') {
      setForm((prev) => ({
        ...prev,
        categoryId: value,
        subCategory: ''
      }));
    }

    // Auto-generate location code from floor / rack / shelf — but never
    // overwrite a manually typed Location Code.
    if (name === 'floor' || name === 'rack' || name === 'shelf') {
      const nextFloor = name === 'floor' ? value : form.floor;
      const nextRack = name === 'rack' ? value : form.rack;
      const nextShelf = name === 'shelf' ? value : form.shelf;
      if (form.locationCode.trim() === '' || locationCodeTouchedRef.current === false) {
        const parts = [];
        if (String(nextFloor).trim() !== '') parts.push(`${String(nextFloor).trim()}f`);
        if (String(nextRack).trim() !== '') parts.push(`${String(nextRack).trim()}r`);
        if (String(nextShelf).trim() !== '') parts.push(`${String(nextShelf).trim()}s`);
        setForm((prev) => ({ ...prev, locationCode: parts.join('-') }));
      }
    }

    // User explicitly edited Location Code -> stop auto-generation.
    if (name === 'locationCode') {
      locationCodeTouchedRef.current = true;
    }

    // Discount Available toggle -> clear discount percent when switching to No
    if (name === 'discountAvailable') {
      setForm((prev) => ({
        ...prev,
        discountPercent: value === 'No' ? '' : prev.discountPercent
      }));
    }

    if (formError) {
      setFormError('');
    }
  };

  // ====================================================
  // Specification drafts (Edit Product — category scoped)
  // ====================================================

  const handleDraftChange = (key, field, value) => {
    setSpecDrafts((prev) =>
      prev.map((d) => (d.key === key ? { ...d, [field]: value } : d))
    );
    if (draftError) setDraftError('');
  };

  const handleAddCustomSpecRow = () => {
    setSpecDrafts((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        specId: null,
        specName: '',
        specValue: '',
        isCustom: true
      }
    ]);
  };

  const handleRemoveDraftRow = async (row) => {
    // Saved row -> delete from backend (same behaviour as before).
    if (row.specId) {
      const saved = (Array.isArray(specs) ? specs : []).find((s) => s.id === row.specId);
      if (saved && onSpecDelete) {
        try {
          setDraftSavingKey(row.key);
          await onSpecDelete(saved);
        } catch (err) {
          setDraftError(
            err.response?.data?.message || err.message || 'Failed to delete specification'
          );
          return;
        } finally {
          setDraftSavingKey('');
        }
      }
      // The parent refreshes `specs`; the merge effect removes the row.
      // If the row was custom-rendered locally only, drop it now.
      setSpecDrafts((prev) => prev.filter((d) => d.key !== row.key));
      return;
    }
    setSpecDrafts((prev) => prev.filter((d) => d.key !== row.key));
  };

  const handleSaveDraftRow = async (row) => {
    const name = String(row.specName || '').trim();
    const value = String(row.specValue || '').trim();
    if (!name) {
      setDraftError('Specification name is required');
      return;
    }
    if (!value) {
      setDraftError(`Value is required for "${name}"`);
      return;
    }
    if (!editingProduct || !onSpecSave) return;
    const payload = {
      specName: name,
      specValue: value,
      unit: ''
    };
    try {
      setDraftSavingKey(row.key);
      setDraftError('');
      if (row.specId) {
        const saved = (Array.isArray(specs) ? specs : []).find((s) => s.id === row.specId);
        if (saved && onSpecEdit) onSpecEdit(saved);
        await onSpecSave({ ...payload, id: row.specId, _specId: row.specId });
      } else {
        if (editingSpec && onSpecCancel) onSpecCancel();
        await onSpecSave(payload);
        // Clear only the value of a suggestion row so the field list stays in
        // sync with the category; custom rows are removed after save and the
        // saved value appears via the `specs` merge effect.
        setSpecDrafts((prev) =>
          prev.map((d) =>
            d.key === row.key
              ? row.isCustom
                ? d
                : { ...d, specValue: '' }
              : d
          )
        );
        if (row.isCustom) {
          setSpecDrafts((prev) => prev.filter((d) => d.key !== row.key));
        }
      }
    } catch (err) {
      setDraftError(
        err.response?.data?.message || err.message || 'Failed to save specification'
      );
    } finally {
      setDraftSavingKey('');
    }
  };

  // ====================================================
  // Submit
  // ====================================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setFormError('');

    // ==================================================
    // ONLY PRODUCT NAME IS REQUIRED
    // ==================================================

    if (!form.productName.trim()) {
      setFormError('Product Name is required');
      return;
    }

    // ==================================================
    // Numeric Validation
    // All numeric fields are OPTIONAL
    // ==================================================

    const numericFields = {
      mrp: form.mrp,
      purchasePrice: form.purchasePrice,
      wholesalePrice: form.wholesalePrice,
      sellingPrice: form.sellingPrice,
      gstPercent: form.gstPercent,
      taxPercent: form.taxPercent,
      discountPercent: form.discountPercent,
      openingStock: form.openingStock,
      minStockLevel: form.minStockLevel,
      reorderLevel: form.reorderLevel,
      maxStockLevel: form.maxStockLevel
    };

    for (const [fieldName, fieldValue] of Object.entries(
      numericFields
    )) {
      // Empty = allowed
      if (fieldValue === '') {
        continue;
      }

      const numberValue = Number(fieldValue);

      if (
        !Number.isFinite(numberValue) ||
        numberValue < 0
      ) {
        const readableName = fieldName
          .replace(/([A-Z])/g, ' $1')
          .replace(/^./, (char) => char.toUpperCase());

        setFormError(
          `${readableName} must be a valid non-negative number`
        );

        return;
      }
    }

    // ==================================================
    // GST / Discount validation
    // ==================================================

    if (
      form.gstPercent !== '' &&
      Number(form.gstPercent) > 100
    ) {
      setFormError('GST % cannot be more than 100');
      return;
    }

    if (
      form.taxPercent !== '' &&
      Number(form.taxPercent) > 100
    ) {
      setFormError('Tax % cannot be more than 100');
      return;
    }

    if (
      form.discountPercent !== '' &&
      Number(form.discountPercent) > 100
    ) {
      setFormError('Discount % cannot be more than 100');
      return;
    }

    // ==================================================
    // Resolve Brand input -> brandId (auto-create if new)
    // Brand is a free-text input; API still takes brandId only.
    // ==================================================

    let resolvedBrandId = null;
    const typedBrandName = String(form.brandName || '').trim();

    if (typedBrandName !== '') {
      const match = (Array.isArray(brands) ? brands : []).find(
        (b) => String(b.brandName || '').trim().toLowerCase() === typedBrandName.toLowerCase()
      );

      if (match) {
        resolvedBrandId = match.id;
        // Keep the canonical brand name from master for consistency.
        if (match.brandName !== form.brandName) {
          setForm((prev) => ({ ...prev, brandName: match.brandName, brandId: String(match.id) }));
        }
      } else {
        try {
          const res = await api.post('/brands', { brandName: typedBrandName });
          const newId = res.data?.brandId ?? res.data?.id ?? null;
          if (newId) {
            resolvedBrandId = newId;
          }
          // Refresh master list so the datalist + future edits include it.
          try {
            const fresh = await fetchBrands();
            if (typeof setBrands === 'function') {
              setBrands(fresh);
            } else if (Array.isArray(brands)) {
              brands.push({ id: newId, brandName: typedBrandName });
            }
          } catch {
            // Non-blocking: product save can still proceed.
          }
        } catch (err) {
          // Brand already exists (race) -> re-resolve from refreshed master.
          if (err.response?.status === 409) {
            try {
              const fresh = await fetchBrands();
              if (typeof setBrands === 'function') {
                setBrands(fresh);
              }
              const retry = (Array.isArray(fresh) ? fresh : []).find(
                (b) => String(b.brandName || '').trim().toLowerCase() === typedBrandName.toLowerCase()
              );
              if (retry) resolvedBrandId = retry.id;
            } catch {
              // fall through to error below
            }
          }
          if (!resolvedBrandId) {
            setFormError(err.response?.data?.message || 'Failed to save brand');
            return;
          }
        }
      }
    }

    // ==================================================
    // API PAYLOAD
    // ==================================================

    const payload = {
      productName: form.productName.trim(),

      // Optional string
      sku: form.sku.trim(),

       // Optional IDs
        categoryId:
          form.categoryId !== ''
            ? Number(form.categoryId)
            : null,

        subCategory: form.subCategory || '',

       brandId: resolvedBrandId,

       unitId:
         form.unitId !== ''
           ? Number(form.unitId)
           : null,

       floor: form.floor ? form.floor.trim() : '',
       rack: form.rack ? form.rack.trim() : '',
       shelf: form.shelf ? form.shelf.trim() : '',
       locationCode: form.locationCode || '',

       storageLocationId: editingProduct ? (editingProduct.storageLocationId || null) : null,
       supplierId: editingProduct ? (editingProduct.supplierId || null) : null,

      description: form.description.trim(),

      // Optional pricing
      mrp:
        form.mrp !== ''
          ? Number(form.mrp)
          : null,

      purchasePrice:
        form.purchasePrice !== ''
          ? Number(form.purchasePrice)
          : null,

      wholesalePrice:
        form.wholesalePrice !== ''
          ? Number(form.wholesalePrice)
          : null,

      sellingPrice:
        form.sellingPrice !== ''
          ? Number(form.sellingPrice)
          : 0,

      gstPercent:
        form.gstPercent !== ''
          ? Number(form.gstPercent)
          : 0,

      taxPercent:
        form.taxPercent !== ''
          ? Number(form.taxPercent)
          : null,

      hsnNumber:
        form.hsnNumber ? String(form.hsnNumber).trim() : '',

       discountAvailable:
         form.discountAvailable || 'No',

       discountPercent:
         form.discountAvailable === 'Yes' &&
         form.discountPercent !== ''
           ? Number(form.discountPercent)
           : 0,

      // Optional stock
      openingStock:
        form.openingStock !== ''
          ? Number(form.openingStock)
          : 0,

      minStockLevel:
        form.minStockLevel !== ''
          ? Number(form.minStockLevel)
          : null,

      reorderLevel:
        form.reorderLevel !== ''
          ? Number(form.reorderLevel)
          : null,

      maxStockLevel:
        form.maxStockLevel !== ''
          ? Number(form.maxStockLevel)
          : null,

      recentIssueDate: form.recentIssueDate || null,

      productStatus:
        form.productStatus || 'Active'
    };

    const activeWarranty = warrantyDraft || warranty;
    if (activeWarranty) {
      const isYes = activeWarranty.isAvailable === 'Yes' || activeWarranty.isAvailable === 1 || activeWarranty.isAvailable === '1' || activeWarranty.isAvailable === true;
      payload.warranty = {
        isAvailable: isYes ? 'Yes' : 'No',
        period: isYes && activeWarranty.period !== '' && activeWarranty.period !== null && activeWarranty.period !== undefined ? Number(activeWarranty.period) : null,
        periodUnit: activeWarranty.periodUnit || 'Years',
        warrantyType: isYes ? (activeWarranty.warrantyType || '') : '',
        terms: isYes ? (activeWarranty.terms || '') : ''
      };
    }

    // ==================================================
    // DEBUG
    // ==================================================

    console.log(
      '========================================'
    );

    console.log('FORM DATA:', form);

    console.log(
      'PRODUCT PAYLOAD:',
      payload
    );

    console.log(
      'PART NO:',
      payload.sku
    );

    console.log(
      'CATEGORY ID:',
      payload.categoryId
    );

    console.log(
      'UNIT ID:',
      payload.unitId
    );

    console.log(
      '========================================'
    );

    // ==================================================
    // API CALL
    // ==================================================

    try {
      setSaving(true);

      await onSubmit(payload);

      onClose();
    } catch (error) {
      console.error(
        'Product submit error:',
        error
      );

      setFormError(
        error.response?.data?.message ||
          error.message ||
          'Something went wrong'
      );
    } finally {
      setSaving(false);
    }
  };

  // ====================================================
  // Modal
  // ====================================================

  if (!isOpen) {
    return null;
  }

  const formContent = (
    <form onSubmit={handleSubmit}>

      {/* ========================================== */}
      {/* PRODUCT INFORMATION */}
      {/* ========================================== */}

      <section>
            <h4 className="mb-4 border-b border-slate-100 pb-2 text-base font-bold tracking-wide text-black sm:text-lg">
              Product Information
            </h4>

            <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">

              {/* Product Name - ONLY REQUIRED */}

              <Field
                label="Product Name"
                name="productName"
                icon={FiBriefcase}
                value={form.productName}
                onChange={handleChange}
                maxLength={200}
                placeholder="e.g. PVC Pipe"
                required
              />

              {/* Part No - OPTIONAL */}

              <Field
                label="Part No"
                name="sku"
                icon={FiHash}
                value={form.sku}
                onChange={handleChange}
                maxLength={100}
                placeholder="e.g. PVC-001"
              />

              {/* Product Type (existing category) - OPTIONAL */}

              <SelectField
                label="Product Type (Category)"
                name="categoryId"
                icon={FiLayers}
                value={form.categoryId}
                onChange={handleChange}
                options={categories.map((category) => ({
                  value: category.id,
                  label: category.categoryName
                }))}
              />

              {/* Sub Category - OPTIONAL */}

              <Field
                label="Sub Category"
                name="subCategory"
                icon={FiLayers}
                value={form.subCategory}
                onChange={handleChange}
                maxLength={100}
                placeholder="e.g. PVC Pipes"
              />

              {/* Brand - OPTIONAL (free-text input with suggestions) */}

              <Field
                label="Brand"
                name="brandName"
                icon={FiAward}
                value={form.brandName}
                onChange={handleChange}
                maxLength={100}
                placeholder="e.g. Astral"
                list="brand-name-suggestions"
              />
              <datalist id="brand-name-suggestions">
                {brands.map((brand) => (
                  <option key={brand.id} value={brand.brandName} />
                ))}
              </datalist>

              {/* Unit - OPTIONAL */}

              <SelectField
                label="Unit"
                name="unitId"
                icon={FiBox}
                value={form.unitId}
                onChange={handleChange}
                options={units.map((unit) => ({
                  value: unit.id,
                  label: unit.unitName
                }))}
              />

              {/* Size / Capacity - OPTIONAL */}

              <Field
                label="Size / Capacity"
                name="sizeCapacity"
                icon={FiMaximize}
                value={form.sizeCapacity}
                onChange={handleChange}
                maxLength={100}
                placeholder="e.g. 500 ml, 10 inch, 2 kg (optional)"
              />

              <Field
                label="GST %"
                name="gstPercent"
                icon={FiPercent}
                type="number"
                step="0.01"
                min="0"
                max="100"
                placeholder="0"
                value={form.gstPercent}
                onChange={handleChange}
              />

              <Field
                label="HSN Number"
                name="hsnNumber"
                icon={FiHash}
                value={form.hsnNumber}
                onChange={handleChange}
                maxLength={50}
                placeholder="e.g. 7318"
              />

              {/* Description */}

              <Field
                label="Description"
                name="description"
                icon={FiFileText}
                value={form.description}
                onChange={handleChange}
                maxLength={500}
                placeholder="Product description (optional)"
                fullWidth
              />

            </div>
          </section>

          {/* ========================================== */}
          {/* PRICING */}
          {/* ========================================== */}

          <section className="mt-2">
            <h4 className="mb-4 border-b border-slate-100 pb-2 text-base font-bold tracking-wide text-black sm:text-lg">
              Pricing
            </h4>

            <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">

              <Field
                label="MRP"
                name="mrp"
                icon={FiDollarSign}
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={form.mrp}
                onChange={handleChange}
              />

              <Field
                label="Purchase Price"
                name="purchasePrice"
                icon={FiShoppingCart}
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={form.purchasePrice}
                onChange={handleChange}
              />

              <Field
                label="Wholesale Price"
                name="wholesalePrice"
                icon={FiDollarSign}
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={form.wholesalePrice}
                onChange={handleChange}
              />

              <Field
                label="Selling Price"
                name="sellingPrice"
                icon={FiDollarSign}
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={form.sellingPrice}
                onChange={handleChange}
              />



               <SelectField
                label="Discount Available"
                name="discountAvailable"
                icon={FiPercent}
                value={form.discountAvailable}
                onChange={handleChange}
                options={[
                  { value: 'Yes', label: 'Yes' },
                  { value: 'No', label: 'No' }
                ]}
              />

            </div>
          </section>

          {/* ========================================== */}
          {/* LOCATION */}
          {/* ========================================== */}

          <section className="mt-2">
            <h4 className="mb-4 border-b border-slate-100 pb-2 text-base font-bold tracking-wide text-black sm:text-lg">
              Location
            </h4>

            <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">
              <Field
                label="Floor / Area"
                name="floor"
                icon={FiMapPin}
                value={form.floor}
                onChange={handleChange}
                maxLength={50}
                placeholder="e.g. 1"
              />

              <Field
                label="Rack"
                name="rack"
                icon={FiPackage}
                value={form.rack}
                onChange={handleChange}
                maxLength={50}
                placeholder="e.g. 3"
              />

              <Field
                label="Shelf / Bin"
                name="shelf"
                icon={FiBox}
                value={form.shelf}
                onChange={handleChange}
                maxLength={50}
                placeholder="e.g. 4"
              />

              <Field
                label="Location Code"
                name="locationCode"
                icon={FiHash}
                value={form.locationCode}
                onChange={handleChange}
                maxLength={50}
                placeholder="Auto-generated"
                disabled
              />
            </div>
          </section>

          {/* ========================================== */}
          {/* STOCK */}
          {/* ========================================== */}

          <section className="mt-2">
            <h4 className="mb-4 border-b border-slate-100 pb-2 text-base font-bold tracking-wide text-black sm:text-lg">
              Stock Levels
            </h4>

            <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 xl:grid-cols-3">

              <Field
                label="Opening Stock"
                name="openingStock"
                icon={FiPackage}
                type="number"
                step="0.001"
                min="0"
                placeholder="0"
                value={form.openingStock}
                onChange={handleChange}
                disabled={!!editingProduct}
              />

              <Field
                label="Minimum Stock Level"
                name="minStockLevel"
                icon={FiAlertTriangle}
                type="number"
                step="0.001"
                min="0"
                placeholder="0"
                value={form.minStockLevel}
                onChange={handleChange}
              />

              <Field
                label="Reorder Level"
                name="reorderLevel"
                icon={FiRefreshCw}
                type="number"
                step="0.001"
                min="0"
                placeholder="0"
                value={form.reorderLevel}
                onChange={handleChange}
              />

              <Field
                label="Maximum Stock Level"
                name="maxStockLevel"
                icon={FiMaximize}
                type="number"
                step="0.001"
                min="0"
                placeholder="0"
                value={form.maxStockLevel}
                onChange={handleChange}
              />

              <Field
                label="Recent Issue Date"
                name="recentIssueDate"
                icon={FiCalendar}
                type="date"
                value={form.recentIssueDate}
                onChange={handleChange}
              />

              {/* STATUS - OPTIONAL */}

              <SelectField
                label="Status"
                name="productStatus"
                icon={FiCheckCircle}
                value={form.productStatus}
                onChange={handleChange}
                options={[
                  {
                    value: 'Active',
                    label: 'Active'
                  },
                  {
                    value: 'Inactive',
                    label: 'Inactive'
                  }
                ]}
              />

            </div>
          </section>

           {/* ========================================== */}
           {/* SPECIFICATIONS (Edit only) */}
           {/* ========================================== */}

          {editingProduct && (
            <section className="mt-2">
              <h4 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-2 text-base font-bold tracking-wide text-black sm:text-lg">
                <FiFileText className="text-amber-500" />
                Specifications
              </h4>

              {specError && (
                <div className="mb-3 animate-shake rounded-[10px] bg-red-50 px-3 py-2 text-xs font-medium text-red-500">
                  {specError}
                </div>
              )}

              {draftError && (
                <div className="mb-3 animate-shake rounded-[10px] bg-red-50 px-3 py-2 text-xs font-medium text-red-500">
                  {draftError}
                </div>
              )}

              {!form.categoryId && (
                <p className="mb-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                  Select a Category above to see its relevant specification fields.
                </p>
              )}

              {form.categoryId && suggestedSpecs.length > 0 && (
                <p className="mb-3 text-xs text-slate-400">
                  Showing {suggestedSpecs.length} specification
                  {suggestedSpecs.length === 1 ? '' : 's'} for the selected category.
                </p>
              )}

              {form.categoryId && suggestedSpecs.length === 0 && specDrafts.length === 0 && (
                <p className="mb-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                  No standard specifications for this category. You can add custom
                  specifications below.
                </p>
              )}

              <div className="space-y-2">
                {specDrafts.map((row) => (
                  <SpecDraftRow
                    key={row.key}
                    row={row}
                    isSaving={draftSavingKey === row.key}
                    onChange={handleDraftChange}
                    onSave={handleSaveDraftRow}
                    onRemove={handleRemoveDraftRow}
                  />
                ))}
              </div>

              {form.categoryId && (
                <button
                  type="button"
                  onClick={handleAddCustomSpecRow}
                  className="mt-3 flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] border-dashed border-amber-300 bg-amber-50/50 px-4 py-2.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-50"
                >
                  + Add Custom Specification
                </button>
              )}

              {/* Legacy list/SpecForm disabled — drafts above replace it. */}
              <div className="hidden">
              {specs.map((spec) => (
                <div key={spec.id} className="mb-2 px-4 py-3">
                  <span>{spec.specName}</span>
                  <span>{spec.specValue}</span>
                  {spec.unitName && <span>({spec.unitName})</span>}
                  {spec.unit && !spec.unitName && <span>({spec.unit})</span>}
                  <button type="button" onClick={() => onSpecEdit(spec)}>Edit</button>
                  <button type="button" onClick={() => onSpecDelete(spec)}>Delete</button>
                </div>
              ))}

              <SpecForm
                onSave={onSpecSave}
                onCancel={onSpecCancel}
                editingSpec={editingSpec}
                suggestedSpecs={[]}
              />
              </div>
            </section>
          )}

          {/* ========================================== */}
          {/* WARRANTY */}
          {/* ========================================== */}

          {editingProduct && (
            <section className="mt-2">
              <h4 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-2 text-base font-bold tracking-wide text-black sm:text-lg">
                <FiShield className="text-amber-500" />
                Warranty
              </h4>

              {warrantyError && (
                <div className="mb-3 animate-shake rounded-[10px] bg-red-50 px-3 py-2 text-xs font-medium text-red-500">
                  {warrantyError}
                </div>
              )}

              <WarrantyForm
                onSave={onWarrantySave}
                onDelete={onWarrantyDelete}
                warranty={warrantyDraft || warranty}
                canDelete={Boolean(editingProduct)}
                onChange={(draft) => setWarrantyDraft(draft)}
              />
            </section>
          )}

           {/* ========================================== */}
           {/* BUTTONS */}
           {/* ========================================== */}

           <div className="sticky bottom-4 -mx-6 mt-6 flex justify-end gap-3 border-t border-slate-100 bg-white/95 px-6 py-4 backdrop-blur-sm">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="flex cursor-pointer items-center gap-2 rounded-xl border-none bg-gradient-to-br from-amber-600 to-orange-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving && (
                <FiLoader className="animate-spin" />
              )}

              {editingProduct
                ? 'Save Changes'
                : 'Save'}
            </button>
          </div>

        </form>
  );

  if (asContent) {
    return formContent;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-4xl animate-slide-fade-in overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ============================================ */}
        {/* HEADER */}
        {/* ============================================ */}

        <div className="mb-6 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-slate-900">
              {editingProduct
                ? 'Edit Product'
                : 'Add New Product'}
            </h3>

            <p className="mt-1 text-xs text-slate-400">
              Only Product Name is required
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <FiX className="text-xl" />
          </button>
        </div>

        {/* ============================================ */}
        {/* ERROR */}
        {/* ============================================ */}

        {formError && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
            <FiAlertTriangle />
            {formError}
          </div>
        )}

        {formContent}
      </div>
    </div>
  );
}

export { Field, SelectField };
