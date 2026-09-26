const db = require('../config/db');

function generatePaymentNumber(id) {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `SPAY-${y}${m}-${String(id).padStart(4, '0')}`;
}

async function getPaymentsByInvoice(req, res) {
  try {
    const { invoiceId } = req.query;
    const [results] = await db.query(
      `SELECT sp.id, sp.payment_number AS paymentNumber, sp.supplier_id AS supplierId,
              s.supplier_name AS supplierName, sp.invoice_id AS invoiceId,
              pi.invoice_number AS invoiceNumber, sp.payment_date AS paymentDate,
              sp.invoice_amount AS invoiceAmount, sp.paid_amount AS paidAmount,
              sp.payment_method AS paymentMethod, sp.reference_number AS referenceNumber,
              sp.notes, sp.created_at AS createdAt
       FROM supplier_payments sp
       LEFT JOIN suppliers s ON s.id = sp.supplier_id
       LEFT JOIN purchase_invoices pi ON pi.id = sp.invoice_id
       WHERE sp.invoice_id = ?
       ORDER BY sp.id DESC`,
      [invoiceId]
    );
    res.json(results);
  } catch (err) {
    console.error('Get payments error:', err);
    res.status(500).json({ message: 'Error fetching payments', error: err });
  }
}

async function getPaymentsBySupplier(req, res) {
  try {
    const { supplierId } = req.query;
    if (!supplierId) return res.status(400).json({ message: 'Supplier ID is required' });

    const [invoices] = await db.query(
      `SELECT pi.id, pi.invoice_number AS invoiceNumber, pi.invoice_date AS invoiceDate,
              pi.grand_total AS grandTotal,
              COALESCE((SELECT SUM(sp.paid_amount) FROM supplier_payments sp WHERE sp.invoice_id = pi.id), 0) AS paidAmount
       FROM purchase_invoices pi
       WHERE pi.supplier_id = ? AND pi.payment_status != 'Cancelled'
       ORDER BY pi.invoice_date DESC`,
      [supplierId]
    );

    const summary = invoices.map(inv => ({
      ...inv,
      balance: Number(inv.grandTotal) - Number(inv.paidAmount),
      paymentStatus: Number(inv.paidAmount) >= Number(inv.grandTotal) ? 'Paid' :
        Number(inv.paidAmount) > 0 ? 'Partially Paid' : 'Pending'
    }));

    const totalInvoice = invoices.reduce((s, i) => s + Number(i.grandTotal), 0);
    const totalPaid = invoices.reduce((s, i) => s + Number(i.paidAmount), 0);

    res.json({ invoices: summary, totalInvoice, totalPaid, totalBalance: totalInvoice - totalPaid });
  } catch (err) {
    console.error('Get supplier payments error:', err);
    res.status(500).json({ message: 'Error fetching supplier payments', error: err });
  }
}

async function createPayment(req, res) {
  const { supplierId, invoiceId, paymentDate, invoiceAmount, paidAmount, paymentMethod, referenceNumber, notes } = req.body;

  if (!supplierId) return res.status(400).json({ message: 'Supplier is required' });
  if (!invoiceId) return res.status(400).json({ message: 'Invoice is required' });
  if (!paymentDate) return res.status(400).json({ message: 'Payment date is required' });
  if (!paidAmount || Number(paidAmount) <= 0) return res.status(400).json({ message: 'Paid amount must be greater than 0' });
  if (!paymentMethod) return res.status(400).json({ message: 'Payment method is required' });

  const VALID_METHODS = ['Cash', 'Bank Transfer', 'UPI', 'Cheque'];
  if (!VALID_METHODS.includes(paymentMethod)) {
    return res.status(400).json({ message: 'Invalid payment method' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [invoiceRows] = await conn.query(
      'SELECT grand_total AS grandTotal, payment_status AS paymentStatus FROM purchase_invoices WHERE id = ?',
      [invoiceId]
    );
    if (!invoiceRows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Invoice not found' });
    }
    if (invoiceRows[0].paymentStatus === 'Cancelled') {
      await conn.rollback();
      return res.status(400).json({ message: 'Cannot pay a cancelled invoice' });
    }

    const [existingPayments] = await conn.query(
      'SELECT COALESCE(SUM(paid_amount), 0) AS totalPaid FROM supplier_payments WHERE invoice_id = ?',
      [invoiceId]
    );
    const totalPaid = Number(existingPayments[0].totalPaid);
    const grandTotal = Number(invoiceRows[0].grandTotal);
    const payNow = Number(paidAmount);

    if (totalPaid + payNow > grandTotal) {
      await conn.rollback();
      return res.status(400).json({ message: `Payment exceeds invoice balance. Balance: ₹${(grandTotal - totalPaid).toFixed(2)}` });
    }

    const [countResult] = await conn.query('SELECT COUNT(*) AS cnt FROM supplier_payments');
    const paymentNumber = generatePaymentNumber(countResult[0].cnt + 1);

    await conn.query(
      `INSERT INTO supplier_payments (payment_number, supplier_id, invoice_id, payment_date, invoice_amount, paid_amount, payment_method, reference_number, notes, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [paymentNumber, supplierId, invoiceId, paymentDate, grandTotal, payNow,
       paymentMethod, referenceNumber || '', notes || '', req.user?.id || null]
    );

    const newTotalPaid = totalPaid + payNow;
    let newStatus = 'Pending';
    if (newTotalPaid >= grandTotal) newStatus = 'Paid';
    else if (newTotalPaid > 0) newStatus = 'Partially Paid';

    await conn.query('UPDATE purchase_invoices SET payment_status = ? WHERE id = ?', [newStatus, invoiceId]);

    await conn.commit();
    res.status(201).json({ message: 'Payment recorded successfully', paymentNumber });
  } catch (err) {
    await conn.rollback();
    console.error('Create payment error:', err);
    res.status(500).json({ message: 'Failed to record payment', error: err });
  } finally {
    conn.release();
  }
}

module.exports = { getPaymentsByInvoice, getPaymentsBySupplier, createPayment };
