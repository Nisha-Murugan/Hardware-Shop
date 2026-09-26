-- ============================================================================
-- Hardware Shop — Safe Schema Migration
-- ============================================================================
-- Adds missing tables/columns needed by the current backend without
-- dropping or recreating existing objects.
--
-- Usage:
--   mysql -u root -p hardware_shop < backend/sql\safe_migrate.sql
-- ============================================================================

USE hardware_shop;

-- ============================================================================
-- Helper: add column only if it does not already exist
-- ============================================================================
DELIMITER $$

DROP PROCEDURE IF EXISTS AddColumnIfNotExists$$
CREATE PROCEDURE AddColumnIfNotExists(
  IN p_table VARCHAR(64),
  IN p_column VARCHAR(64),
  IN p_definition TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = p_table
      AND COLUMN_NAME = p_column
  ) THEN
    SET @sql = CONCAT('ALTER TABLE ', p_table, ' ADD COLUMN ', p_column, ' ', p_definition);
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

DROP PROCEDURE IF EXISTS AddIndexIfNotExists$$
CREATE PROCEDURE AddIndexIfNotExists(
  IN p_table VARCHAR(64),
  IN p_index VARCHAR(64),
  IN p_columns TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = p_table
      AND INDEX_NAME = p_index
  ) THEN
    SET @sql = CONCAT('ALTER TABLE ', p_table, ' ADD INDEX ', p_index, ' (', p_columns, ')');
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

DROP PROCEDURE IF EXISTS AddUniqueIndexIfNotExists$$
CREATE PROCEDURE AddUniqueIndexIfNotExists(
  IN p_table VARCHAR(64),
  IN p_index VARCHAR(64),
  IN p_columns TEXT
)
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = p_table
      AND INDEX_NAME = p_index
  ) THEN
    SET @sql = CONCAT('ALTER TABLE ', p_table, ' ADD UNIQUE INDEX ', p_index, ' (', p_columns, ')');
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END$$

DELIMITER ;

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
  sku VARCHAR(100) NOT NULL,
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
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Add missing columns to products if the table existed without them
CALL AddColumnIfNotExists('products', 'category_id', 'INT DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'sub_category_id', 'INT DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'brand_id', 'INT DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'unit_id', 'INT DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'storage_location_id', 'INT DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'supplier_id', 'INT DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'description', "TEXT DEFAULT ''");
CALL AddColumnIfNotExists('products', 'mrp', 'DECIMAL(12,2) DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'purchase_price', 'DECIMAL(12,2) DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'wholesale_price', 'DECIMAL(12,2) DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'selling_price', 'DECIMAL(12,2) NOT NULL');
CALL AddColumnIfNotExists('products', 'gst_percent', 'DECIMAL(5,2) DEFAULT 0');
CALL AddColumnIfNotExists('products', 'tax_percent', 'DECIMAL(5,2) DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'hsn_number', "VARCHAR(50) DEFAULT ''");
CALL AddColumnIfNotExists('products', 'discount_percent', 'DECIMAL(5,2) DEFAULT 0');
CALL AddColumnIfNotExists('products', 'discount_available', "ENUM('Yes','No') DEFAULT 'No'");
CALL AddColumnIfNotExists('products', 'recent_issue_date', 'DATE DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'opening_stock', 'DECIMAL(12,2) DEFAULT 0');
CALL AddColumnIfNotExists('products', 'min_stock_level', 'DECIMAL(12,2) DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'reorder_level', 'DECIMAL(12,2) DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'max_stock_level', 'DECIMAL(12,2) DEFAULT NULL');
CALL AddColumnIfNotExists('products', 'product_status', "ENUM('Active','Inactive') DEFAULT 'Active'");

-- Add SKU unique constraint if missing
CALL AddIndexIfNotExists('products', 'sku', 'sku');

-- Add foreign keys if missing
SET @fk_sql := (
  SELECT IF(
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'products'
       AND CONSTRAINT_NAME = 'fk_products_category'
    ) = 0,
    'ALTER TABLE products ADD CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id)',
    'SELECT 1'
  )
);
PREPARE stmt FROM @fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_sql := (
  SELECT IF(
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'products'
       AND CONSTRAINT_NAME = 'fk_products_sub_category'
    ) = 0,
    'ALTER TABLE products ADD CONSTRAINT fk_products_sub_category FOREIGN KEY (sub_category_id) REFERENCES sub_categories(id)',
    'SELECT 1'
  )
);
PREPARE stmt FROM @fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_sql := (
  SELECT IF(
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'products'
       AND CONSTRAINT_NAME = 'fk_products_brand'
    ) = 0,
    'ALTER TABLE products ADD CONSTRAINT fk_products_brand FOREIGN KEY (brand_id) REFERENCES brands(id)',
    'SELECT 1'
  )
);
PREPARE stmt FROM @fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_sql := (
  SELECT IF(
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'products'
       AND CONSTRAINT_NAME = 'fk_products_unit'
    ) = 0,
    'ALTER TABLE products ADD CONSTRAINT fk_products_unit FOREIGN KEY (unit_id) REFERENCES units(id)',
    'SELECT 1'
  )
);
PREPARE stmt FROM @fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_sql := (
  SELECT IF(
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'products'
       AND CONSTRAINT_NAME = 'fk_products_storage_location'
    ) = 0,
    'ALTER TABLE products ADD CONSTRAINT fk_products_storage_location FOREIGN KEY (storage_location_id) REFERENCES storage_locations(id)',
    'SELECT 1'
  )
);
PREPARE stmt FROM @fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @fk_sql := (
  SELECT IF(
    (SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'products'
       AND CONSTRAINT_NAME = 'fk_products_supplier'
    ) = 0,
    'ALTER TABLE products ADD CONSTRAINT fk_products_supplier FOREIGN KEY (supplier_id) REFERENCES suppliers(id)',
    'SELECT 1'
  )
);
PREPARE stmt FROM @fk_sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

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

