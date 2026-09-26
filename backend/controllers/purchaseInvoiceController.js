const db = require('../config/db');
const { calculateGST, round2 } = require('../utils/gstCalculator');

async function getShopState(conn) {
  try {
    const [rows] = await conn.query('SELECT shop_state FROM business_settings ORDER BY id DESC LIMIT 1');
    return rows[0]?.shop_state || 'Tamil Nadu';
  } catch { return 'Tamil Nadu'; }
}

async function getSupplierState(conn, supplierId) {
  if (!supplierId) return '';
  try {
    const [rows] = await conn.query('SELECT state FROM suppliers WHERE id = ?', [supplierId]);
    return rows[0]?.state || '';
  } catch { return ''; }
}

function generateInvoiceNumber(id) {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `PINV-${y}${m}-${String(id).padStart(4, '0')}`;
}

async function getAllInvoices(req, res) {
  try {
    const { status, supplierId, poId, search, startDate, endDate } = req.query;
    const params = [];
    const filters = [];

    if (status) { filters.push('pi.payment_status = ?'); params.push(status); }
    if (supplierId) { filters.push('pi.supplier_id = ?'); params.push(supplierId); }
    if (poId) { filters.push('pi.purchase_order_id = ?'); params.push(poId); }
    if (startDate) { filters.push('pi.invoice_date >= ?'); params.push(startDate); }
    if (endDate) { filters.push('pi.invoice_date <= ?'); params.push(endDate); }
    if (search) {
      filters.push('(pi.invoice_number LIKE ? OR s.supplier_name LIKE ? OR po.po_number LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const [results] = await db.query(
      `SELECT pi.id, pi.invoice_number AS invoiceNumber, pi.invoice_date AS invoiceDate,
              pi.supplier_id AS supplierId, s.supplier_name AS supplierName,
              pi.purchase_order_id AS poId, po.po_number AS poNumber,
              pi.receive_id AS receiveId,
              pr.receive_number AS receiveNumber,
              CASE
                WHEN pr.receive_number LIKE 'REC-%' THEN CONCAT('GRN-', SUBSTRING(pr.receive_number, 5))
                ELSE pr.receive_number
              END AS grnNumber,
              pi.total_amount AS totalAmount, pi.gst_amount AS gstAmount,
              pi.discount_amount AS discountAmount, pi.other_charges AS otherCharges,
              pi.grand_total AS grandTotal, pi.payment_status AS paymentStatus,
              pi.notes, pi.created_at AS createdAt,
              (SELECT COALESCE(SUM(sp.paid_amount), 0) FROM supplier_payments sp WHERE sp.invoice_id = pi.id) AS paidAmount
       FROM purchase_invoices pi
       LEFT JOIN suppliers s ON s.id = pi.supplier_id
       LEFT JOIN purchase_orders po ON po.id = pi.purchase_order_id
       LEFT JOIN purchase_receives pr ON pr.id = pi.receive_id
       ${where}
       ORDER BY pi.id DESC`,
      params
    );
    res.json(results);
  } catch (err) {
    console.error('Get invoices error:', err);
    res.status(500).json({ message: 'Error fetching invoices', error: err });
  }
}

async function getInvoiceById(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      `SELECT pi.id, pi.invoice_number AS invoiceNumber, pi.invoice_date AS invoiceDate,
              pi.supplier_id AS supplierId, s.supplier_name AS supplierName,
              pi.purchase_order_id AS poId, po.po_number AS poNumber,
              pi.receive_id AS receiveId,
              pr.receive_number AS receiveNumber,
              CASE
                WHEN pr.receive_number LIKE 'REC-%' THEN CONCAT('GRN-', SUBSTRING(pr.receive_number, 5))
                ELSE pr.receive_number
              END AS grnNumber,
              pi.total_amount AS totalAmount, pi.gst_amount AS gstAmount,
              pi.discount_amount AS discountAmount, pi.other_charges AS otherCharges,
              pi.grand_total AS grandTotal, pi.payment_status AS paymentStatus,
              pi.notes, pi.created_at AS createdAt, pi.updated_at AS updatedAt
       FROM purchase_invoices pi
       LEFT JOIN suppliers s ON s.id = pi.supplier_id
       LEFT JOIN purchase_orders po ON po.id = pi.purchase_order_id
       LEFT JOIN purchase_receives pr ON pr.id = pi.receive_id
       WHERE pi.id = ?`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Invoice not found' });

    const [items] = await db.query(
      `SELECT pii.id, pii.product_id AS productId, p.product_name AS productName,
              pii.quantity, pii.purchase_rate AS purchaseRate,
              pii.gst_percent AS gstPercent, pii.discount_percent AS discountPercent,
              pii.amount
       FROM purchase_invoice_items pii
       LEFT JOIN products p ON p.id = pii.product_id
       WHERE pii.invoice_id = ?`,
      [id]
    );

    const [payments] = await db.query(
      `SELECT sp.id, sp.payment_number AS paymentNumber, sp.payment_date AS paymentDate,
              sp.paid_amount AS paidAmount, sp.payment_method AS paymentMethod,
              sp.reference_number AS referenceNumber, sp.notes, sp.created_at AS createdAt
       FROM supplier_payments sp
       WHERE sp.invoice_id = ?
       ORDER BY sp.id DESC`,
      [id]
    );

    const totalPaid = payments.reduce((sum, p) => sum + Number(p.paidAmount), 0);

    res.json({ ...rows[0], items, payments, totalPaid, balance: Number(rows[0].grandTotal) - totalPaid });
  } catch (err) {
    console.error('Get invoice by id error:', err);
    res.status(500).json({ message: 'Error fetching invoice', error: err });
  }
}

