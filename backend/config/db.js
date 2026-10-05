const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

let pool;

async function runSqlFile(pool, filePath) {
  const sql = fs.readFileSync(filePath, 'utf8');
  const statements = sql
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0 && !line.startsWith('--'))
    .join('\n')
    .split(';')
    .map(s => s.trim())
    // A `USE <db>` statement in a schema file re-points every connection in the
    // pool at that database, silently overriding the pool's own `database`
    // option. schema.sql ships `USE hardware_shop;`, so the test suite - which
    // sets DB_NAME to a throwaway database - was actually writing to the real
    // one. The pool is already connected to DB_NAME, so these are dropped.
    .filter(s => s.length > 0 && !/^USE\s+/i.test(s));
  
  for (const stmt of statements) {
    try {
      await pool.query(stmt);
    } catch (err) {
      if (err.code !== 'ER_TABLE_EXISTS_ERROR' && err.code !== 'ER_DUP_FIELDNAME' && err.errno !== 1060 && err.errno !== 1061 && err.errno !== 1062) {
        console.error(`⚠️ ${path.basename(filePath)}:`, stmt.substring(0, 80), '...', err.message);
      }
    }
  }
}

async function initializePool() {
  const tempPool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  await tempPool.query(`CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME}\``);
  await tempPool.end();

  pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  const sqlDir = path.join(__dirname, '../sql');
  const files = [
    'schema.sql',
    'purchase_management_tables.sql',
    'sales_order_tables.sql',
    'quotation_tables.sql',
    'order_tables.sql',
    'order_returns.sql',
    // Runs last: it ALTERs columns on tables the files above create, and
    // backfills rows they leave empty. Duplicate-column/key errors are ignored
    // (see runSqlFile), so every statement here is safe to re-run.
    'app_migrations.sql'
  ];

  for (const file of files) {
    const filePath = path.join(sqlDir, file);
    if (fs.existsSync(filePath)) {
      console.log(`📦 Running ${file}...`);
      await runSqlFile(pool, filePath);
    }
  }

  const connection = await pool.getConnection();
  console.log('✅ Connected to MySQL Database!');
  connection.release();
}

const initPromise = initializePool().catch(err => {
  console.error('❌ Database Connection Failed:', err.message);
  process.exit(1);
});

const db = {
  query: (...args) => initPromise.then(() => pool.query(...args)),
  execute: (...args) => initPromise.then(() => pool.execute(...args)),
  getConnection: () => initPromise.then(() => pool.getConnection()),
  end: () => initPromise.then(() => pool.end())
};

module.exports = db;