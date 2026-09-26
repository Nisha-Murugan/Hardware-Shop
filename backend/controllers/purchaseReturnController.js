const db = require('../config/db');

function generateReturnNumber(id) {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `PRT-${y}${m}-${String(id).padStart(4, '0')}`;
}

async function getAllReturns(req, res) {
  try {
    const { supplierId, status, search, startDate, endDate } = req.query;
    const params = [];
    const filters = [];

    if (supplierId) { filters.push('pr.supplier_id = ?'); params.push(supplierId); }
    if (status) { filters.push('pr.status = ?'); params.push(status); }
    if (startDate) { filters.push('pr.return_date >= ?'); params.push(startDate); }
    if (endDate) { filters.push('pr.return_date <= ?'); params.push(endDate); }
    if (search) {
      filters.push('(pr.return_number LIKE ? OR s.supplier_name LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const [results] = await db.query(
      `SELECT pr.id, pr.return_number AS returnNumber, pr.return_date AS returnDate,
              pr.supplier_id AS supplierId, s.supplier_name AS supplierName,
              pr.po_id AS poId, po.po_number AS poNumber,
              pr.invoice_id AS invoiceId, pi.invoice_number AS invoiceNumber,
              pr.reason, pr.notes, pr.status, pr.total_amount AS totalAmount,
              pr.created_at AS createdAt
       FROM purchase_returns pr
       LEFT JOIN suppliers s ON s.id = pr.supplier_id
       LEFT JOIN purchase_orders po ON po.id = pr.po_id
       LEFT JOIN purchase_invoices pi ON pi.id = pr.invoice_id
       ${where}
       ORDER BY pr.id DESC`,
      params
    );
    res.json(results);
  } catch (err) {
    console.error('Get returns error:', err);
    res.status(500).json({ message: 'Error fetching returns', error: err });
  }
}

async function getReturnById(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      `SELECT pr.id, pr.return_number AS returnNumber, pr.return_date AS returnDate,
              pr.supplier_id AS supplierId, s.supplier_name AS supplierName,
              pr.po_id AS poId, po.po_number AS poNumber,
              pr.invoice_id AS invoiceId, pi.invoice_number AS invoiceNumber,
              pr.reason, pr.notes, pr.status, pr.total_amount AS totalAmount,
              pr.created_at AS createdAt
       FROM purchase_returns pr
       LEFT JOIN suppliers s ON s.id = pr.supplier_id
       LEFT JOIN purchase_orders po ON po.id = pr.po_id
       LEFT JOIN purchase_invoices pi ON pi.id = pr.invoice_id
       WHERE pr.id = ?`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Return not found' });

    const [items] = await db.query(
      `SELECT pri.id, pri.product_id AS productId, p.product_name AS productName,
              pri.quantity, pri.purchase_rate AS purchaseRate, pri.amount
       FROM purchase_return_items pri
       LEFT JOIN products p ON p.id = pri.product_id
       WHERE pri.return_id = ?`,
      [id]
    );

    res.json({ ...rows[0], items });
  } catch (err) {
    console.error('Get return by id error:', err);
    res.status(500).json({ message: 'Error fetching return', error: err });
  }
}

