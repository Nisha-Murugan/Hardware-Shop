import React, { useEffect, useMemo, useState } from 'react';
import { FiPlus, FiEdit2, FiTrash2, FiX, FiLoader, FiSearch } from 'react-icons/fi';
import { api } from '../services/api';
import { toast } from './Toast';

const API_URL = '/categories';

function CategoryMaster() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [form, setForm] = useState({ categoryName: '', categoryCode: '' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  // Mirror inline notice as a toaster popup.
  useEffect(() => {
    if (!notice) return;
    if (/^(Failed|Error|Something)/i.test(notice)) toast.error(notice);
    else toast.success(notice);
  }, [notice]);

  const fetchCategories = async () => {
    try {
      const response = await api.get(API_URL);
      setCategories(response.data);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to fetch categories');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // oxlint-disable-next-line -- fetch on mount; setStates run async after the API resolves
    fetchCategories();
  }, []);

  const filteredCategories = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return categories;
    return categories.filter(
      (category) =>
        (category.categoryName || '').toLowerCase().includes(q) ||
        (category.categoryCode || '').toLowerCase().includes(q)
    );
  }, [categories, search]);

  const openAddModal = () => {
    setEditingCategory(null);
    setForm({ categoryName: '', categoryCode: '' });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (category) => {
    setEditingCategory(category);
    setForm({ categoryName: category.categoryName || '', categoryCode: category.categoryCode || '' });
    setFormError('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingCategory(null);
    setFormError('');
  };

  const handleChange = (e) => {
    let value = e.target.value;
    if (e.target.name === 'categoryName' || e.target.name === 'categoryCode') {
      value = e.target.value.replace(/\s+/g, '');
    }
    setForm({ ...form, [e.target.name]: value });
  };

  const handleKeyDown = (e) => {
    if ((e.target.name === 'categoryName' || e.target.name === 'categoryCode') && e.key === ' ') {
      e.preventDefault();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.categoryName) {
      setFormError('Category name is required');
      return;
    }
    if (!form.categoryCode) {
      setFormError('Category code is required');
      return;
    }
    setFormError('');
    setSaving(true);

    try {
      if (editingCategory) {
        await api.put(`/categories/${editingCategory.id}`, form);
        setNotice('Category updated successfully');
      } else {
        await api.post(API_URL, form);
        setNotice('Category added successfully');
      }
      closeModal();
      fetchCategories();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (category) => {
    if (!window.confirm(`Delete category "${category.categoryName}"?`)) return;

    try {
      await api.delete(`${API_URL}/${category.id}`);
      setNotice('Category deleted successfully');
      fetchCategories();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete category');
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
            placeholder="Search categories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search categories"
          />
        </div>

        <button
          className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
          onClick={openAddModal}
        >
          <FiPlus className="text-base" /> Add Category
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

      {/* Categories Table */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <FiLoader className="animate-spin text-xl" /> Loading categories...
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="px-6 py-16 text-center text-slate-500">
            {search.trim() ? 'No categories match your search.' : 'No categories found. Add your first category!'}
          </div>
        ) : (
          <table className="w-full text-center text-sm">
            <thead className="bg-slate-50 text-sm font-semibold text-black [&>th]:text-center">
              <tr>
                <th className="px-4 py-2.5 text-center">ID</th>
                <th className="px-4 py-2.5 text-center">Category Name</th>
                <th className="px-4 py-2.5 text-center">Category Code</th>
                <th className="px-4 py-2.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCategories.map((category) => (
                <tr key={category.id} className="transition-colors hover:bg-amber-50/40">
                  <td className="px-4 py-2 text-center font-medium leading-5 text-black">{category.id}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{category.categoryName}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{category.categoryCode}</td>
                  <td className="px-4 py-2 leading-5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                        onClick={() => openEditModal(category)}
                      >
                        <FiEdit2 /> Edit
                      </button>
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100"
                        onClick={() => handleDelete(category)}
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
              <h3 className="text-xl font-bold text-slate-900">{editingCategory ? 'Edit Category' : 'Add New Category'}</h3>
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
                <label className="mb-2 block text-[13px] font-semibold text-slate-700">Category Name</label>
                <input
                  type="text"
                  name="categoryName"
                  className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 px-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10"
                  placeholder=""
                  value={form.categoryName}
                  onChange={handleChange}
                  onKeyDown={handleKeyDown}
                />
              </div>

              <div className="mb-[18px]">
                <label className="mb-2 block text-[13px] font-semibold text-slate-700">Category Code</label>
                <input
                  type="text"
                  name="categoryCode"
                  className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 px-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10"
                  placeholder=""
                  value={form.categoryCode}
                  onChange={handleChange}
                  onKeyDown={handleKeyDown}
                />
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
                  {editingCategory ? 'Save Changes' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default CategoryMaster;
