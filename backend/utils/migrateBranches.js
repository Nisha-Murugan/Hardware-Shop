const path = require('path');

// Keep the branches table compatible with the Supplier-style address popup.
// Existing databases are upgraded in place; no branch data is removed.
async function migrateBranches(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS branches (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  const [columns] = await db.query('SHOW COLUMNS FROM branches');
  const hasColumn = (field) => columns.some((column) => column.Field === field);

  if (!hasColumn('address_line_2')) {
    await db.query("ALTER TABLE branches ADD COLUMN address_line_2 VARCHAR(255) DEFAULT ''");
    console.log('✅ branches.address_line_2 column ready');
  }

  if (!hasColumn('district')) {
    await db.query("ALTER TABLE branches ADD COLUMN district VARCHAR(100) DEFAULT ''");
    console.log('✅ branches.district column ready');
  }
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
  const db = require('../config/db');
  migrateBranches(db)
    .then(() => console.log('Branch address fields ready'))
    .catch((err) => { console.error(err.message); process.exitCode = 1; })
    .finally(() => db.end());
}

module.exports = migrateBranches;
