const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const mysql = require('mysql2/promise');
const express = require('express');
const bcrypt = require('bcrypt');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

test('quotation API lifecycle on an isolated copy of the installed schema', async () => {
  const source = process.env.DB_NAME;
  const name = `quotation_test_${Date.now()}`;
  const admin = await mysql.createConnection({ host: process.env.DB_HOST, user: process.env.DB_USER, password: process.env.DB_PASSWORD });
  const identifier = (value) => '`' + value.replace(/`/g, '``') + '`';
  let db;
  let server;
  try {
    await admin.query(`CREATE DATABASE ${identifier(name)}`);
    for (const table of ['users', 'customers', 'products', 'units', 'business_settings', 'quotations', 'quotation_items', 'sales', 'sales_items', 'stock_transactions']) {
      await admin.query(`CREATE TABLE ${identifier(name)}.${identifier(table)} LIKE ${identifier(source)}.${identifier(table)}`);
    }
    process.env.DB_NAME = name;
    db = require('../config/db');
    await require('../utils/migrateQuotations')(db);
    await require('../utils/migrateQuotations')(db);
    await db.query('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', ['Test owner', 'quotation-test@example.test', await bcrypt.hash('Test-only-password-123', 4), 'OWNER']);
    await db.query('INSERT INTO business_settings (shop_name, shop_address, shop_city, shop_state, shop_pincode, shop_gstin) VALUES (?, ?, ?, ?, ?, ?)', ['Test Shop', 'Test Address', 'Chennai', 'Tamil Nadu', '600001', '33AABCS1429B1Z5']);
    const [customerColumns] = await db.query('SHOW COLUMNS FROM customers');
    const customerStatusColumn = customerColumns.some((column) => column.Field === 'status') ? 'status' : 'customer_status';
    await db.query(`INSERT INTO customers (customer_name, mobile, email, city, state, pincode, gst_number, \`${customerStatusColumn}\`) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, ['Test customer', '9876543210', 'test@test.com', 'Chennai', 'Tamil Nadu', '600001', '33AABCS1429B1Z5', 'Active']);
    const [product] = await db.query('INSERT INTO products (product_name, sku, selling_price, opening_stock) VALUES (?, ?, ?, ?)', ['Quotation test product', 'QT-TEST', 100, 20]);
    const app = express();
    app.use(express.json());
    app.use('/api', require('../routes/auth'));
    app.use('/api', require('../routes/quotations'));
    server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    let token;
    async function request(method, url, body, expected = 200) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api${url}`, {
        method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const result = await response.json();
      assert.equal(response.status, expected, `${method} ${url}: ${JSON.stringify(result)}`);
      return result;
    }
    await request('GET', '/quotations', undefined, 401);
    token = (await request('POST', '/login', { email: 'quotation-test@example.test', password: 'Test-only-password-123' })).token;
    const preview = await request('GET', '/quotations/next-number?date=2026-09-17');
    const payload = {
      quotationNumber: preview.quotationNumber, quotationDate: '2026-09-17', validUntil: '2026-10-17', customerName: 'Test customer', status: 'Draft',
      items: [{ productId: product.insertId, hsnNumber: '8205', quantity: 2, unitRate: 100, discountPercent: 10, taxPercent: 18 }]
    };
    const created = await request('POST', '/quotations', payload, 201);
    const id = created.quotationId;
    const duplicatePreview = await request('POST', '/quotations', payload, 201);
    assert.notEqual(duplicatePreview.quotationNumber, created.quotationNumber);
    let detail = await request('GET', `/quotations/${id}`);
    assert.equal(detail.items[0].hsnNumber, '8205');
    assert.equal(Number(detail.grandTotal), 212.4);
    assert.equal(Number(detail.cgstAmount), 0);
    assert.equal(Number(detail.sgstAmount), 0);
    assert.equal(Number(detail.igstAmount), 32.4);
    assert.equal((await request('GET', '/quotations?search=Test%20customer&limit=1')).total, 2);
    // An explicit place of supply must override an address/GSTIN from another state.
    const local = await request('POST', '/quotations', {
      ...payload, customerState: 'Tamilnadu', customerAddress: 'Bengaluru, Karnataka', customerGstNumber: '29AAAAA0000A1Z5'
    }, 201);
    let localDetail = await request('GET', `/quotations/${local.quotationId}`);
    assert.equal(localDetail.customerState, 'tamil nadu');
    assert.equal(Number(localDetail.cgstAmount), 16.2);
    assert.equal(Number(localDetail.sgstAmount), 16.2);
    assert.equal(Number(localDetail.igstAmount), 0);
    await request('PUT', `/quotations/${local.quotationId}`, { ...payload, customerState: 'Kerala' });
    localDetail = await request('GET', `/quotations/${local.quotationId}`);
    assert.equal(localDetail.customerState, 'kerala');
    assert.equal(Number(localDetail.cgstAmount), 0);
    assert.equal(Number(localDetail.sgstAmount), 0);
    assert.equal(Number(localDetail.igstAmount), 32.4);
    await request('DELETE', `/quotations/${local.quotationId}`);
    payload.items[0].hsnNumber = '8206';
    payload.items[0].quantity = 3;
    await request('PUT', `/quotations/${id}`, payload);
    detail = await request('GET', `/quotations/${id}`);
    assert.equal(detail.items[0].hsnNumber, '8206');
    assert.equal(Number(detail.grandTotal), 318.6);
    assert.equal(Number(detail.cgstAmount), 0);
    assert.equal(Number(detail.sgstAmount), 0);
    assert.equal(Number(detail.igstAmount), 48.6);
    await request('PUT', `/quotations/${id}/status`, { status: 'Sent' });
    await request('PUT', `/quotations/${id}/status`, { status: 'Accepted' });
    await request('PUT', `/quotations/${id}/status`, { status: 'Converted' }, 400);
    await request('POST', '/quotations', { ...payload, items: [] }, 400);
    await request('GET', '/quotations?limit=-1', undefined, 400);
    await request('PUT', '/quotations/999999/status', { status: 'Sent' }, 404);
    const sale = await request('POST', `/quotations/${id}/convert-to-sale`, { saleDate: '2026-09-17' });
    detail = await request('GET', `/quotations/${id}`);
    assert.equal(detail.status, 'Converted');
    assert.equal(detail.convertedSaleId, sale.saleId);
    const [stock] = await db.query('SELECT SUM(quantity) AS available FROM stock_transactions WHERE product_id = ?', [product.insertId]);
    assert.equal(Number(stock[0].available), 17);
    await request('POST', `/quotations/${id}/convert-to-sale`, {}, 409);
    await request('PUT', `/quotations/${id}`, payload, 409);
    await request('DELETE', `/quotations/${id}`, undefined, 409);
    await request('DELETE', `/quotations/${duplicatePreview.quotationId}`);
    await request('GET', `/quotations/${duplicatePreview.quotationId}`, undefined, 404);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    if (db) await db.end();
    await admin.query(`DROP DATABASE IF EXISTS ${identifier(name)}`);
    await admin.end();
    process.env.DB_NAME = source;
  }
});
