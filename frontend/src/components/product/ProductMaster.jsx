import React, { useEffect, useMemo, useState } from 'react';
import { FiPlus, FiEdit2, FiTrash2, FiX, FiLoader, FiSearch, FiEye, FiChevronUp, FiChevronDown } from 'react-icons/fi';
import ProductForm from './ProductForm';
import ProductDetails from './ProductDetails';
import {
  fetchProducts,
  fetchProduct,
  fetchProductSpecifications,
  addProductSpecification,
  updateProductSpecification,
  deleteProductSpecification,
  fetchProductWarranty,
  setProductWarranty,
  deleteProductWarranty,
  createProduct,
  updateProduct,
  deleteProduct
} from './productService';
import { fetchCategories, fetchBrands, fetchUnits, fetchSuppliers } from '../../services/masterService';
import { toast } from '../Toast';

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

// Clickable table header — sorts the product list by the column it belongs to.
function SortableTh({ columnKey, label, sortKey, sortDir, onSort, className = '' }) {
  const active = sortKey === columnKey;
  return (
    <th
      className={`px-4 py-2.5 text-center ${className}`}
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

// Sortable columns of the product table. Key matches the SortableTh columnKey.
const PRODUCT_SORT_COLUMNS = {
  productName: { type: 'text', accessor: (p) => p.productName },
  sku: { type: 'text', accessor: (p) => p.sku },
  productType: { type: 'text', accessor: (p) => p.productType || p.categoryName },
  brandName: { type: 'text', accessor: (p) => p.brandName },
  currentStock: { type: 'number', accessor: (p) => p.currentStock },
  productStatus: { type: 'text', accessor: (p) => p.productStatus }
};

// Converts a product field into a comparable value for the active sort column.
function sortValueOf(column, product) {
  const raw = column.accessor(product);
  if (column.type === 'number') {
    const num = Number(raw);
    return Number.isFinite(num) ? num : 0;
  }
  return String(raw || '').toLowerCase();
}

function ProductMaster() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('list');
  const [selectedProduct, setSelectedProduct] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [units, setUnits] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterStockLevel, setFilterStockLevel] = useState('');
  const [sortKey, setSortKey] = useState('');
  const [sortDir, setSortDir] = useState('asc');

  const [editingSpec, setEditingSpec] = useState(null);
  const [specs, setSpecs] = useState([]);
  const [specError, setSpecError] = useState('');

  const [warranty, setWarranty] = useState(null);
  const [warrantyError, setWarrantyError] = useState('');

  const fetchAll = async () => {
    try {
      const [productsRes, catsRes, brandsRes, unitsRes, suppliersRes] = await Promise.all([
        fetchProducts({ search, categoryId: filterCategory, status: filterStatus }),
        fetchCategories(),
        fetchBrands(),
        fetchUnits(),
        fetchSuppliers()
      ]);
      setProducts(productsRes);
      setCategories(catsRes);
      setBrands(brandsRes);
      setUnits(unitsRes);
      setSuppliers(suppliersRes);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const visibleProducts = useMemo(() => {
    let result = products;

    const q = search.toLowerCase().trim();
    if (q) {
      result = result.filter((p) =>
        (p.productName || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q)
      );
    }

    if (filterCategory) {
      result = result.filter((p) => String(p.categoryId) === String(filterCategory));
    }

    if (filterStatus) {
      result = result.filter((p) => (p.productStatus || '') === filterStatus);
    }

    if (filterStockLevel) {
      result = result.filter((p) => {
        const current = Number(p.currentStock) || 0;
        const min = Number(p.minStockLevel) || 0;
        if (filterStockLevel === 'out') return current <= 0;
        if (filterStockLevel === 'low') return current > 0 && min > 0 && current <= min;
        if (filterStockLevel === 'in') return current > 0 && (min <= 0 || current > min);
        return true;
      });
    }

    const column = PRODUCT_SORT_COLUMNS[sortKey];
    if (!column) return result;

    const dir = sortDir === 'desc' ? -1 : 1;
    return [...result].sort((a, b) => {
      const va = sortValueOf(column, a);
      const vb = sortValueOf(column, b);
      // Products with no value (e.g. never purchased) always sink to the bottom.
      const aEmpty = va === null || va === '';
      const bEmpty = vb === null || vb === '';
      if (aEmpty && bEmpty) return 0;
      if (aEmpty) return 1;
      if (bEmpty) return -1;
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va).localeCompare(String(vb)) * dir;
    });
  }, [products, search, filterCategory, filterStatus, filterStockLevel, sortKey, sortDir]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
      return;
    }
    setSortKey(key);
    setSortDir('asc');
  };

  const clearSort = () => {
    setSortKey('');
    setSortDir('asc');
  };

  const openAddModal = () => {
    setEditingProduct(null);
    setFormError('');
    setSpecs([]);
    setWarranty(null);
    setEditingSpec(null);
    setSpecError('');
    setWarrantyError('');
    setModalOpen(true);
  };

  const openEditModal = async (product) => {
    setEditingProduct(product);
    setFormError('');
    setSpecError('');
    setWarrantyError('');
    setEditingSpec(null);
    setModalOpen(true);

    try {
      const [specsRes, warrantyRes] = await Promise.allSettled([
        fetchProductSpecifications(product.id),
        fetchProductWarranty(product.id)
      ]);
      if (specsRes.status === 'fulfilled') {
        setSpecs(specsRes.value);
      } else {
        setSpecError(specsRes.reason?.response?.data?.message || 'Failed to load specifications');
      }
      if (warrantyRes.status === 'fulfilled') {
        setWarranty(warrantyRes.value);
      } else {
        setWarranty(null);
      }
    } catch {
      setWarranty(null);
    }
  };

  const openDetails = async (product) => {
    try {
      const fullProduct = await fetchProduct(product.id);
      setSelectedProduct(fullProduct);
      setView('details');
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to load product details');
    }
  };

  const backToList = () => {
    setSelectedProduct(null);
    setView('list');
    setNotice('');
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingProduct(null);
    setFormError('');
    setSpecs([]);
    setWarranty(null);
    setEditingSpec(null);
    setSpecError('');
    setWarrantyError('');
  };

  const handleProductSubmit = async (payload) => {
    if (editingProduct) {
      await updateProduct(editingProduct.id, payload);
      setNotice('Product updated successfully');
      toast.success('Product updated successfully');
    } else {
      await createProduct(payload);
      setNotice('Product added successfully');
      toast.success('Product added successfully');
    }
    fetchAll();
    if (selectedProduct && editingProduct && selectedProduct.id === editingProduct.id) {
      try {
        const refreshed = await fetchProduct(editingProduct.id);
        setSelectedProduct(refreshed);
      } catch {
        // Non-blocking: product list already refreshed above.
      }
    }
  };

  const handleSpecSave = async (specData) => {
    const targetId = specData?._specId || specData?.id || (editingSpec ? editingSpec.id : null);
    if (targetId) {
      await updateProductSpecification(editingProduct.id, targetId, specData);
      setNotice('Product specification updated successfully');
      toast.success('Product specification updated successfully');
    } else {
      await addProductSpecification(editingProduct.id, specData);
      setNotice('Product specification added successfully');
      toast.success('Product specification added successfully');
    }
    const updated = await fetchProductSpecifications(editingProduct.id);
    setSpecs(updated);
    setEditingSpec(null);
    // Keep the Details/View page in sync when it is open behind the modal.
    if (selectedProduct && editingProduct && selectedProduct.id === editingProduct.id) {
      try {
        const refreshed = await fetchProduct(editingProduct.id);
        setSelectedProduct(refreshed);
      } catch {
        // Non-blocking: edit-modal list already refreshed above.
      }
    }
  };

  const handleSpecEdit = (spec) => {
    setEditingSpec(spec);
  };

  const handleSpecDelete = async (spec) => {
    if (!window.confirm(`Delete specification "${spec.specName}"?`)) return;
    await deleteProductSpecification(editingProduct.id, spec.id);
    const updated = await fetchProductSpecifications(editingProduct.id);
    setSpecs(updated);
    setNotice('Product specification deleted successfully');
    toast.success('Product specification deleted successfully');
    // Keep the Details/View page in sync when it is open behind the modal.
    if (selectedProduct && editingProduct && selectedProduct.id === editingProduct.id) {
      try {
        const refreshed = await fetchProduct(editingProduct.id);
        setSelectedProduct(refreshed);
      } catch {
        // Non-blocking: edit-modal list already refreshed above.
      }
    }
  };

  const handleWarrantySave = async (warrantyData) => {
    try {
      await setProductWarranty(editingProduct.id, warrantyData);
      const updated = await fetchProductWarranty(editingProduct.id);
      setWarranty(updated);
      setNotice('Product warranty updated successfully');
      toast.success('Product warranty updated successfully');
      setWarrantyError('');
      // Keep the Details/View page in sync when it is open behind the modal.
      if (selectedProduct && editingProduct && selectedProduct.id === editingProduct.id) {
        try {
          const refreshed = await fetchProduct(editingProduct.id);
          setSelectedProduct(refreshed);
        } catch {
          // Non-blocking: warranty state already refreshed above.
        }
      }
    } catch (err) {
      const message = err.response?.data?.message || 'Failed to save warranty';
      setWarrantyError(message);
      setNotice('');
      throw err;
    }
  };

  const handleWarrantyDelete = async () => {
    if (!window.confirm('Remove warranty information?')) return;
    try {
      await deleteProductWarranty(editingProduct.id);
      setWarranty(null);
      setNotice('Product warranty removed successfully');
      toast.success('Product warranty removed successfully');
      setWarrantyError('');
      // Keep the Details/View page in sync when it is open behind the modal.
      if (selectedProduct && editingProduct && selectedProduct.id === editingProduct.id) {
        try {
          const refreshed = await fetchProduct(editingProduct.id);
          setSelectedProduct(refreshed);
        } catch {
          // Non-blocking: warranty state already refreshed above.
        }
      }
    } catch (err) {
      const message = err.response?.data?.message || 'Failed to delete warranty';
      setWarrantyError(message);
      setNotice('');
      throw err;
    }
  };

  const handleDeleteFromDetails = async (product) => {
    if (!window.confirm(`Delete product "${product.productName}"?`)) return;
    try {
      await deleteProduct(product.id);
      setNotice('Product deleted successfully');
      toast.success('Product deleted successfully');
      setSelectedProduct(null);
      setView('list');
      fetchAll();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete product');
    }
  };

  const handleDelete = async (product) => {
    if (!window.confirm(`Delete product "${product.productName}"?`)) return;
    try {
      await deleteProduct(product.id);
      setNotice('Product deleted successfully');
      toast.success('Product deleted successfully');
      fetchAll();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete product';
      setNotice(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="p-6 sm:p-8 space-y-6">
      {view === 'details' && selectedProduct ? (
        <ProductDetails
          product={selectedProduct}
          onBack={backToList}
          onEdit={() => openEditModal(selectedProduct)}
          onDelete={() => handleDeleteFromDetails(selectedProduct)}
        />
      ) : (

        <>
          {notice && (
            <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm text-amber-700">
              <span>{notice}</span>
              <button className="cursor-pointer text-amber-400 transition-colors hover:text-amber-600" onClick={() => setNotice('')}>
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
                placeholder="Search by product name or Part No..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search products"
              />
            </div>
            <select
              className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
            >
              <option value="">All Product Types</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.categoryName}</option>
              ))}
            </select>
            <select
              className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
            <select
              className="cursor-pointer rounded-xl border-[1.5px] border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:ring-4 focus:ring-amber-500/10"
              value={filterStockLevel}
              onChange={(e) => setFilterStockLevel(e.target.value)}
            >
              <option value="">All Stock Levels</option>
              <option value="low">Low Stock</option>
              <option value="in">In Stock</option>
              <option value="out">Out of Stock</option>
            </select>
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
              onClick={openAddModal}
            >
              <FiPlus className="text-base" /> Add Product
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
            {loading ? (
              <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
                <FiLoader className="animate-spin text-xl" /> Loading products...
              </div>
            ) : visibleProducts.length === 0 ? (
              <div className="px-6 py-16 text-center text-slate-500">
                {search.trim() || filterCategory || filterStatus || filterStockLevel ? 'No products match your filters.' : 'No products found. Add your first product!'}
              </div>
            ) : (
              <table className="min-w-[950px] w-full text-center text-sm">
                <thead className="bg-slate-50 text-sm font-semibold capitalize text-black [&>th]:text-center">
<tr>
                      <SortableTh columnKey="productName" label="Product Name" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                      <SortableTh columnKey="sku" label="Part No" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                      <SortableTh columnKey="productType" label="Product Type" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                      <SortableTh columnKey="brandName" label="Brand" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                      <SortableTh columnKey="currentStock" label="Stock" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                      <SortableTh columnKey="productStatus" label="Status" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} />
                      <th className="px-4 py-2.5 text-center">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleProducts.map((product) => (
                    <tr
                      key={product.id}
                      onClick={() => openDetails(product)}
                      className="cursor-pointer transition-colors hover:bg-amber-50/40"
                     >
                      <td className="px-4 py-2 text-center leading-5">
                        <div className="text-black">{product.productName}</div>
                        {product.description && <div className="truncate text-xs text-black">{product.description}</div>}
                      </td>
                      <td className="px-4 py-2 text-center font-mono text-xs leading-5 text-black">{product.sku}</td>
                      <td className="px-4 py-2 text-center leading-5 text-black">{product.productType || product.categoryName || '—'}</td>
                      <td className="px-4 py-2 text-center leading-5 text-black">{product.brandName || '—'}</td>
                      <td className="px-4 py-2 text-center leading-5">
                        {(() => {
                          const current = Number(product.currentStock) || 0;
                          const min = Number(product.minStockLevel) || 0;
                          let color = 'text-black';
                          let label = '';
                          if (current <= 0) { color = 'text-red-500'; label = 'Out of Stock'; }
                          else if (min > 0 && current <= min) { color = 'text-amber-600'; label = 'Low Stock'; }
                          else { label = 'In Stock'; }
                          return (
                            <span className={`font-semibold ${color}`} title={label}>
                              {current.toLocaleString()}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-4 py-2 text-center leading-5">
                        <StatusBadge status={product.productStatus} />
                      </td>
                      <td className="px-4 py-2 leading-5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                            onClick={(e) => { e.stopPropagation(); openDetails(product); }}
                          >
                            <FiEye /> View
                          </button>
                          <button
                            className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                            onClick={(e) => { e.stopPropagation(); openEditModal(product); }}
                          >
                            <FiEdit2 /> Edit
                          </button>
                          <button
                            className="flex cursor-pointer items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100"
                            onClick={(e) => { e.stopPropagation(); handleDelete(product); }}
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
              <h3 className="text-xl font-extrabold tracking-tight text-orange-600">{editingProduct ? 'Edit Product' : 'Add New Product'}</h3>
              <button className="cursor-pointer text-slate-400 transition-colors hover:text-slate-600" onClick={closeModal}>
                <FiX className="text-xl" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {formError && (
              <div className="mb-4 animate-shake rounded-[10px] bg-red-50 px-4 py-3 text-sm font-medium text-red-500">
                {formError}
              </div>
            )}

              <ProductForm
                isOpen={true}
                onClose={closeModal}
                onSubmit={handleProductSubmit}
                editingProduct={editingProduct}
                categories={categories}
                brands={brands}
                setBrands={setBrands}
                units={units}
                suppliers={suppliers}
                specs={specs}
                editingSpec={editingSpec}
                specError={specError}
                warranty={warranty}
                warrantyError={warrantyError}
                onSpecSave={handleSpecSave}
                onSpecEdit={handleSpecEdit}
                onSpecDelete={handleSpecDelete}
                onSpecCancel={() => setEditingSpec(null)}
                onWarrantySave={handleWarrantySave}
                onWarrantyDelete={handleWarrantyDelete}
                asContent
              />
            </div>
           </div>
         </div>
       )}
     </div>
   );
 }

export default ProductMaster;
