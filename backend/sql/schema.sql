-- ============================================================================
-- Hardware Shop Inventory Management System — Database Schema
-- ----------------------------------------------------------------------------
-- Run this file against MySQL to create/update every table used by the backend:
--   mysql -u root -p hardware_shop < d:\loginpage\backend\sql\schema.sql
-- ----------------------------------------------------------------------------
-- Reference tables (already expected by the existing backend):
--   users      -> route  /api/users
--   suppliers  -> route  /api/suppliers
-- New tables added for the merged dashboard:
--   units          -> route /api/units
--   b2b_customers  -> route /api/b2b-customers
--   b2c_customers  -> route /api/b2c-customers
-- ============================================================================

USE hardware_shop;

-- ============================================================================
-- USERS (auth + user master)
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) DEFAULT '',
  username VARCHAR(100) DEFAULT NULL UNIQUE,
  email VARCHAR(150) DEFAULT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('OWNER','ADMIN','SALESMAN','PURCHASE') DEFAULT 'SALESMAN',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- SUPPLIERS (supplier master)
-- ============================================================================
CREATE TABLE IF NOT EXISTS suppliers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  supplier_name VARCHAR(200) NOT NULL,
  contact_person VARCHAR(150) DEFAULT '',
  phone VARCHAR(20) NOT NULL,
  alt_phone VARCHAR(20) DEFAULT '',
  email VARCHAR(150) DEFAULT '',
  address VARCHAR(255) DEFAULT '',
  address_line_2 VARCHAR(255) DEFAULT '',
  city VARCHAR(100) DEFAULT '',
  district VARCHAR(100) DEFAULT '',
  state VARCHAR(100) DEFAULT '',
  pincode VARCHAR(10) DEFAULT '',
  gst_number VARCHAR(50) DEFAULT '',
  bank_name VARCHAR(150) DEFAULT '',
  account_holder_name VARCHAR(150) DEFAULT '',
  account_number VARCHAR(50) DEFAULT '',
  ifsc_code VARCHAR(20) DEFAULT '',
  branch_name VARCHAR(100) DEFAULT '',
  opening_balance DECIMAL(12,2) DEFAULT 0,
  balance_type ENUM('Payable','Advance') DEFAULT 'Payable',
  credit_period INT DEFAULT NULL,
  credit_limit DECIMAL(12,2) DEFAULT NULL,
  payment_terms VARCHAR(50) DEFAULT '',
  supplier_type VARCHAR(50) DEFAULT '',
  supplier_category VARCHAR(50) DEFAULT '',
  lead_time INT DEFAULT NULL,
  moq DECIMAL(12,2) DEFAULT NULL,
  supplier_status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- UNITS (unit master — added with the merged dashboard)
