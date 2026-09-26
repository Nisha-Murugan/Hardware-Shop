import React, { useEffect, useState } from 'react';
import { toast } from './Toast';
import { api } from '../services/api';
import {
  FiPlus,
  FiSearch,
  FiEdit2,
  FiTrash2,
  FiX,
  FiLoader,
  FiUser,
  FiLock,
  FiShield,
  FiChevronDown,
  FiEye,
  FiEyeOff
} from 'react-icons/fi';
import { ALL_ROLES, DEFAULT_ROLE, ROLE_LABELS, ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';

function UserMaster() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState({ username: '', password: '', role: DEFAULT_ROLE });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Mirror inline notice as a toaster popup.
  useEffect(() => {
    if (!notice) return;
    if (/^(Failed|Error|Something)/i.test(notice)) toast.error(notice);
    else toast.success(notice);
  }, [notice]);
  
  const { hasRole } = useAuth();
  const isOwner = hasRole(ROLES.OWNER);
  const normalizedSearch = search.trim().toLowerCase();
  const filteredUsers = users.filter((user) => {
    if (!normalizedSearch) return true;
    return [user.id, user.username, user.name, user.role, ROLE_LABELS[user.role]]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(normalizedSearch));
  });

  const fetchUsers = async () => {
    try {
      const response = await api.get('/users');
      setUsers(response.data);
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const openAddModal = () => {
    setEditingUser(null);
    setForm({ username: '', password: '', role: DEFAULT_ROLE });
    setFormError('');
    setShowPassword(false);
    setModalOpen(true);
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setForm({ username: user.username || user.name || '', password: '', role: user.role || DEFAULT_ROLE });
    setFormError('');
    setShowPassword(false);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingUser(null);
    setShowPassword(false);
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
      if (editingUser) {
        await api.put(`/users/${editingUser.id}`, {
          username: form.username,
          role: form.role,
          // Blank password means "keep the current password".
          ...(form.password ? { password: form.password } : {})
        });
        setNotice('User updated successfully');
      } else {
        await api.post('/users', form);
        setNotice('User added successfully');
      }
      closeModal();
      fetchUsers();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Delete user "${user.username || user.name || user.id}"?`)) return;

    try {
      await api.delete(`/users/${user.id}`);
      setNotice('User deleted successfully');
      fetchUsers();
    } catch (err) {
      setNotice(err.response?.data?.message || 'Failed to delete user');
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
            placeholder="Search by username, role, or ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search users"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="cursor-pointer text-slate-400 hover:text-slate-600"
              aria-label="Clear user search"
            >
              <FiX className="text-sm" />
            </button>
          )}
        </div>

        {isOwner ? (
          <button
            className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(217,119,6,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-700 hover:shadow-[0_8px_22px_rgba(217,119,6,0.4)]"
            onClick={openAddModal}
          >
            <FiPlus className="text-base" /> Add User
          </button>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-2 rounded-xl border-[1.5px] border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-400">
            <FiLock className="text-base" /> Only the Managing Director can add users
          </span>
        )}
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

      {/* Users Table */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-slate-500">
            <FiLoader className="animate-spin text-xl" /> Loading users...
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="px-6 py-10 text-center text-slate-500">
            {normalizedSearch ? `No users match "${search}".` : 'No users found. Add your first user!'}
          </div>
        ) : (
          <table className="w-full table-fixed text-center text-sm">
            <colgroup>
              <col className="w-1/4" />
              <col className="w-1/4" />
              <col className="w-1/4" />
              <col className="w-1/4" />
            </colgroup>
            <thead className="bg-slate-50 text-base font-bold capitalize text-black [&>th]:text-center">
              <tr>
                <th className="px-4 py-2.5 text-center">ID</th>
                <th className="px-4 py-2.5 text-center">Username</th>
                <th className="px-4 py-2.5 text-center">Role</th>
                <th className="px-4 py-2.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="transition-colors hover:bg-slate-50">
                  <td className="px-4 py-2 text-center font-medium leading-5 text-black">{user.id}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">{user.username || user.name || '—'}</td>
                  <td className="px-4 py-2 text-center leading-5 text-black">
                    {ROLE_LABELS[user.role] || user.role || '—'}
                  </td>
                  <td className="px-4 py-2 leading-5">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 transition-colors hover:bg-amber-100"
                        onClick={() => openEditModal(user)}
                      >
                        <FiEdit2 /> Edit
                      </button>
                      <button
                        className="flex cursor-pointer items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-500 transition-colors hover:bg-red-100"
                        onClick={() => handleDelete(user)}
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
                {editingUser ? 'Edit User' : 'Add New User'}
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

              <form onSubmit={handleSubmit} className="flex flex-col justify-between h-full">
                {/* 2 Fields Per Row Grid Layout */}
                <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                  
                  {/* Username (login id) */}
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700 sm:text-base">
                      Username <span className="text-red-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <FiUser className="pointer-events-none absolute left-3.5 text-slate-400" />
                      <input
                        type="text"
                        name="username"
                        required
                        autoComplete="off"
                        className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 placeholder:text-slate-400"
                        placeholder="Enter username"
                        value={form.username}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  {/* Role */}
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700 sm:text-base">
                      Role <span className="text-red-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <FiShield className="pointer-events-none absolute left-3.5 text-slate-400" />
                      <select
                        name="role"
                        value={form.role}
                        onChange={handleChange}
                        required
                        className="w-full cursor-pointer appearance-none rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 pl-10 pr-10 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10"
                      >
                        {ALL_ROLES.map((role) => (
                          <option key={role} value={role}>
                            {ROLE_LABELS[role]}
                          </option>
                        ))}
                      </select>
                      <FiChevronDown className="pointer-events-none absolute right-4 text-slate-400" />
                    </div>
                  </div>

                  {/* Password — required when adding, optional when editing */}
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700 sm:text-base">
                      {editingUser ? 'New Password' : 'Password'}{' '}
                      {!editingUser && <span className="text-red-500">*</span>}
                    </label>
                    <div className="relative flex items-center">
                      <FiLock className="pointer-events-none absolute left-3.5 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        name="password"
                        required={!editingUser}
                        autoComplete="new-password"
                        className="w-full rounded-xl border-[1.5px] border-slate-200 bg-slate-50 py-3 pl-10 pr-12 text-sm text-slate-900 outline-none transition-all duration-300 focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/10 placeholder:text-slate-400"
                        placeholder={editingUser ? 'Leave blank to keep current' : '••••••••'}
                        value={form.password}
                        onChange={handleChange}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-4 cursor-pointer text-slate-400 transition-colors hover:text-slate-600"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <FiEyeOff className="h-5 w-5" /> : <FiEye className="h-5 w-5" />}
                      </button>
                    </div>
                    {editingUser && (
                      <p className="mt-1.5 text-xs text-slate-400">
                        Leave blank to keep the current password.
                      </p>
                    )}
                  </div>

                </div>

                {/* Bottom Action Buttons */}
                <div className="sticky bottom-0 mt-8 -mx-6 flex justify-end gap-3 border-t border-slate-100 bg-white/95 px-6 py-4 backdrop-blur-sm">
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
                    Save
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

export default UserMaster;