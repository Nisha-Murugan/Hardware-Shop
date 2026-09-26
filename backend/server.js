const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const supplierRoutes = require('./routes/suppliers');
const unitRoutes = require('./routes/units');
const customerRoutes = require('./routes/customers');
const categoryRoutes = require('./routes/categories');
const brandRoutes = require('./routes/brands');
const godownRoutes = require('./routes/godowns');
const branchRoutes = require('./routes/branches');
const purchaseRoutes = require('./routes/purchases');
const saleRoutes = require('./routes/sales');
const quotationRoutes = require('./routes/quotations');
const productRoutes = require('./routes/products');
const gstinRoutes = require('./routes/gstin');
const gstRoutes = require('./routes/gst');
const purchaseOrderRoutes = require('./routes/purchaseOrders');
const purchaseReceiveRoutes = require('./routes/purchaseReceives');
const purchaseInvoiceRoutes = require('./routes/purchaseInvoices');
const supplierPaymentRoutes = require('./routes/supplierPayments');
const purchaseReturnRoutes = require('./routes/purchaseReturns');
const purchaseDashboardRoutes = require('./routes/purchaseDashboard');
const businessSettingsRoutes = require('./routes/businessSettings');
const salesOrderRoutes = require('./routes/salesOrders');
const db = require('./config/db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Uploaded supplier invoice files (PDF / images) served publicly
const uploadsDir = path.join(__dirname, 'uploads');
fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

app.use('/api', authRoutes);
app.use('/api', userRoutes);
app.use('/api', supplierRoutes);
app.use('/api', unitRoutes);
app.use('/api', customerRoutes);
app.use('/api', categoryRoutes);
app.use('/api', brandRoutes);
app.use('/api', godownRoutes);
app.use('/api', branchRoutes);
app.use('/api', purchaseRoutes);
app.use('/api', saleRoutes);
app.use('/api', quotationRoutes);
app.use('/api', productRoutes);
app.use('/api', gstinRoutes);
app.use('/api', gstRoutes);
app.use('/api', purchaseOrderRoutes);
app.use('/api', purchaseReceiveRoutes);
app.use('/api', purchaseInvoiceRoutes);
app.use('/api', supplierPaymentRoutes);
app.use('/api', purchaseReturnRoutes);
app.use('/api', purchaseDashboardRoutes);
app.use('/api', businessSettingsRoutes);
app.use('/api', salesOrderRoutes);

app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

require('./utils/migrateUsers')(db)
  .then(() => require('./utils/migrateQuotations')(db))
  .then(() => require('./utils/migrateBranches')(db))
  .then(() => require('./utils/migrateProducts')(db))
  .then(() => require('./utils/migrateSales')(db))
  .then(() => require('./utils/migrateSalesOrders')(db))
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });
  })
  .catch(async (err) => {
    console.error('Startup migration failed:', err.message);
    process.exitCode = 1;
    await db.end();
  });

// Lightweight auto-migrations for purchase_orders.
// Ignored if a column already exists.
(async () => {
  const alters = [
    ['supplier_invoice_number', `ALTER TABLE purchase_orders ADD COLUMN supplier_invoice_number VARCHAR(100) DEFAULT ''`],
    ['payment_method', `ALTER TABLE purchase_orders ADD COLUMN payment_method VARCHAR(50) DEFAULT ''`],
    ['purchase_receive_items.returned_quantity', `ALTER TABLE purchase_receive_items ADD COLUMN returned_quantity INT NOT NULL DEFAULT 0`],
    ['purchase_returns.source_type', `ALTER TABLE purchase_returns ADD COLUMN source_type ENUM('GRN','PO') NOT NULL DEFAULT 'PO'`],
    ['purchase_returns.source_receive_id', `ALTER TABLE purchase_returns ADD COLUMN source_receive_id INT NULL`],
    ['purchase_return_items.receive_item_id', `ALTER TABLE purchase_return_items ADD COLUMN receive_item_id INT NULL`],
    ['purchase_return_items.po_item_id', `ALTER TABLE purchase_return_items ADD COLUMN po_item_id INT NULL`],
    ['purchase_return_items.tax_percent', `ALTER TABLE purchase_return_items ADD COLUMN tax_percent DECIMAL(5,2) NOT NULL DEFAULT 0`],
  ];
  for (const [name, sql] of alters) {
    try {
      await db.query(sql);
      console.log(`✅ purchase_orders.${name} column ready`);
    } catch (err) {
      if (err.code !== 'ER_DUP_FIELDNAME' && err.errno !== 1060) {
        console.error(`⚠️ ${name} migration warning:`, err.message);
      }
    }
  }
  // Free-text return reason (was ENUM) for existing databases.
  try {
    await db.query(`ALTER TABLE purchase_returns MODIFY COLUMN reason VARCHAR(100) NOT NULL DEFAULT ''`);
    console.log('✅ purchase_returns.reason free-text ready');
  } catch (err) {
    console.error('⚠️ reason migration warning:', err.message);
  }
})();