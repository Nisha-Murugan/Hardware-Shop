const db = require('../config/db');
const { calculateGST, round2, resolveSupplyState } = require('../utils/gstCalculator');

const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer'];

// Invoice numbers start with a payment-method based prefix, followed by the
// date and a per-day 4-digit sequence, e.g. CA-20260917-0001 for a cash sale.
// Cash -> CA-, UPI -> UPI-, Card -> CD-, Bank Transfer -> BNK-, Credit -> CRD-.
const INVOICE_PREFIXES = { Cash: 'CA', UPI: 'UPI', Card: 'CD', 'Bank Transfer': 'BNK', Credit: 'CRD' };
// Legacy INV-YYYYMMDD-#### numbers from before the prefix scheme are still
// treated as auto-generated (regenerated server-side) for backward compatibility.
const AUTO_INVOICE_PATTERN = new RegExp(`^(?:${Object.values(INVOICE_PREFIXES).join('|')}|INV)-\\d{8}-\\d{4}$`);

function invoicePrefixFor(method) {
  return INVOICE_PREFIXES[method] || INVOICE_PREFIXES.Cash;
}

async function getShopState(conn) {
  try {
    const [rows] = await conn.query('SELECT shop_state FROM business_settings ORDER BY id DESC LIMIT 1');
    return rows[0]?.shop_state || 'Tamil Nadu';
  } catch {
    return 'Tamil Nadu';
  }
}

async function resolveCustomerState(conn, customerId, customerState, customerAddress, customerGstNumber, fallbackName) {
  const direct = resolveSupplyState(customerState, customerAddress, customerGstNumber);
  if (direct) return direct;
  if (customerId) {
    try {
      const [rows] = await conn.query('SELECT state, gst_state, address, gst_number FROM customers WHERE id = ?', [customerId]);
      if (rows.length) {
        return resolveSupplyState(rows[0].state, rows[0].address, rows[0].gst_number)
          || rows[0].gst_state || rows[0].state || '';
      }
    } catch { /* fall through */ }
  }
  if (fallbackName) {
    try {
      const [rows] = await conn.query('SELECT state, address, gst_number FROM customers WHERE customer_name = ? ORDER BY id DESC LIMIT 1', [fallbackName]);
      if (rows.length) return resolveSupplyState(rows[0].state, rows[0].address, rows[0].gst_number);
    } catch { /* fall through */ }
  }
  return '';
}