-- ============================================================================
CREATE TABLE IF NOT EXISTS units (
  id INT AUTO_INCREMENT PRIMARY KEY,
  unit_name VARCHAR(100) NOT NULL UNIQUE,
  unit_code VARCHAR(50) DEFAULT '',
  description VARCHAR(255) DEFAULT '',
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- B2B CUSTOMERS (business customers — added with the merged dashboard)
-- ============================================================================
CREATE TABLE IF NOT EXISTS b2b_customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  company_name VARCHAR(200) NOT NULL,
  contact_person VARCHAR(150) DEFAULT '',
  phone VARCHAR(20) DEFAULT '',
  alt_phone VARCHAR(20) DEFAULT '',
  email VARCHAR(150) DEFAULT '',
  address VARCHAR(255) DEFAULT '',
  city VARCHAR(100) DEFAULT '',
  state VARCHAR(100) DEFAULT '',
  pincode VARCHAR(10) DEFAULT '',
  gst_number VARCHAR(50) DEFAULT '',
  opening_balance DECIMAL(12,2) DEFAULT 0,
  balance_type ENUM('Receivable','Advance') DEFAULT 'Receivable',
  credit_period INT DEFAULT NULL,
  credit_limit DECIMAL(12,2) DEFAULT NULL,
  payment_terms VARCHAR(50) DEFAULT '',
  customer_status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- B2C CUSTOMERS (retail customers — added with the merged dashboard)
-- ============================================================================
CREATE TABLE IF NOT EXISTS b2c_customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_name VARCHAR(150) NOT NULL,
  phone VARCHAR(20) DEFAULT '',
  alt_phone VARCHAR(20) DEFAULT '',
  email VARCHAR(150) DEFAULT '',
  address VARCHAR(255) DEFAULT '',
  city VARCHAR(100) DEFAULT '',
  state VARCHAR(100) DEFAULT '',
  pincode VARCHAR(10) DEFAULT '',
  gst_number VARCHAR(50) DEFAULT '',
  opening_balance DECIMAL(12,2) DEFAULT 0,
  balance_type ENUM('Receivable','Advance') DEFAULT 'Receivable',
  credit_period INT DEFAULT NULL,
  credit_limit DECIMAL(12,2) DEFAULT NULL,
  payment_terms VARCHAR(50) DEFAULT '',
  customer_status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- ============================================================================
-- SEED DATA (dev convenience)
-- ============================================================================
-- Default owner/admin login (username / password): owner / admin123 , admin / admin123
-- Existing databases: run `npm run migrate:users` to add + backfill the username column.
INSERT IGNORE INTO users (name, username, email, password, role) VALUES
  ('Shop Owner', 'owner', 'owner@hardware.com', '$2b$10$dyzLa/lYxIs8aVuKjIu14u2AMGSxckrZXebuy8AasIwasM91DIoya', 'OWNER'),
  ('Admin User', 'admin', 'admin@hardware.com', '$2b$10$dyzLa/lYxIs8aVuKjIu14u2AMGSxckrZXebuy8AasIwasM91DIoya', 'ADMIN');

INSERT IGNORE INTO units (unit_name, unit_code, description, status) VALUES
  ('Each', 'EA', 'Single piece', 'Active'),
  ('Piece', 'PCS', 'Per piece count', 'Active'),
  ('Box', 'BOX', 'Carton of items', 'Active'),
  ('Kilogram', 'KG', 'Weight in kilograms', 'Active'),
  ('Meter', 'MT', 'Length in metres', 'Active'),
  ('Litres', 'LT', 'Liquid volume', 'Active');

INSERT IGNORE INTO b2b_customers (company_name, contact_person, phone, email, city, gst_number, customer_status) VALUES
  ('Sharma Builders & Co.', 'Rajesh Sharma', '9876543210', 'sales@sharmabuilders.in', 'Bengaluru', '29AABCS1429B1Z5', 'Active'),
  ('Green Electricals Pvt Ltd', 'Amit Desai', '9765432109', 'amit@greenelectricals.com', 'Pune', '27AADCG4820L1Z8', 'Active');

INSERT IGNORE INTO b2c_customers (customer_name, phone, email, city, customer_status) VALUES
  ('Kumar Stores', '9988776655', 'kumarstores@gmail.com', 'Chennai', 'Active'),
  ('Ramesh Hardware', '9123456780', 'ramesh.hw@yahoo.com', 'Mumbai', 'Active');

-- ============================================================================
-- CUSTOMERS (unified B2B + B2C customer master)
-- ============================================================================
CREATE TABLE IF NOT EXISTS customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_code VARCHAR(50) DEFAULT '',
  customer_type ENUM('B2B','B2C') DEFAULT 'B2C',
  customer_name VARCHAR(200) DEFAULT '',
  contact_name VARCHAR(150) DEFAULT '',
  mobile VARCHAR(20) DEFAULT '',
  email VARCHAR(150) DEFAULT '',
  address VARCHAR(255) DEFAULT '',
  city VARCHAR(100) DEFAULT '',
  state VARCHAR(100) DEFAULT '',
  pincode VARCHAR(10) DEFAULT '',
  gst_number VARCHAR(50) DEFAULT '',
  gst_state VARCHAR(100) DEFAULT '',
  credit_limit DECIMAL(12,2) DEFAULT NULL,
  credit_days INT DEFAULT NULL,
  opening_balance DECIMAL(12,2) DEFAULT 0,
  notes TEXT DEFAULT '',
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- CUSTOMERS (unified B2B + B2C customer master)
-- ============================================================================
CREATE TABLE IF NOT EXISTS customers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  customer_code VARCHAR(50) DEFAULT '',
  customer_type ENUM('B2B','B2C') DEFAULT 'B2C',
  customer_name VARCHAR(200) DEFAULT '',
  contact_name VARCHAR(150) DEFAULT '',
  mobile VARCHAR(20) DEFAULT '',
  email VARCHAR(150) DEFAULT '',
  address VARCHAR(255) DEFAULT '',
  city VARCHAR(100) DEFAULT '',
  state VARCHAR(100) DEFAULT '',
  pincode VARCHAR(10) DEFAULT '',
  gst_number VARCHAR(50) DEFAULT '',
  gst_state VARCHAR(100) DEFAULT '',
  credit_limit DECIMAL(12,2) DEFAULT NULL,
  credit_days INT DEFAULT NULL,
  opening_balance DECIMAL(12,2) DEFAULT 0,
  notes TEXT DEFAULT '',
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- BUSINESS SETTINGS (shop configuration)
-- ============================================================================
CREATE TABLE IF NOT EXISTS business_settings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  shop_name VARCHAR(200) DEFAULT '',
  shop_address VARCHAR(255) DEFAULT '',
  shop_city VARCHAR(100) DEFAULT '',
  shop_state VARCHAR(100) DEFAULT '',
  shop_pincode VARCHAR(10) DEFAULT '',
  shop_gstin VARCHAR(50) DEFAULT '',
  phone VARCHAR(20) DEFAULT '',
  email VARCHAR(150) DEFAULT '',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO business_settings (shop_name, shop_address, shop_city, shop_state, shop_pincode, shop_gstin, phone, email) VALUES
('HARDWARE SHOP', 'Main Market Road', 'Hardware Commercial Hub', 'Tamil Nadu', '600001', '33AABCS1429B1Z5', '+91 98765 43210', 'contact@hardwareshop.com');

-- ============================================================================
-- GST STATE CODES (for GSTIN validation)
-- ============================================================================
CREATE TABLE IF NOT EXISTS gst_state_codes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  state_code VARCHAR(2) NOT NULL UNIQUE,
  state_name VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO gst_state_codes (state_code, state_name) VALUES
  ('01', 'Jammu and Kashmir'),
  ('02', 'Himachal Pradesh'),
  ('03', 'Punjab'),
  ('04', 'Chandigarh'),
  ('05', 'Uttarakhand'),
  ('06', 'Haryana'),
  ('07', 'Delhi'),
  ('08', 'Rajasthan'),
  ('09', 'Uttar Pradesh'),
  ('10', 'Bihar'),
  ('11', 'Sikkim'),
  ('12', 'Arunachal Pradesh'),
  ('13', 'Nagaland'),
  ('14', 'Manipur'),
  ('15', 'Mizoram'),
  ('16', 'Tripura'),
  ('17', 'Meghalaya'),
  ('18', 'Assam'),
  ('19', 'West Bengal'),
  ('20', 'Jharkhand'),
  ('21', 'Odisha'),
  ('22', 'Chhattisgarh'),
  ('23', 'Madhya Pradesh'),
  ('24', 'Gujarat'),
  ('25', 'Daman and Diu'),
  ('26', 'Dadra and Nagar Haveli'),
  ('27', 'Maharashtra'),
  ('28', 'Andhra Pradesh'),
  ('29', 'Karnataka'),
  ('30', 'Goa'),
  ('31', 'Kerala'),
  ('32', 'Tamil Nadu'),
  ('33', 'Puducherry'),
  ('34', 'Andaman and Nicobar Islands'),
  ('35', 'Telangana'),
  ('36', 'Andhra Pradesh (New)'),
  ('37', 'Ladakh');

-- ============================================================================
-- CATEGORIES (product categories)
-- ============================================================================
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(100) NOT NULL,
  category_code VARCHAR(50) DEFAULT '',
  description VARCHAR(255) DEFAULT '',
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- SUB CATEGORIES (product sub categories)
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
-- BRANDS (product brands)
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
-- STORAGE LOCATIONS (godowns / warehouse locations)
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
-- PRODUCTS (main product master)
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

-- ============================================================================
-- PRODUCT SPECIFICATIONS (dynamic key-value specs per product)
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
-- PRODUCT WARRANTY (warranty info per product)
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
-- SALES (sales header)
-- ============================================================================
CREATE TABLE IF NOT EXISTS sales (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- SALES ITEMS (line items for each sale)
-- ============================================================================
CREATE TABLE IF NOT EXISTS sales_items (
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================================
-- PURCHASES (purchase header)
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
-- PURCHASE ITEMS (line items for each purchase)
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
-- STOCK TRANSACTIONS (all stock movements: purchase, sale, adjustment)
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