async function createReturn(req, res) {
  const { returnDate, supplierId, poId, invoiceId, sourceType = 'PO', sourceReceiveId = null, reason, notes, items } = req.body;

  if (!returnDate) return res.status(400).json({ message: 'Return date is required' });
  if (!supplierId) return res.status(400).json({ message: 'Supplier is required' });
  if (!reason || !String(reason).trim()) return res.status(400).json({ message: 'Return reason is required' });
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'At least one item is required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [countResult] = await conn.query('SELECT COUNT(*) AS cnt FROM purchase_returns');
    const returnNumber = generateReturnNumber(countResult[0].cnt + 1);

    let totalAmount = 0;
    for (const item of items) {
      if (!item.productId || !item.quantity || item.quantity <= 0) {
        await conn.rollback();
        return res.status(400).json({ message: 'Each item needs valid product and quantity > 0' });
      }
      totalAmount += Number(item.quantity) * Number(item.purchaseRate || 0);
    }

      const [headerResult] = await conn.query(
      `INSERT INTO purchase_returns (return_number, return_date, supplier_id, po_id, invoice_id, source_type, source_receive_id, reason, notes, status, total_amount, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?)`,
      [returnNumber, returnDate, supplierId, poId || null, invoiceId || null, sourceType, sourceReceiveId,
       String(reason).trim(), notes || '', totalAmount, req.user?.id || null]
    );
    const returnId = headerResult.insertId;

    for (const item of items) {
      const amount = Number(item.quantity) * Number(item.purchaseRate || 0);
      await conn.query(
        `INSERT INTO purchase_return_items (return_id, product_id, quantity, purchase_rate, amount, receive_item_id, po_item_id, tax_percent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [returnId, item.productId, item.quantity, item.purchaseRate || 0, amount,
         item.receiveItemId || null, item.poItemId || null, item.taxPercent || 0]
      );
      // Stock is reduced only when the return is confirmed (see confirmReturn),
      // so creating a Pending return does not touch stock or received quantities.
    }

    await conn.commit();
    res.status(201).json({ message: 'Purchase return created successfully', returnId, returnNumber });
  } catch (err) {
    await conn.rollback();
    console.error('Create return error:', err);
    res.status(500).json({ message: 'Failed to create purchase return', error: err });
  } finally {
    conn.release();
  }
}

async function confirmReturn(req, res) {
  const { id } = req.params;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      `SELECT id, return_number AS returnNumber, return_date AS returnDate,
              po_id AS poId, reason, status
        FROM purchase_returns WHERE id = ?`,
      [id]
    );
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Return not found' });
    }
    if (rows[0].status !== 'Pending') {
      await conn.rollback();
      return res.status(400).json({ message: 'Return not found or already confirmed' });
    }
    const header = rows[0];

    const [items] = await conn.query(
      `SELECT pri.id, pri.product_id AS productId, pri.quantity,
              pri.receive_item_id AS receiveItemId, pri.po_item_id AS poItemId,
              pri.purchase_rate AS purchaseRate
       FROM purchase_return_items pri
       WHERE pri.return_id = ? FOR UPDATE`,
      [id]
    );

    for (const item of items) {
      const quantity = Number(item.quantity);
      if (!item.receiveItemId) {
        await conn.rollback();
        return res.status(400).json({ message: 'Return item is missing its GRN line reference' });
      }
      const [sourceRows] = await conn.query(
        `SELECT pri.received_quantity AS receivedQuantity,
                pri.returned_quantity AS returnedQuantity,
                pri.product_id AS productId
         FROM purchase_receive_items pri
         WHERE pri.id = ? FOR UPDATE`,
        [item.receiveItemId]
      );
      if (!sourceRows.length || String(sourceRows[0].productId) !== String(item.productId)) {
        await conn.rollback();
        return res.status(400).json({ message: 'Invalid GRN product line' });
      }
      const returnable = Number(sourceRows[0].receivedQuantity || 0) - Number(sourceRows[0].returnedQuantity || 0);
      if (quantity > returnable) {
        await conn.rollback();
        return res.status(400).json({ message: `Return quantity exceeds returnable quantity (${returnable})` });
      }
      await conn.query(
        `INSERT INTO stock_transactions (product_id, transaction_type, quantity, reference_type, reference_id, transaction_date, remarks)
         VALUES (?, 'Adjustment', ?, 'PurchaseReturn', ?, ?, ?)`,
        [item.productId, -quantity, id, header.returnDate, `Return ${header.returnNumber} - ${header.reason}`]
      );
      await conn.query(
        `UPDATE purchase_receive_items
         SET returned_quantity = returned_quantity + ?
         WHERE id = ? AND returned_quantity + ? <= received_quantity`,
        [quantity, item.receiveItemId, quantity]
      );
    }

    await conn.query(`UPDATE purchase_returns SET status = 'Confirmed' WHERE id = ?`, [id]);
    await conn.commit();
    res.json({ message: 'Return confirmed successfully' });
  } catch (err) {
    try { await conn.rollback(); } catch (_) { /* already rolled back */ }
    console.error('Confirm return error:', err);
    res.status(500).json({ message: 'Failed to confirm return', error: err });
  } finally {
    conn.release();
  }
}

async function cancelReturn(req, res) {
  const { id } = req.params;
  try {
    const [rows] = await db.query(
      'SELECT id, return_number AS returnNumber, status FROM purchase_returns WHERE id = ?',
      [id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Return not found' });
    if (rows[0].status !== 'Pending') {
      return res.status(400).json({ message: `Only pending returns can be cancelled (this return is ${rows[0].status})` });
    }
    // Stock and received quantities are only touched on confirm, so a Pending
    // return can be cancelled safely without any reversal.
    await db.query("UPDATE purchase_returns SET status = 'Cancelled' WHERE id = ?", [id]);
    res.json({ message: `Return ${rows[0].returnNumber} cancelled successfully` });
  } catch (err) {
    console.error('Cancel return error:', err);
    res.status(500).json({ message: 'Failed to cancel purchase return', error: err });
  }
}

module.exports = { getAllReturns, getReturnById, createReturn, confirmReturn, cancelReturn };
