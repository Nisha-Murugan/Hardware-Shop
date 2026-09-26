import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  FiUsers,
  FiTruck,
  FiChevronDown,
  FiChevronRight,
  FiLogOut,
  FiGrid,
  FiLayers,
  FiPackage,
  FiShoppingCart,
  FiDollarSign,
  FiUser,
  FiTag,
  FiFolder,
  FiMapPin,
  FiPercent,
  FiFileText,
  FiSend,
  FiClipboard,
} from 'react-icons/fi';
import { ROLE_BADGE_STYLES, ROLE_LABELS, ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, role, logout, hasRole } = useAuth();
  const userUsername = user?.username || user?.name || '';
  const roleLabel = role ? ROLE_LABELS[role] || role : '';
  const roleBadgeStyle = role ? ROLE_BADGE_STYLES[role] || 'bg-slate-100 text-slate-600' : '';
  const canAccessMasters = hasRole(ROLES.OWNER, ROLES.ADMIN);

  const isMasterActive = ['/users', '/suppliers', '/branches', '/units', '/categories', '/customers', '/products', '/gst'].includes(location.pathname) || location.pathname.startsWith('/products/');
  const isInwardActive = location.pathname.startsWith('/purchases') || location.pathname.startsWith('/inward');
  const isOutwardActive = location.pathname.startsWith('/quotations') || location.pathname.startsWith('/sales');

  const [masterOpen, setMasterOpen] = useState(isMasterActive);
  const [inwardOpen, setInwardOpen] = useState(isInwardActive);
  const [outwardOpen, setOutwardOpen] = useState(true);

  useEffect(() => {
    if (isInwardActive) setInwardOpen(true);
    if (isOutwardActive) setOutwardOpen(true);
    if (isMasterActive) setMasterOpen(true);
  }, [isInwardActive, isOutwardActive, isMasterActive]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleNavigate = (path) => {
    navigate(path);
  };

  const getPageTitle = () => {
    if (location.pathname.startsWith('/products/')) {
      return 'Product Details';
    }
    if (location.pathname.startsWith('/purchases/returns/new')) {
      return 'New Purchase Return';
    }
    if (location.pathname.startsWith('/purchases/returns/')) {
      return 'Purchase Return Details';
    }
    if (location.pathname.startsWith('/purchases/orders/')) {
      return 'Purchase Details';
    }
    if (location.pathname.startsWith('/inward/purchase-orders/new')) {
      return 'New Purchase Order';
    }
    if (location.pathname.startsWith('/inward/purchase-orders/') && location.pathname.endsWith('/edit')) {
      return 'Edit Purchase Order';
    }
    if (location.pathname.startsWith('/inward/purchase-orders/')) {
      return 'Purchase Order Details';
    }
    if (location.pathname.startsWith('/quotations/new')) {
      return 'New Quotation';
    }
    if (location.pathname.startsWith('/quotations/') && location.pathname.endsWith('/edit')) {
      return 'Edit Quotation';
    }
    if (location.pathname.startsWith('/quotations/')) {
      return 'Quotation Details';
    }
    if (location.pathname.startsWith('/sales-orders/new')) {
      return 'New Sales Order';
    }
    if (location.pathname.startsWith('/sales-orders/') && location.pathname.endsWith('/edit')) {
      return 'Edit Sales Order';
    }
    if (location.pathname.startsWith('/sales-orders/')) {
      return 'Sales Order Details';
    }
    if (location.pathname.startsWith('/sales/new')) {
      return 'New Counter Bill';
    }
    if (location.pathname.startsWith('/sales/')) {
      return 'Sale Invoice';
    }
    switch (location.pathname) {
      case '/dashboard':
        return 'Dashboard';
      case '/users':
        return 'Users';
      case '/suppliers':
        return 'Suppliers';
      case '/branches':
        return 'Branches';
      case '/units':
        return 'Units';
      case '/categories':
        return 'Categories';
      case '/customers':
        return 'Customers';
      case '/products':
        return 'Products';
      case '/gst':
        return 'GST';
      case '/purchases':
      case '/purchases/dashboard':
      case '/purchases/orders':
        return 'Purchase';
      case '/purchases/new-order':
        return 'New Purchase';
      case '/purchases/history':
        return 'Purchase History';
      case '/purchases/returns':
        return 'Purchase Returns';
      case '/purchases/payments':
        return 'Supplier Payments';
      case '/inward/purchase-orders':
      case '/inward/purchase-orders/new':
        return 'Purchase Orders';
      case '/quotations':
        return 'Quotations';
      case '/quotations/new':
        return 'New Quotation';
      case '/sales-orders':
        return 'Sales Orders';
      case '/sales':
        return 'Sales';
      default:
        return 'Dashboard';
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-amber-50 font-sans">
      {/* Sidebar */}
      <aside className="flex w-64 shrink-0 flex-col bg-gradient-to-br from-amber-600 to-orange-600 p-4">
        <div className="px-2 py-5">
          <h2 className="text-2xl font-bold text-white">
            <span className="text-amber-100">Admin</span>
          </h2>
        </div>

        <nav className="no-scrollbar mt-2 flex flex-1 flex-col gap-1 overflow-y-auto">
          {/* Main Dashboard Link */}
          <div
            className={`flex cursor-pointer items-center justify-between rounded-[10px] px-4 py-3 text-sm font-medium transition-colors duration-200 ${
              location.pathname === '/dashboard'
                ? 'bg-amber-50 text-slate-800'
                : 'text-amber-100 hover:bg-white/15 hover:text-white'
            }`}
            onClick={() => handleNavigate('/dashboard')}
          >
            <div className="flex items-center gap-3">
              <FiGrid className="text-lg" /> Dashboard
            </div>
          </div>

          {/* Master Accordion Menu */}
          {canAccessMasters && (
            <div className="flex flex-col">
              <div
                className={`flex cursor-pointer items-center justify-between rounded-[10px] px-4 py-3 text-sm font-medium transition-colors duration-200 ${
                  isMasterActive
                    ? 'bg-amber-50 text-slate-800'
                    : masterOpen
                      ? 'text-white hover:bg-white/15 hover:text-white'
                      : 'text-amber-100 hover:bg-white/15 hover:text-white'
                }`}
                onClick={() => setMasterOpen(!masterOpen)}
              >
                <div className="flex items-center gap-3">
                  <FiLayers className="text-lg" /> Master
                </div>
                {masterOpen ? <FiChevronDown /> : <FiChevronRight />}
              </div>

              {/* Nested Submenu Items */}
              {masterOpen && (
                <div className="ml-4 mt-1.5 flex flex-col gap-1 border-l-2 border-white/25 pl-3">
                  <div
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                      location.pathname === '/users'
                        ? 'bg-amber-50 text-slate-800'
                        : 'text-amber-100 hover:bg-white/15 hover:text-white'
                    }`}
                    onClick={() => handleNavigate('/users')}
                  >
                    <FiUsers className="text-base" /> Users
                  </div>

                  <div
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                      location.pathname === '/suppliers'
                        ? 'bg-amber-50 text-slate-800'
                        : 'text-amber-100 hover:bg-white/15 hover:text-white'
                    }`}
                    onClick={() => handleNavigate('/suppliers')}
                  >
                    <FiTruck className="text-base" /> Suppliers
                  </div>

                  <div
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                      location.pathname === '/branches'
                        ? 'bg-amber-50 text-slate-800'
                        : 'text-amber-100 hover:bg-white/15 hover:text-white'
                    }`}
                    onClick={() => handleNavigate('/branches')}
                  >
                    <FiMapPin className="text-base" /> Branches
                  </div>

                  <div
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                      location.pathname === '/units'
                        ? 'bg-amber-50 text-slate-800'
                        : 'text-amber-100 hover:bg-white/15 hover:text-white'
                    }`}
                    onClick={() => handleNavigate('/units')}
                  >
                    <FiTag className="text-base" /> Units
                  </div>

                  <div
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                      location.pathname === '/categories'
                        ? 'bg-amber-50 text-slate-800'
                        : 'text-amber-100 hover:bg-white/15 hover:text-white'
                    }`}
                    onClick={() => handleNavigate('/categories')}
                  >
                    <FiFolder className="text-base" /> Categories
                  </div>

                  <div
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                      location.pathname === '/products'
                        ? 'bg-amber-50 text-slate-800'
                        : 'text-amber-100 hover:bg-white/15 hover:text-white'
                    }`}
                    onClick={() => handleNavigate('/products')}
                  >
                    <FiPackage className="text-base" /> Products
                  </div>

                  <div
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                      location.pathname === '/customers'
                        ? 'bg-amber-50 text-slate-800'
                        : 'text-amber-100 hover:bg-white/15 hover:text-white'
                    }`}
                    onClick={() => handleNavigate('/customers')}
                  >
                    <FiUser className="text-base" /> Customers
                  </div>

                  <div
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                      location.pathname === '/gst'
                        ? 'bg-amber-50 text-slate-800'
                        : 'text-amber-100 hover:bg-white/15 hover:text-white'
                    }`}
                    onClick={() => handleNavigate('/gst')}
                  >
                    <FiPercent className="text-base" /> GST
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Inward Accordion Menu */}
          <div className="flex flex-col">
            <div
              className={`flex cursor-pointer items-center justify-between rounded-[10px] px-4 py-3 text-sm font-medium transition-colors duration-200 ${
                isInwardActive
                  ? 'bg-amber-50 text-slate-800'
                  : inwardOpen
                    ? 'text-white hover:bg-white/15 hover:text-white'
                    : 'text-amber-100 hover:bg-white/15 hover:text-white'
              }`}
              onClick={() => setInwardOpen(!inwardOpen)}
            >
              <div className="flex items-center gap-3">
                <FiShoppingCart className="text-lg" /> Inward
              </div>
              {inwardOpen ? <FiChevronDown /> : <FiChevronRight />}
            </div>

            {/* Nested Submenu Items */}
            {inwardOpen && (
              <div className="ml-4 mt-1.5 flex flex-col gap-1 border-l-2 border-white/25 pl-3">
                {/* Inward > Purchase Order module (new standalone screens) */}
                <div
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                    location.pathname.startsWith('/inward/purchase-orders')
                      ? 'bg-amber-50 text-slate-800'
                      : 'text-amber-100 hover:bg-white/15 hover:text-white'
                  }`}
                  onClick={() => handleNavigate('/inward/purchase-orders')}
                >
                  <FiFileText className="text-base" /> Purchase Orders
                </div>
                <div
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                    location.pathname.startsWith('/purchases') && !location.pathname.startsWith('/purchases/returns')
                      ? 'bg-amber-50 text-slate-800'
                      : 'text-amber-100 hover:bg-white/15 hover:text-white'
                  }`}
                  onClick={() => handleNavigate('/purchases/orders')}
                >
                  <FiShoppingCart className="text-base" /> Purchase
                </div>
                <div
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                    location.pathname.startsWith('/purchases/returns')
                      ? 'bg-amber-50 text-slate-800'
                      : 'text-amber-100 hover:bg-white/15 hover:text-white'
                  }`}
                  onClick={() => handleNavigate('/purchases/returns')}
                >
                  <FiPackage className="text-base" /> Purchase Returns
                </div>
              </div>
            )}
          </div>

          {/* Outward Accordion Menu */}
          <div className="flex flex-col">
            <div
              className={`flex cursor-pointer items-center justify-between rounded-[10px] px-4 py-3 text-sm font-medium transition-colors duration-200 ${
                isOutwardActive
                  ? 'bg-amber-50 text-slate-800'
                  : outwardOpen
                    ? 'text-white hover:bg-white/15 hover:text-white'
                    : 'text-amber-100 hover:bg-white/15 hover:text-white'
              }`}
              onClick={() => setOutwardOpen(!outwardOpen)}
            >
              <div className="flex items-center gap-3">
                <FiSend className="text-lg" /> Outward
              </div>
              {outwardOpen ? <FiChevronDown /> : <FiChevronRight />}
            </div>

            {/* Nested Submenu Items */}
            {outwardOpen && (
              <div className="ml-4 mt-1.5 flex flex-col gap-1 border-l-2 border-white/25 pl-3">
                <div
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                    location.pathname.startsWith('/quotations')
                      ? 'bg-amber-50 text-slate-800'
                      : 'text-amber-100 hover:bg-white/15 hover:text-white'
                  }`}
                  onClick={() => handleNavigate('/quotations')}
                >
                  <FiFileText className="text-base" /> Quotation
                </div>

                <div
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                    location.pathname === '/sales-orders' || location.pathname.startsWith('/sales-orders/')
                      ? 'bg-amber-50 text-slate-800'
                      : 'text-amber-100 hover:bg-white/15 hover:text-white'
                  }`}
                  onClick={() => handleNavigate('/sales-orders')}
                >
                  <FiClipboard className="text-base" /> Sales Order
                </div>

                <div
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm transition-colors duration-200 ${
                    location.pathname === '/sales' || location.pathname.startsWith('/sales/')
                      ? 'bg-amber-50 text-slate-800'
                      : 'text-amber-100 hover:bg-white/15 hover:text-white'
                  }`}
                  onClick={() => handleNavigate('/sales')}
                >
                  <FiDollarSign className="text-base" /> Sales
                </div>
              </div>
            )}
          </div>
        </nav>
      </aside>

      {/* Main View Area (Header + Content) */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex shrink-0 items-center justify-between border-b border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 px-8 py-4">
          <div>
            <h1 className="text-3xl font-bold text-black">{getPageTitle()}</h1>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-3 sm:flex">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-600">
                {userUsername ? userUsername.charAt(0).toUpperCase() : 'A'}
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-slate-600">{userUsername || 'Admin'}</span>
                {roleLabel && (
                  <span
                    className={`mt-0.5 inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${roleBadgeStyle}`}
                  >
                    {roleLabel}
                  </span>
                )}
              </div>
            </div>

            <button
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-500 transition-all duration-200 hover:bg-red-500 hover:text-white hover:shadow-md"
              onClick={handleLogout}
            >
              <FiLogOut /> Logout
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-amber-50 p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
