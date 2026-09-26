-- Run against the database selected in backend/.env (no existing data is removed).
CREATE TABLE IF NOT EXISTS sales_orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_number VARCHAR(100) NOT NULL UNIQUE,
  order_date DATE NOT NULL,
  expected_delivery_date DATE DEFAULT NULL,
  customer_id INT DEFAULT NULL,
  customer_name VARCHAR(200) DEFAULT '',
  customer_mobile VARCHAR(20) DEFAULT '',
  customer_address VARCHAR(255) DEFAULT '',
  customer_gst_number VARCHAR(50) DEFAULT '',
  customer_state VARCHAR(100) DEFAULT '',
  reference_no VARCHAR(100) DEFAULT '',
  subtotal DECIMAL(12,2) DEFAULT 0,
  discount_amount DECIMAL(12,2) DEFAULT 0,
  tax_amount DECIMAL(12,2) DEFAULT 0,
  cgst_amount DECIMAL(12,2) DEFAULT 0,
  sgst_amount DECIMAL(12,2) DEFAULT 0,
  igst_amount DECIMAL(12,2) DEFAULT 0,
  grand_total DECIMAL(12,2) DEFAULT 0,
  status ENUM('Draft','Confirmed','Processing','Partially Delivered','Delivered','Cancelled') DEFAULT 'Draft',
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_sales_order_date (order_date),
  INDEX idx_sales_order_status (status),
  FOREIGN KEY (customer_id) REFERENCES customers(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sales_order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sales_order_id INT NOT NULL,
  product_id INT NOT NULL,
  hsn_number VARCHAR(50) DEFAULT NULL,
  quantity DECIMAL(12,2) NOT NULL,
  unit_rate DECIMAL(12,2) NOT NULL,
  discount_percent DECIMAL(5,2) DEFAULT 0,
  tax_percent DECIMAL(5,2) DEFAULT 0,
  amount DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (sales_order_id) REFERENCES sales_orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
