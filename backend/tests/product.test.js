const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

function dateOnly(value) {
  if (!value) return null;
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  const raw = String(value);
  const isoDate = raw.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (isoDate) return isoDate;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

test('product activity API totals purchases and sales without counting opening stock', async () => {
  const source = process.env.DB_NAME;
  const name = `product_activity_test_${Date.now()}`;
  const admin = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
  });
  const identifier = (value) => '`' + value.replace(/`/g, '``') + '`';
  let db;

  try {
    await admin.query(`CREATE DATABASE ${identifier(name)}`);
    for (const table of [
      'categories', 'brands', 'units', 'storage_locations', 'suppliers', 'products',
      'product_specifications', 'product_warranty', 'stock_transactions', 'sales', 'sales_items'
    ]) {
      await admin.query(`CREATE TABLE ${identifier(name)}.${identifier(table)} LIKE ${identifier(source)}.${identifier(table)}`);
    }

    process.env.DB_NAME = name;
    db = require('../config/db');
    const { getAllProducts, getProductById } = require('../controllers/productController');

    const [category] = await db.query('INSERT INTO categories (category_name) VALUES (?)', ['Test Product Type']);
    const [product] = await db.query(
      `INSERT INTO products (product_name, sku, category_id, opening_stock, selling_price)
       VALUES (?, ?, ?, ?, ?)`,
      ['Activity test product', 'ACTIVITY-TEST', category.insertId, 100, 125]
    );
    const [emptyProduct] = await db.query(
      `INSERT INTO products (product_name, sku, opening_stock, selling_price)
       VALUES (?, ?, ?, ?)`,
      ['No activity product', 'NO-ACTIVITY-TEST', 7, 50]
    );

    await db.query(
      `INSERT INTO stock_transactions
         (product_id, transaction_type, quantity, reference_type, transaction_date)
       VALUES (?, 'Opening', ?, 'Opening', ?)`,
      [product.insertId, 100, '2026-01-01 09:00:00']
    );
    await db.query(
      `INSERT INTO stock_transactions
         (product_id, transaction_type, quantity, reference_type, transaction_date)
       VALUES (?, 'Purchase', ?, 'PurchaseOrder', ?), (?, 'Purchase', ?, 'PurchaseOrder', ?)`,
      [product.insertId, 10, '2026-02-01 09:00:00', product.insertId, 5, '2026-03-01 09:00:00']
    );
    await db.query(
      `INSERT INTO stock_transactions
         (product_id, transaction_type, quantity, reference_type, transaction_date)
       VALUES (?, 'Adjustment', ?, 'Adjustment', ?)`,
      [product.insertId, -2, '2026-03-15 09:00:00']
    );

    const [saleOne] = await db.query(
      `INSERT INTO sales (sale_date, invoice_number, total_amount, grand_total, paid_amount, balance, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, 'Paid')`,
      ['2026-04-01', 'ACT-SALE-1', 300, 300, 300, 0]
    );
    const [saleTwo] = await db.query(
      `INSERT INTO sales (sale_date, invoice_number, total_amount, grand_total, paid_amount, balance, payment_status)
       VALUES (?, ?, ?, ?, ?, ?, 'Paid')`,
      ['2026-05-01', 'ACT-SALE-2', 400, 400, 400, 0]
    );
    await db.query(
      `INSERT INTO sales_items (sale_id, product_id, quantity, selling_rate) VALUES (?, ?, ?, ?), (?, ?, ?, ?)`,
      [saleOne.insertId, product.insertId, 3, 100, saleTwo.insertId, product.insertId, 4, 100]
    );

    const listResponse = createResponse();
    await getAllProducts({ query: {} }, listResponse);
    assert.equal(listResponse.statusCode, 200, JSON.stringify(listResponse.body));
    const activityProduct = listResponse.body.find((row) => row.id === product.insertId);
    const noActivityProduct = listResponse.body.find((row) => row.id === emptyProduct.insertId);
    assert.equal(activityProduct.productType, 'Test Product Type');
    assert.equal(Number(activityProduct.totalPurchased), 15);
    assert.equal(Number(activityProduct.totalSold), 7);
    assert.equal(dateOnly(activityProduct.lastPurchaseDate), '2026-03-01');
    assert.equal(dateOnly(activityProduct.lastSaleDate), '2026-05-01');
    assert.equal(Number(noActivityProduct.totalPurchased), 0);
    assert.equal(Number(noActivityProduct.totalSold), 0);
    assert.equal(noActivityProduct.lastPurchaseDate, null);
    assert.equal(noActivityProduct.lastSaleDate, null);

    const detailResponse = createResponse();
    await getProductById({ params: { id: product.insertId } }, detailResponse);
    assert.equal(detailResponse.statusCode, 200, JSON.stringify(detailResponse.body));
    assert.equal(Number(detailResponse.body.totalPurchased), 15);
    assert.equal(Number(detailResponse.body.totalSold), 7);
    assert.equal(dateOnly(detailResponse.body.lastPurchaseDate), '2026-03-01');
    assert.equal(dateOnly(detailResponse.body.lastSaleDate), '2026-05-01');
  } finally {
    if (db) await db.end();
    await admin.query(`DROP DATABASE IF EXISTS ${identifier(name)}`);
    await admin.end();
    process.env.DB_NAME = source;
  }
});