async function generateInvoiceNumber(conn, saleDate, method = 'Cash') {
  const day = new Date(saleDate || Date.now()).toISOString().split('T')[0].replace(/-/g, '');
  const prefix = invoicePrefixFor(method);
  const [rows] = await conn.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(invoice_number, '-', -1) AS UNSIGNED)), 0) + 1 AS next_num
     FROM sales WHERE invoice_number LIKE ?`,
    [`${prefix}-${day}-%`]
  );
  return `${prefix}-${day}-${String(rows[0]?.next_num || 1).padStart(4, '0')}`;
}

function paymentStatusFor(grandTotal, paidAmount, method) {
  const paid = round2(paidAmount);
  const total = round2(grandTotal);
  if (paid >= total && total > 0) return 'Paid';
  if (paid > 0) return 'Partial';
  if (method === 'Credit') return 'Credit';
  return 'Unpaid';
}

async function getNextInvoiceNumber(req, res) {
  try {
    const saleDate = req.query.date || new Date().toISOString().split('T')[0];
    const method = PAYMENT_METHODS.includes(req.query.method) ? req.query.method : 'Cash';
    const invoiceNumber = await generateInvoiceNumber(db, saleDate, method);
    res.json({ invoiceNumber });
  } catch (err) {
    console.error('Next invoice number error:', err);
    res.status(500).json({ message: 'Failed to generate invoice number' });
  }
}

async function getAllSales(req, res) {
  try {
    const { search = '', paymentStatus = '', dateFrom = '', dateTo = '', page = 1, limit = 50 } = req.query;
    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (s.invoice_number LIKE ? OR s.customer_name LIKE ? OR c.customer_name LIKE ? OR s.customer_mobile LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }
    if (paymentStatus) {
      where += ' AND s.payment_status = ?';
      params.push(paymentStatus);
    }
    if (dateFrom) {
      where += ' AND s.sale_date >= ?';
      params.push(dateFrom);
    }
    if (dateTo) {
      where += ' AND s.sale_date <= ?';
      params.push(dateTo);
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(200, Math.max(1, Number(limit) || 50));
    const offset = (pageNum - 1) * limitNum;

    const [rows] = await db.query(
      `SELECT
        s.id,
        s.sale_date AS saleDate,
        s.invoice_number AS invoiceNumber,
        s.customer_id AS customerId,
        COALESCE(c.customer_name, s.customer_name) AS customerName,
        s.customer_mobile AS customerMobile,
        s.customer_state AS customerState,
        s.subtotal,
        s.discount_amount AS discountAmount,
        s.tax_amount AS taxAmount,
        s.cgst_amount AS cgstAmount,
        s.sgst_amount AS sgstAmount,
        s.igst_amount AS igstAmount,
        s.total_amount AS totalAmount,
        s.total_amount AS grandTotal,
        s.paid_amount AS paidAmount,
        ROUND(COALESCE(s.total_amount, 0) - COALESCE(s.paid_amount, 0), 2) AS balanceAmount,
        s.payment_method AS paymentMethod,
        s.payment_status AS paymentStatus,
        s.notes,
        s.created_at AS createdAt,
        (SELECT COUNT(*) FROM sales_items si WHERE si.sale_id = s.id) AS itemCount,
        (SELECT COALESCE(SUM(si.quantity), 0) FROM sales_items si WHERE si.sale_id = s.id) AS totalQty
       FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       ${where}
       ORDER BY s.sale_date DESC, s.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    const [countRows] = await db.query(
      `SELECT COUNT(*) AS total FROM sales s LEFT JOIN customers c ON c.id = s.customer_id ${where}`,
      params
    );

    const [summaryRows] = await db.query(
      `SELECT
        SUM(CASE WHEN sale_date = CURDATE() THEN total_amount ELSE 0 END) AS todayValue,
        SUM(CASE WHEN sale_date = CURDATE() THEN 1 ELSE 0 END) AS todayCount,
        SUM(CASE WHEN sale_date >= DATE_FORMAT(CURDATE(), '%Y-%m-01') THEN total_amount ELSE 0 END) AS monthValue,
        SUM(CASE WHEN payment_status IN ('Partial', 'Credit', 'Unpaid')
          THEN GREATEST(COALESCE(total_amount, 0) - COALESCE(paid_amount, 0), 0) ELSE 0 END) AS pendingDues,
        SUM(CASE WHEN payment_status IN ('Partial', 'Credit', 'Unpaid') THEN 1 ELSE 0 END) AS pendingCount
       FROM sales`
    );

    const summary = summaryRows[0] || {};
    res.json({
      data: rows,
      total: countRows[0]?.total || 0,
      page: pageNum,
      limit: limitNum,
      summary: {
        todayValue: Number(summary.todayValue) || 0,
        todayCount: Number(summary.todayCount) || 0,
        monthValue: Number(summary.monthValue) || 0,
        pendingDues: Number(summary.pendingDues) || 0,
        pendingCount: Number(summary.pendingCount) || 0,
      },
    });
  } catch (err) {
    console.error('Get sales error:', err);
    res.status(500).json({ message: 'Error fetching sales' });
  }
}

