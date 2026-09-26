// ============================================================================
// AppRoutes — centralized route definitions
// ----------------------------------------------------------------------------
// Every route in the app lives here. Protected routes are wrapped in
// <ProtectedRoute> (authentication) and optionally <RoleGuard> (authorization).
// The Layout component provides the shared Sidebar and Header for all authenticated pages.
// ============================================================================
import { Navigate, Route, Routes } from 'react-router-dom';
import { ALL_ROLES, ROLES } from '../config/roles';
import Dashboard from '../pages/Dashboard';
import Login from '../pages/Login';
import ProtectedRoute from './ProtectedRoute';
import RoleGuard from './RoleGuard';
import UserMaster from '../components/UserMaster';
import SupplierMaster from '../components/SupplierMaster';
import UnitMaster from '../components/UnitMaster';
import Layout from '../components/Layout';
import CustomerMaster from '../components/CustomerMaster';
import CategoryMaster from '../components/CategoryMaster';
import BranchMaster from '../components/BranchMaster';
import ProductMaster from '../components/product/ProductMaster';
import GstMaster from '../components/GstMaster';
import { PurchaseOrderList, PurchaseDetails, PurchaseHistory, PurchaseReturnList, PurchaseReturnNew, PurchaseReturnDetails, PaymentList } from '../components/purchase/Purchase';
import PurchaseOrderWizard from '../components/purchase/PurchaseOrderWizard';
// Inward > Purchase Order module (new, standalone — old purchase module untouched)
import {
  PurchaseOrderList as InwardPurchaseOrderList,
  PurchaseOrderForm as InwardPurchaseOrderForm,
  PurchaseOrderDetails as InwardPurchaseOrderDetails,
} from '../components/inward/purchase-order';
import { QuotationsList, NewQuotation, QuotationDetails } from '../components/quotations';
import { SalesList, POSBilling, SaleDetails } from '../components/sales';
// Outward > Sales Order module (new, standalone — own folder)
import SalesOrdersPage from '../components/salesOrders/salesOrderPage';

export default function AppRoutes() {
  const masterRoles = [ROLES.OWNER, ROLES.ADMIN];

  return (
    <Routes>
      {/* Public route */}
      <Route path="/login" element={<Login />} />

      {/* Root redirect */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* Protected area with shared Layout — all authenticated routes nested here */}
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        {/* Dashboard — all four roles */}
        <Route
          path="/dashboard"
          element={
            <RoleGuard allowedRoles={ALL_ROLES}>
              <Dashboard />
            </RoleGuard>
          }
        />

        {/* Masters — only OWNER and ADMIN */}
        <Route
          path="/users"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <UserMaster />
            </RoleGuard>
          }
        />
        <Route
          path="/suppliers"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <SupplierMaster />
            </RoleGuard>
          }
        />
        <Route
          path="/units"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <UnitMaster />
            </RoleGuard>
          }
        />
        <Route
          path="/categories"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <CategoryMaster />
            </RoleGuard>
          }
        />
        <Route
          path="/branches"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <BranchMaster />
            </RoleGuard>
          }
        />
        <Route
          path="/customers"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <CustomerMaster />
            </RoleGuard>
          }
        />
        <Route
          path="/products"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <ProductMaster />
            </RoleGuard>
          }
        />
        <Route
          path="/gst"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <GstMaster />
            </RoleGuard>
          }
        />

        {/* Purchase Module — only OWNER and ADMIN */}
        <Route
          path="/purchases/dashboard"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <Navigate to="/purchases/orders" replace />
            </RoleGuard>
          }
        />
        <Route
          path="/purchases/orders"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <PurchaseOrderList />
            </RoleGuard>
          }
        />
        <Route
          path="/purchases/new-order"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <PurchaseOrderWizard />
            </RoleGuard>
          }
        />
        <Route
          path="/purchases/orders/:id"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <PurchaseDetails />
            </RoleGuard>
          }
        />
        <Route
          path="/purchases/history"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <PurchaseHistory />
            </RoleGuard>
          }
        />
        <Route
          path="/purchases/returns/new"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <PurchaseReturnNew />
            </RoleGuard>
          }
        />
        <Route
          path="/purchases/returns/:id"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <PurchaseReturnDetails />
            </RoleGuard>
          }
        />
        <Route
          path="/purchases/returns"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <PurchaseReturnList />
            </RoleGuard>
          }
        />
        <Route
          path="/purchases/payments"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <PaymentList />
            </RoleGuard>
          }
        />

        {/* Inward > Purchase Order module — new standalone screens (own folder) */}
        <Route
          path="/inward/purchase-orders"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <InwardPurchaseOrderList />
            </RoleGuard>
          }
        />
        <Route
          path="/inward/purchase-orders/new"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <InwardPurchaseOrderForm mode="new" />
            </RoleGuard>
          }
        />
        <Route
          path="/inward/purchase-orders/:id"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <InwardPurchaseOrderDetails />
            </RoleGuard>
          }
        />
        <Route
          path="/inward/purchase-orders/:id/edit"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <InwardPurchaseOrderForm mode="edit" />
            </RoleGuard>
          }
        />

        {/* Existing quotation screens */}
        <Route path="/quotations" element={<RoleGuard allowedRoles={masterRoles}><QuotationsList /></RoleGuard>} />
        <Route path="/quotations/new" element={<RoleGuard allowedRoles={masterRoles}><NewQuotation /></RoleGuard>} />
        <Route path="/quotations/:id" element={<RoleGuard allowedRoles={masterRoles}><QuotationDetails /></RoleGuard>} />
        <Route path="/quotations/:id/edit" element={<RoleGuard allowedRoles={masterRoles}><NewQuotation /></RoleGuard>} />

        {/* Outward > Sales Order module — new standalone screens (own folder).
            One page component dispatches list / new / details / edit by path. */}
        <Route
          path="/sales-orders"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <SalesOrdersPage />
            </RoleGuard>
          }
        />
        <Route
          path="/sales-orders/new"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <SalesOrdersPage />
            </RoleGuard>
          }
        />
        <Route
          path="/sales-orders/:id"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <SalesOrdersPage />
            </RoleGuard>
          }
        />
        <Route
          path="/sales-orders/:id/edit"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <SalesOrdersPage />
            </RoleGuard>
          }
        />

        {/* Legacy routes */}
        <Route
          path="/purchases"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <Navigate to="/purchases/orders" replace />
            </RoleGuard>
          }
        />
        {/* Sales / POS — billing counter. Salesmen bill here daily, owners/admins manage. */}
        <Route
          path="/sales"
          element={
            <RoleGuard allowedRoles={[ROLES.OWNER, ROLES.ADMIN, ROLES.SALESMAN]}>
              <SalesList />
            </RoleGuard>
          }
        />
        <Route
          path="/sales/new"
          element={
            <RoleGuard allowedRoles={[ROLES.OWNER, ROLES.ADMIN, ROLES.SALESMAN]}>
              <POSBilling />
            </RoleGuard>
          }
        />
        <Route
          path="/sales/:id"
          element={
            <RoleGuard allowedRoles={[ROLES.OWNER, ROLES.ADMIN, ROLES.SALESMAN]}>
              <SaleDetails />
            </RoleGuard>
          }
        />
        <Route
          path="/reports"
          element={
            <RoleGuard allowedRoles={masterRoles}>
              <div className="p-6">Reports Page - Coming Soon</div>
            </RoleGuard>
          }
        />
      </Route>

      {/* Unknown paths */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