async function createInvoice(req, res) {
  const {
    invoiceNumber, invoiceDate, supplierId, poId, receiveId,
    items, totalAmount, gstAmount, discountAmount, otherCharges, grandTotal, notes
  } = req.body;

  if (!invoiceNumber) return res.status(400).json({ message: 'Invoice number is required' });
  if (!invoiceDate) return res.status(400).json({ message: 'Invoice date is required' });
  if (!supplierId) return res.status(400).json({ message: 'Supplier is required' });
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'At least one item is required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const shopState = await getShopState(conn);
    const supplierState = await getSupplierState(conn, supplierId);

    const gstCalculation = calculateGST(items.map((item) => ({
      quantity: Number(item.quantity) || 0,
      unitRate: Number(item.purchaseRate || 0),
      discountPercent: Number(item.discountPercent || 0),
      taxPercent: Number(item.gstPercent || 0),
    })), 0, shopState, supplierState);

    let calcTotal = 0;
    let calcDiscount = 0;

    for (const item of items) {
      calcTotal += Number(item.amount) || (Number(item.quantity) * Number(item.purchaseRate));
      calcDiscount += Number(item.amount) * Number(item.discountPercent || 0) / 100;
    }

    const calcGrandTotal = gstCalculation.grandTotal;

    const [headerResult] = await conn.query(
      `INSERT INTO purchase_invoices (invoice_number, invoice_date, supplier_id, po_id, receive_id, total_amount, gst_amount, cgst_amount, sgst_amount, igst_amount, discount_amount, other_charges, grand_total, payment_status, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?)`,
      [invoiceNumber, invoiceDate, supplierId, poId || null, receiveId || null,
       totalAmount || calcTotal, gstCalculation.totalTax, gstCalculation.cgst, gstCalculation.sgst, gstCalculation.igst,
       discountAmount || calcDiscount, otherCharges || 0, grandTotal || calcGrandTotal, notes || '', req.user?.id || null]
    );
    const invoiceId = headerResult.insertId;

    for (const item of items) {
      const amount = Number(item.amount) || (Number(item.quantity) * Number(item.purchaseRate));
      const pi = gstCalculation.processedItems[items.indexOf(item)] || {};
      await conn.query(
        `INSERT INTO purchase_invoice_items (invoice_id, product_id, quantity, purchase_rate, gst_percent, discount_percent, amount, cgst_amount, sgst_amount, igst_amount, taxable_amount)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [invoiceId, item.productId, item.quantity, item.purchaseRate || 0,
         item.gstPercent || 0, item.discountPercent || 0, amount,
         pi.cgst || 0, pi.sgst || 0, pi.igst || 0, pi.taxableAmount || 0]
      );
    }

    await conn.commit();
    res.status(201).json({ message: 'Invoice created successfully', invoiceId });
  } catch (err) {
    await conn.rollback();
    console.error('Create invoice error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Invoice number already exists' });
    }
    res.status(500).json({ message: 'Failed to create invoice', error: err });
  } finally {
    conn.release();
  }
}

async function updateInvoice(req, res) {
  const { id } = req.params;
  const { invoiceNumber, invoiceDate, notes } = req.body;

  if (!invoiceNumber) return res.status(400).json({ message: 'Invoice number is required' });

  try {
    const [existing] = await db.query('SELECT id FROM purchase_invoices WHERE id = ?', [id]);
    if (!existing.length) return res.status(404).json({ message: 'Invoice not found' });

    await db.query(
      `UPDATE purchase_invoices SET invoice_number = ?, invoice_date = ?, notes = ? WHERE id = ?`,
      [invoiceNumber, invoiceDate || null, notes || '', id]
    );
    res.json({ message: 'Invoice updated successfully' });
  } catch (err) {
    console.error('Update invoice error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Invoice number already exists' });
    }
    res.status(500).json({ message: 'Failed to update invoice', error: err });
  }
}

module.exports = { getAllInvoices, getInvoiceById, createInvoice, updateInvoice };