async function getSaleById(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      `SELECT
        s.id,
        s.sale_date AS saleDate,
        s.invoice_number AS invoiceNumber,
        s.customer_id AS customerId,
        COALESCE(c.customer_name, s.customer_name) AS customerName,
        COALESCE(s.customer_mobile, c.mobile) AS customerMobile,
        COALESCE(c.email, '') AS customerEmail,
        COALESCE(c.address, '') AS customerAddress,
        COALESCE(c.city, '') AS customerCity,
        s.customer_state AS customerState,
        COALESCE(c.gst_number, '') AS customerGstNumber,
        s.salesman_id AS salesmanId,
        COALESCE(NULLIF(TRIM(u.username), ''), u.name) AS salesmanName,
        s.subtotal,
        s.discount_amount AS discountAmount,
        s.tax_amount AS taxAmount,
        s.cgst_amount AS cgstAmount,
        s.sgst_amount AS sgstAmount,
        s.igst_amount AS igstAmount,
        s.total_amount AS totalAmount,
        s.total_amount AS grandTotal,
        s.paid_amount AS paidAmount,
        ROUND(COALESCE(s.total_amount, 0) - COALESCE(s.paid_amount, 0), 2) AS balanceAmount,
        s.payment_method AS paymentMethod,
        s.payment_status AS paymentStatus,
        s.notes,
        s.created_at AS createdAt
       FROM sales s
       LEFT JOIN customers c ON c.id = s.customer_id
       LEFT JOIN users u ON u.id = s.salesman_id
       WHERE s.id = ?`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Sale not found' });

    const [items] = await db.query(
      `SELECT
        si.id AS itemId,
        si.product_id AS productId,
        p.product_name AS productName,
        p.sku,
        p.hsn_number AS hsnNumber,
        un.unit_name AS unitName,
        si.quantity,
        si.selling_rate AS sellingRate,
        si.selling_rate AS unitRate,
        si.discount_percent AS discountPercent,
        si.tax_percent AS taxPercent,
        si.cgst_amount AS cgstAmount,
        si.sgst_amount AS sgstAmount,
        si.igst_amount AS igstAmount,
        si.taxable_amount AS taxableAmount,
        COALESCE(si.amount, (si.taxable_amount + si.cgst_amount + si.sgst_amount + si.igst_amount)) AS amount
       FROM sales_items si
       LEFT JOIN products p ON p.id = si.product_id
       LEFT JOIN units un ON un.id = p.unit_id
       WHERE si.sale_id = ?
       ORDER BY si.id ASC`,
      [id]
    );

    let payments = [];
    try {
      const [payRows] = await db.query(
        `SELECT id, payment_date AS paymentDate, amount, payment_method AS paymentMethod, notes
         FROM sales_payments WHERE sale_id = ? ORDER BY payment_date ASC, id ASC`,
        [id]
      );
      payments = payRows;
    } catch { payments = []; }

    res.json({ ...rows[0], items, payments });
  } catch (err) {
    console.error('Get sale by id error:', err);
    res.status(500).json({ message: 'Error fetching sale' });
  }
}

