-- ============================================================================
-- Hardware Shop Inventory Management System — Migration
-- ============================================================================
-- Run this against an existing hardware_shop database to add/upgrade
-- tables and columns needed by the Product module.
--   mysql -u root -p hardware_shop < d:\HardwareShop\backend\sql\migrate.sql
-- ============================================================================

USE hardware_shop;

-- ============================================================================
-- CATEGORIES
-- ============================================================================
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(100) NOT NULL,
  description VARCHAR(255) DEFAULT '',
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- SUB CATEGORIES
-- ============================================================================
CREATE TABLE IF NOT EXISTS sub_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  sub_category_name VARCHAR(100) NOT NULL,
  description VARCHAR(255) DEFAULT '',
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- BRANDS
-- ============================================================================
CREATE TABLE IF NOT EXISTS brands (
  id INT AUTO_INCREMENT PRIMARY KEY,
  brand_name VARCHAR(100) NOT NULL,
  description VARCHAR(255) DEFAULT '',
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- STORAGE LOCATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS storage_locations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  godown_name VARCHAR(100) NOT NULL,
  rack VARCHAR(50) DEFAULT '',
  shelf VARCHAR(50) DEFAULT '',
  location_code VARCHAR(50) DEFAULT '',
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- PRODUCTS
-- ============================================================================
CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_name VARCHAR(200) NOT NULL,
  sku VARCHAR(100) NOT NULL UNIQUE,
  category_id INT DEFAULT NULL,
  sub_category_id INT DEFAULT NULL,
  brand_id INT DEFAULT NULL,
  unit_id INT DEFAULT NULL,
  storage_location_id INT DEFAULT NULL,
  supplier_id INT DEFAULT NULL,
  description TEXT DEFAULT '',
  mrp DECIMAL(12,2) DEFAULT NULL,
  purchase_price DECIMAL(12,2) DEFAULT NULL,
  wholesale_price DECIMAL(12,2) DEFAULT NULL,
  selling_price DECIMAL(12,2) NOT NULL,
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
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id),
  FOREIGN KEY (sub_category_id) REFERENCES sub_categories(id),
  FOREIGN KEY (brand_id) REFERENCES brands(id),
  FOREIGN KEY (unit_id) REFERENCES units(id),
  FOREIGN KEY (storage_location_id) REFERENCES storage_locations(id),
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Patch existing products table if it was created with NOT NULL constraints
ALTER TABLE products MODIFY COLUMN category_id INT DEFAULT NULL;
ALTER TABLE products MODIFY COLUMN unit_id INT DEFAULT NULL;

-- ============================================================================
-- PRODUCT SPECIFICATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS product_specifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  spec_name VARCHAR(150) NOT NULL,
  spec_value VARCHAR(255) NOT NULL,
  unit VARCHAR(50) DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- PRODUCT WARRANTY
-- ============================================================================
CREATE TABLE IF NOT EXISTS product_warranty (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL UNIQUE,
  is_available ENUM('Yes','No') DEFAULT 'No',
  period INT DEFAULT NULL,
  period_unit ENUM('Months','Years') DEFAULT 'Years',
  warranty_type VARCHAR(100) DEFAULT '',
  provider VARCHAR(150) DEFAULT '',
  terms TEXT DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- SALES
-- ============================================================================
CREATE TABLE IF NOT EXISTS sales (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sale_date DATE NOT NULL,
  customer_name VARCHAR(200) DEFAULT '',
  invoice_number VARCHAR(100) DEFAULT '',
  notes TEXT DEFAULT '',
  total_amount DECIMAL(12,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- SALES ITEMS
-- ============================================================================
CREATE TABLE IF NOT EXISTS sales_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sale_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity DECIMAL(12,2) NOT NULL,
  selling_rate DECIMAL(12,2) NOT NULL,
  discount_percent DECIMAL(5,2) DEFAULT 0,
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- PURCHASES
-- ============================================================================
CREATE TABLE IF NOT EXISTS purchases (
  id INT AUTO_INCREMENT PRIMARY KEY,
  purchase_date DATE NOT NULL,
  supplier_id INT NOT NULL,
  invoice_number VARCHAR(100) DEFAULT '',
  notes TEXT DEFAULT '',
  total_amount DECIMAL(12,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- PURCHASE ITEMS
-- ============================================================================
CREATE TABLE IF NOT EXISTS purchase_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  purchase_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity DECIMAL(12,2) NOT NULL,
  purchase_rate DECIMAL(12,2) NOT NULL,
  FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- STOCK TRANSACTIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS stock_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  transaction_type ENUM('Purchase','Sales','Adjustment') NOT NULL,
  quantity DECIMAL(12,2) NOT NULL,
  reference_type VARCHAR(50) DEFAULT '',
  reference_id INT DEFAULT NULL,
  transaction_date DATE NOT NULL,
  remarks VARCHAR(255) DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
