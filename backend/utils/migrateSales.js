const fs = require('fs');
const path = require('path');

async function ensureColumn(db, table, column, definition) {
  const [columns] = await db.query(`SHOW COLUMNS FROM \`${table}\``);
  if (!columns.some((c) => c.Field === column)) {
    await db.query(`ALTER TABLE \`${table}\` ADD COLUMN ${definition}`);
    console.log(`sale migration: ${table}.${column} added`);
  }
}

async function migrateSales(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS sales (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sale_date DATE NOT NULL,
    customer_name VARCHAR(200) DEFAULT '',
    customer_state VARCHAR(100) DEFAULT '',
    invoice_number VARCHAR(100) DEFAULT '',
    notes TEXT DEFAULT '',
    total_amount DECIMAL(12,2) DEFAULT 0,
    cgst_amount DECIMAL(12,2) DEFAULT 0,
    sgst_amount DECIMAL(12,2) DEFAULT 0,
    igst_amount DECIMAL(12,2) DEFAULT 0,
    tax_amount DECIMAL(12,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await db.query(`CREATE TABLE IF NOT EXISTS sales_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sale_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity DECIMAL(12,2) NOT NULL,
    selling_rate DECIMAL(12,2) NOT NULL,
    discount_percent DECIMAL(5,2) DEFAULT 0,
    tax_percent DECIMAL(5,2) DEFAULT 0,
    cgst_amount DECIMAL(12,2) DEFAULT 0,
    sgst_amount DECIMAL(12,2) DEFAULT 0,
    igst_amount DECIMAL(12,2) DEFAULT 0,
    taxable_amount DECIMAL(12,2) DEFAULT 0,
    FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // POS fields added idempotently for existing databases.
  await ensureColumn(db, 'sales', 'customer_id', '`customer_id` INT NULL DEFAULT NULL');
  await ensureColumn(db, 'sales', 'customer_mobile', '`customer_mobile` VARCHAR(20) DEFAULT \'\'');
  await ensureColumn(db, 'sales', 'salesman_id', '`salesman_id` INT NULL DEFAULT NULL');
  await ensureColumn(db, 'sales', 'subtotal', '`subtotal` DECIMAL(12,2) DEFAULT 0');
  await ensureColumn(db, 'sales', 'discount_amount', '`discount_amount` DECIMAL(12,2) DEFAULT 0');
  await ensureColumn(db, 'sales', 'paid_amount', '`paid_amount` DECIMAL(12,2) DEFAULT 0');
  await ensureColumn(db, 'sales', 'payment_method', '`payment_method` VARCHAR(30) DEFAULT \'Cash\'');
  await ensureColumn(db, 'sales', 'payment_status', '`payment_status` VARCHAR(20) DEFAULT \'Paid\'');
  await ensureColumn(db, 'sales_items', 'amount', '`amount` DECIMAL(12,2) DEFAULT 0');

  // Partial-payment / udhaar ledger (one sale can have many collections).
  await db.query(`CREATE TABLE IF NOT EXISTS sales_payments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    sale_id INT NOT NULL,
    payment_date DATE NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    payment_method VARCHAR(30) DEFAULT 'Cash',
    notes VARCHAR(255) DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Backfill totals for rows created before subtotal/discount columns existed.
  try {
    await db.query(`UPDATE sales s SET s.subtotal = s.total_amount - s.tax_amount
      WHERE (s.subtotal IS NULL OR s.subtotal = 0) AND s.total_amount > 0`);
  } catch { /* best effort */ }
  try {
    await db.query(`UPDATE sales SET payment_status = 'Paid'
      WHERE payment_status IS NULL OR payment_status = ''`);
  } catch { /* best effort */ }
  try {
    await db.query(`UPDATE sales SET paid_amount = total_amount
      WHERE payment_status = 'Paid' AND (paid_amount IS NULL OR paid_amount = 0)`);
  } catch { /* best effort */ }
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
  const db = require('../config/db');
  migrateSales(db)
    .then(() => console.log('Sales tables ready'))
    .catch((err) => { console.error(err.message); process.exitCode = 1; })
    .finally(() => db.end());
}

module.exports = migrateSales;