async function createSale(req, res) {
  let conn;
  try {
    const {
      saleDate,
      customerId = null,
      customerName = '',
      customerMobile = '',
      customerState = '',
      customerAddress = '',
      customerGstNumber = '',
      salesmanId = null,
      invoiceNumber: customInvoice,
      paymentMethod = 'Cash',
      paidAmount,
      notes = '',
      items = [],
    } = req.body;

    if (!saleDate) return res.status(400).json({ message: 'Sale date is required' });
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'At least one item is required' });
    }
    if (paymentMethod && !PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({ message: 'Invalid payment method' });
    }

    for (const item of items) {
      const quantity = Number(item.quantity);
      const rate = Number(item.sellingRate ?? item.unitRate ?? 0);
      if (!item.productId || !Number.isFinite(quantity) || quantity <= 0) {
        return res.status(400).json({ message: 'Each item needs a valid product and quantity greater than 0' });
      }
      if (!Number.isFinite(rate) || rate < 0) {
        return res.status(400).json({ message: 'Each item needs a valid non-negative selling rate' });
      }
    }

    conn = await db.getConnection();
    const [lock] = await conn.query("SELECT GET_LOCK('sale_invoice', 10) AS acquired");
    if (Number(lock[0]?.acquired) !== 1) return res.status(503).json({ message: 'Please retry saving the sale' });
    await conn.beginTransaction();

    // Auto-generated numbers (matching the payment-method prefix scheme) are
    // always regenerated here so the prefix and sequence follow the chosen
    // payment method, even if the client fetched a stale preview number.
    const invoiceNumber = !customInvoice || AUTO_INVOICE_PATTERN.test(String(customInvoice).trim())
      ? await generateInvoiceNumber(conn, saleDate, paymentMethod)
      : String(customInvoice).trim();

    const shopState = await getShopState(conn);
    const supplyState = await resolveCustomerState(conn, customerId, customerState, customerAddress, customerGstNumber, customerName);

    const normalized = items.map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity),
      unitRate: Number(item.sellingRate ?? item.unitRate ?? 0),
      discountPercent: Number(item.discountPercent) || 0,
      taxPercent: Number(item.taxPercent ?? item.gstPercent ?? 0),
    }));

    const gst = calculateGST(
      normalized.map((i) => ({ quantity: i.quantity, unitRate: i.unitRate, discountPercent: i.discountPercent, taxPercent: i.taxPercent })),
      0, shopState, supplyState
    );

    let subtotal = 0;
    let discountTotal = 0;
    for (const i of normalized) {
      const base = round2(i.quantity * i.unitRate);
      const disc = round2(base * (i.discountPercent / 100));
      subtotal = round2(subtotal + base);
      discountTotal = round2(discountTotal + disc);
    }

    const grandTotal = round2(gst.grandTotal);
    let paid = paidAmount === undefined || paidAmount === null || paidAmount === ''
      ? (paymentMethod === 'Credit' ? 0 : grandTotal)
      : round2(Number(paidAmount));
    if (!Number.isFinite(paid) || paid < 0) {
      await conn.rollback();
      return res.status(400).json({ message: 'Paid amount must be zero or more' });
    }
    if (paid > grandTotal) {
      await conn.rollback();
      return res.status(400).json({ message: `Paid amount cannot exceed invoice total of ₹${grandTotal}` });
    }
    const paymentStatus = paymentStatusFor(grandTotal, paid, paymentMethod);

    let resolvedCustomerName = customerName || '';
    let resolvedMobile = customerMobile || '';
    if (customerId) {
      const [cRows] = await conn.query('SELECT customer_name, mobile FROM customers WHERE id = ?', [customerId]);
      if (!cRows.length) {
        await conn.rollback();
        return res.status(400).json({ message: 'Selected customer no longer exists' });
      }
      resolvedCustomerName = resolvedCustomerName || cRows[0].customer_name || '';
      resolvedMobile = resolvedMobile || cRows[0].mobile || '';
    }
    if (!resolvedCustomerName) resolvedCustomerName = 'Walk-in Customer';

    const [header] = await conn.query(
      `INSERT INTO sales
        (sale_date, invoice_number, customer_id, customer_name, customer_mobile, customer_state,
         salesman_id, subtotal, discount_amount, tax_amount, cgst_amount, sgst_amount, igst_amount,
         total_amount, paid_amount, payment_method, payment_status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [saleDate, invoiceNumber, customerId || null, resolvedCustomerName, resolvedMobile, supplyState,
       salesmanId || null, subtotal, discountTotal, gst.totalTax, gst.cgst, gst.sgst, gst.igst,
       grandTotal, paid, paymentMethod, paymentStatus, notes || '']
    );
    const saleId = header.insertId;

    for (let i = 0; i < normalized.length; i++) {
      const item = normalized[i];
      const [productRows] = await conn.query(
        'SELECT id, product_name, opening_stock FROM products WHERE id = ? FOR UPDATE', [item.productId]
      );
      if (!productRows.length) {
        await conn.rollback();
        return res.status(400).json({ message: `Product id ${item.productId} not found` });
      }
      const [stockRows] = await conn.query(
        'SELECT COALESCE(SUM(quantity), ?) AS available FROM stock_transactions WHERE product_id = ?',
        [productRows[0].opening_stock ?? 0, item.productId]
      );
      const available = Number(stockRows[0]?.available || 0);
      if (available < item.quantity) {
        await conn.rollback();
        return res.status(400).json({
          message: `Insufficient stock for "${productRows[0].product_name}" — available ${available}, needed ${item.quantity}`,
        });
      }
      const pi = gst.processedItems[i] || {};
      const lineTotal = round2((pi.taxableAmount || 0) + (pi.totalTax || 0));
      await conn.query(
        `INSERT INTO sales_items
          (sale_id, product_id, quantity, selling_rate, discount_percent, tax_percent,
           cgst_amount, sgst_amount, igst_amount, taxable_amount, amount)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [saleId, item.productId, item.quantity, item.unitRate, item.discountPercent, item.taxPercent,
         pi.cgst || 0, pi.sgst || 0, pi.igst || 0, pi.taxableAmount || 0, lineTotal]
      );
      const [count] = await conn.query('SELECT COUNT(*) AS count FROM stock_transactions WHERE product_id = ?', [item.productId]);
      if (!Number(count[0]?.count)) {
        await conn.query(
          `INSERT INTO stock_transactions (product_id, transaction_type, quantity, reference_type, transaction_date, remarks)
           VALUES (?, 'Adjustment', ?, 'Opening', ?, 'Opening stock carried into ledger')`,
          [item.productId, productRows[0].opening_stock ?? 0, saleDate]
        );
      }
      await conn.query(
        `INSERT INTO stock_transactions
          (product_id, transaction_type, quantity, reference_type, reference_id, transaction_date, remarks)
         VALUES (?, 'Sales', ?, 'Sales', ?, ?, ?)`,
        [item.productId, -item.quantity, saleId, saleDate, `Sale ${invoiceNumber} · ${resolvedCustomerName}`]
      );
    }

    if (paid > 0) {
      await conn.query(
        `INSERT INTO sales_payments (sale_id, payment_date, amount, payment_method, notes)
         VALUES (?, ?, ?, ?, ?)`,
        [saleId, saleDate, paid, paymentMethod === 'Credit' ? 'Cash' : paymentMethod, 'Collected at billing counter']
      );
    }

    await conn.commit();
    res.status(201).json({ message: 'Sale billed successfully', saleId, invoiceNumber, paymentStatus, balanceAmount: round2(grandTotal - paid) });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Create sale error:', err);
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Invoice number already exists — please retry' });
    res.status(500).json({ message: 'Failed to record sale' });
  } finally {
    if (conn) {
      try { await conn.query("SELECT RELEASE_LOCK('sale_invoice')"); } finally { conn.release(); }
    }
  }
}

