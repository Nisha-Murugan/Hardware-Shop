const fs = require('fs');
const path = require('path');

async function migrateSalesOrders(db) {
  const sql = fs.readFileSync(path.join(__dirname, '../sql/sales_order_tables.sql'), 'utf8');
  for (const statement of sql.split(';').filter((s) => s.trim())) await db.query(statement);
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '../.env') });
  const db = require('../config/db');
  migrateSalesOrders(db)
    .then(() => console.log('Sales order tables ready'))
    .catch((err) => { console.error(err.message); process.exitCode = 1; })
    .finally(() => db.end());
}

module.exports = migrateSalesOrders;
