const path = require('path');

// Add product fields used by the Product Master without changing existing rows.
async function migrateProducts(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_name VARCHAR(200) NOT NULL,
    sku VARCHAR(100) NOT NULL UNIQUE,
    category_id INT DEFAULT NULL,
    sub_category VARCHAR(100) DEFAULT '',
    brand_id INT DEFAULT NULL,
    unit_id INT DEFAULT NULL,
    size_capacity VARCHAR(100) DEFAULT '',
    storage_location_id INT DEFAULT NULL,
    supplier_id INT DEFAULT NULL,
    description TEXT DEFAULT '',
    last_purchase_rate DECIMAL(12,2) DEFAULT NULL,
    average_purchase_rate DECIMAL(12,2) DEFAULT NULL,
    mrp DECIMAL(12,2) DEFAULT NULL,
    purchase_price DECIMAL(12,2) DEFAULT NULL,
    wholesale_price DECIMAL(12,2) DEFAULT NULL,
    selling_price DECIMAL(12,2) NOT NULL DEFAULT 0,
    gst_percent DECIMAL(5,2) DEFAULT 0,
    tax_percent DECIMAL(5,2) DEFAULT NULL,
    hsn_number VARCHAR(50) DEFAULT '',
    discount_percent DECIMAL(5,2) DEFAULT 0,
    discount_available ENUM('Yes','No') DEFAULT 'No',
    recent_issue_date DATE DEFAULT NULL,
    opening_stock DECIMAL(12,2) DEFAULT 0,
    min_stock_level DECIMAL(12,2) DEFAULT NULL,
    reorder_level DECIMAL(12,2) DEFAULT NULL,
    max_stock_level DECIMAL(12,2) DEFAULT NULL,
    product_status ENUM('Active','Inactive') DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const [columns] = await db.query('SHOW COLUMNS FROM products');
  const hasColumn = (field) => columns.some((column) => column.Field === field);

  if (!hasColumn('discount_available')) {
    await db.query("ALTER TABLE products ADD COLUMN discount_available ENUM('Yes','No') DEFAULT 'No'");
    console.log('✅ products.discount_available column ready');
  }

  const [updatedColumns] = await db.query('SHOW COLUMNS FROM products');
  const hasUpdatedColumn = (field) => updatedColumns.some((column) => column.Field === field);

  if (!hasUpdatedColumn('recent_issue_date')) {
    await db.query('ALTER TABLE products ADD COLUMN recent_issue_date DATE DEFAULT NULL');
    console.log('✅ products.recent_issue_date column ready');
  }

  if (hasUpdatedColumn('discount_percent') && hasUpdatedColumn('discount_available')) {
    await db.query("UPDATE products SET discount_available = 'Yes' WHERE discount_percent > 0 AND discount_available = 'No'");
  }
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
  const db = require('../config/db');
  migrateProducts(db)
    .then(() => console.log('Product master fields ready'))
    .catch((err) => { console.error(err.message); process.exitCode = 1; })
    .finally(() => db.end());
}

module.exports = migrateProducts;