async function recordPayment(req, res) {
  let conn;
  try {
    const { id } = req.params;
    const { amount, paymentMethod = 'Cash', paymentDate = new Date().toISOString().split('T')[0], notes = '' } = req.body;
    const payAmount = round2(Number(amount));
    if (!Number.isFinite(payAmount) || payAmount <= 0) {
      return res.status(400).json({ message: 'Collection amount must be greater than 0' });
    }
    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({ message: 'Invalid payment method for collection' });
    }
    conn = await db.getConnection();
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT id, total_amount, paid_amount FROM sales WHERE id = ? FOR UPDATE', [id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Sale not found' });
    }
    const balance = round2(Number(rows[0].total_amount) - Number(rows[0].paid_amount));
    if (payAmount > balance + 0.001) {
      await conn.rollback();
      return res.status(400).json({ message: `Collection cannot exceed pending balance of ₹${balance}` });
    }
    await conn.query(
      'INSERT INTO sales_payments (sale_id, payment_date, amount, payment_method, notes) VALUES (?, ?, ?, ?, ?)',
      [id, paymentDate, payAmount, paymentMethod, notes || '']
    );
    const newPaid = round2(Number(rows[0].paid_amount) + payAmount);
    const newBalance = round2(Number(rows[0].total_amount) - newPaid);
    const status = newBalance <= 0.005 ? 'Paid' : 'Partial';
    await conn.query('UPDATE sales SET paid_amount = ?, payment_status = ? WHERE id = ?', [newPaid, status, id]);
    await conn.commit();
    res.json({ message: 'Payment collected successfully', paidAmount: newPaid, balanceAmount: newBalance < 0.01 ? 0 : newBalance, paymentStatus: status });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Record sale payment error:', err);
    res.status(500).json({ message: 'Failed to record payment' });
  } finally {
    if (conn) conn.release();
  }
}

async function deleteSale(req, res) {
  let conn;
  try {
    const { id } = req.params;
    conn = await db.getConnection();
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT id, invoice_number FROM sales WHERE id = ? FOR UPDATE', [id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Sale not found' });
    }
    await conn.query(`DELETE FROM stock_transactions WHERE reference_id = ? AND reference_type IN ('Sales', 'Sale')`, [id]);
    await conn.query('DELETE FROM sales_payments WHERE sale_id = ?', [id]);
    await conn.query('DELETE FROM sales WHERE id = ?', [id]);
    await conn.commit();
    res.json({ message: `Sale ${rows[0].invoice_number || `#${id}`} deleted and stock restored` });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Delete sale error:', err);
    res.status(500).json({ message: 'Failed to delete sale' });
  } finally {
    if (conn) conn.release();
  }
}

module.exports = { getAllSales, getSaleById, getNextInvoiceNumber, createSale, recordPayment, deleteSale };
