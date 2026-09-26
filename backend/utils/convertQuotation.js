const { randomUUID } = require('crypto');

// Supports both the checked-in legacy schema and the newer installed sales schema.
async function convertQuotation(conn, id, saleDate) {
  const reject = (status, message) => { const err = new Error(message); err.status = status; throw err; };
  const [rows] = await conn.query('SELECT * FROM quotations WHERE id = ? FOR UPDATE', [id]);
  if (!rows.length) reject(404, 'Quotation not found');
  const quote = rows[0];
  if (quote.status === 'Converted' || quote.converted_sale_id) reject(409, 'Quotation has already been converted');
  if (['Rejected', 'Expired'].includes(quote.status)) reject(409, 'Rejected or expired quotations cannot be converted');
  const [items] = await conn.query('SELECT * FROM quotation_items WHERE quotation_id = ? ORDER BY product_id', [id]);
  if (!items.length) reject(400, 'Quotation has no items to convert');
  const required = new Map();
  for (const item of items) required.set(item.product_id, (required.get(item.product_id) || 0) + Number(item.quantity));
  for (const [productId, quantity] of required) {
    const [products] = await conn.query('SELECT id, product_name, opening_stock FROM products WHERE id = ? FOR UPDATE', [productId]);
    if (!products.length) reject(400, 'Quotation product no longer exists');
    const [stock] = await conn.query('SELECT COALESCE(SUM(quantity), ?) AS available FROM stock_transactions WHERE product_id = ?', [products[0].opening_stock, productId]);
    if (!Number.isFinite(quantity) || quantity <= 0 || Number(stock[0].available) < quantity) {
      reject(400, `Insufficient stock for ${products[0].product_name}`);
    }
  }
  const [saleColumns] = await conn.query('SHOW COLUMNS FROM sales');
  const [itemColumns] = await conn.query('SHOW COLUMNS FROM sales_items');
  const [stockColumns] = await conn.query('SHOW COLUMNS FROM stock_transactions');
  // Converted sales are Credit sales, so use the Credit invoice prefix (CRD-).
  const invoiceNumber = `CRD-${saleDate.replace(/-/g, '')}-${randomUUID()}`;
  const sale = {
    sale_date: saleDate, customer_id: quote.customer_id, salesman_id: quote.salesman_id,
    customer_name: quote.customer_name, invoice_number: invoiceNumber,
    subtotal: quote.subtotal, discount_amount: quote.discount_amount, tax_amount: quote.tax_amount,
    cgst_amount: quote.cgst_amount || 0, sgst_amount: quote.sgst_amount || 0, igst_amount: quote.igst_amount || 0,
    grand_total: quote.grand_total, total_amount: quote.grand_total, paid_amount: 0,
    balance: quote.grand_total, payment_method: 'Credit', payment_status: 'Credit',
    notes: `Converted from Quotation #${quote.quotation_number}. ${quote.notes || ''}`
  };
  const pick = (record, columns) => Object.fromEntries(columns.filter(c => Object.hasOwn(record, c.Field)).map(c => [c.Field, record[c.Field]]));
  const [result] = await conn.query('INSERT INTO sales SET ?', [pick(sale, saleColumns)]);
  const saleId = result.insertId;
  const stockType = stockColumns.find(c => c.Field === 'transaction_type').Type.includes("'Sale'") ? 'Sale' : 'Sales';
  for (const item of items) {
    await conn.query('INSERT INTO sales_items SET ?', [pick({
      sale_id: saleId, product_id: item.product_id, quantity: item.quantity,
      selling_rate: item.unit_rate, discount_percent: item.discount_percent,
      tax_percent: item.tax_percent, amount: item.amount
    }, itemColumns)]);
    // Legacy databases may have opening stock without an opening transaction.
    const [count] = await conn.query('SELECT COUNT(*) AS count FROM stock_transactions WHERE product_id = ?', [item.product_id]);
    if (!Number(count[0].count)) {
      const [product] = await conn.query('SELECT opening_stock FROM products WHERE id = ?', [item.product_id]);
      await conn.query(`INSERT INTO stock_transactions (product_id, transaction_type, quantity, reference_type, transaction_date, remarks)
        VALUES (?, 'Adjustment', ?, 'Opening', ?, 'Opening stock carried into ledger')`, [item.product_id, product[0].opening_stock, saleDate]);
    }
    await conn.query(`INSERT INTO stock_transactions (product_id, transaction_type, quantity, reference_type, reference_id, transaction_date, remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?)`, [item.product_id, stockType, -Number(item.quantity), stockType, saleId, saleDate, `Sale #${invoiceNumber}`]);
  }
  await conn.query("UPDATE quotations SET status = 'Converted', converted_sale_id = ? WHERE id = ?", [saleId, id]);
  return { saleId, invoiceNumber };
}

module.exports = convertQuotation;
