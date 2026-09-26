const fs = require('fs');
const path = require('path');

async function migrateQuotations(db) {
  const sql = fs.readFileSync(path.join(__dirname, '../sql/quotation_tables.sql'), 'utf8');
  for (const statement of sql.split(';').filter((s) => s.trim())) await db.query(statement);
  const [columns] = await db.query('SHOW COLUMNS FROM quotation_items');
  if (!columns.some((column) => column.Field === 'hsn_number')) {
    await db.query('ALTER TABLE quotation_items ADD COLUMN hsn_number VARCHAR(50) DEFAULT NULL');
  }
  const [quoteCols] = await db.query('SHOW COLUMNS FROM quotations');
  if (!quoteCols.some((c) => c.Field === 'customer_state')) {
    await db.query('ALTER TABLE quotations ADD COLUMN customer_state VARCHAR(100) DEFAULT \'\'');
  }
  const [qCols] = await db.query('SHOW COLUMNS FROM quotations');
  if (!qCols.some((c) => c.Field === 'cgst_amount')) {
    await db.query('ALTER TABLE quotations ADD COLUMN cgst_amount DECIMAL(12,2) DEFAULT 0');
    await db.query('ALTER TABLE quotations ADD COLUMN sgst_amount DECIMAL(12,2) DEFAULT 0');
    await db.query('ALTER TABLE quotations ADD COLUMN igst_amount DECIMAL(12,2) DEFAULT 0');
  }
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
  const db = require('../config/db');
  migrateQuotations(db)
    .then(() => console.log('Quotation tables ready'))
    .catch((err) => { console.error(err.message); process.exitCode = 1; })
    .finally(() => db.end());
}

module.exports = migrateQuotations;