-- Ensure product_warranty.product_id is unique (UPSERT pattern)
CALL AddUniqueIndexIfNotExists('product_warranty', 'product_id', 'product_id');
ALTER TABLE product_warranty MODIFY COLUMN is_available ENUM('Yes','No') DEFAULT 'No';

-- ============================================================================
-- SALES / SALES ITEMS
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
-- PURCHASES / PURCHASE ITEMS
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

-- ============================================================================
-- BRANCHES (retail shops, wholesale shops, warehouses)
-- ============================================================================
CREATE TABLE IF NOT EXISTS branches (
  id INT AUTO_INCREMENT PRIMARY KEY,
  branch_name VARCHAR(200) NOT NULL,
  branch_code VARCHAR(50) NOT NULL UNIQUE,
  branch_type ENUM('Retail Shop','Wholesale Shop','Warehouse') DEFAULT 'Retail Shop',
  address VARCHAR(255) DEFAULT '',
  address_line_2 VARCHAR(255) DEFAULT '',
  city VARCHAR(100) DEFAULT '',
  district VARCHAR(100) DEFAULT '',
  state VARCHAR(100) DEFAULT '',
  pincode VARCHAR(10) DEFAULT '',
  contact_person VARCHAR(150) DEFAULT '',
  phone VARCHAR(20) DEFAULT '',
  email VARCHAR(150) DEFAULT '',
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- BRANCHES — popup address fields
-- ============================================================================
CALL AddColumnIfNotExists('branches', 'address_line_2', "VARCHAR(255) DEFAULT ''");
CALL AddColumnIfNotExists('branches', 'district', "VARCHAR(100) DEFAULT ''");

-- ============================================================================
-- SUPPLIERS — new popup address fields (Address Line 2, District)
-- ============================================================================
CALL AddColumnIfNotExists('suppliers', 'address_line_2', "VARCHAR(255) DEFAULT ''");
CALL AddColumnIfNotExists('suppliers', 'district', "VARCHAR(100) DEFAULT ''");

-- ============================================================================
-- Cleanup helper procedures
-- ============================================================================
DELIMITER $$
DROP PROCEDURE IF EXISTS AddColumnIfNotExists$$
DROP PROCEDURE IF EXISTS AddIndexIfNotExists$$
DROP PROCEDURE IF EXISTS AddUniqueIndexIfNotExists$$
DELIMITER ;
