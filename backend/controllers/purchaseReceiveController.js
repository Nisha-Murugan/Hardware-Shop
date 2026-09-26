const db = require('../config/db');

// Next GRN number for the current month, stored in the existing
// receive_number field. The unique constraint and retry loop protect the
// sequence if two receipts are submitted concurrently.
async function getNextReceiveNumber(conn) {
  const d = new Date();
  const prefix = `GRN-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}-`;
  const [rows] = await conn.query(
    'SELECT receive_number AS receiveNumber FROM purchase_receives WHERE receive_number LIKE ? ORDER BY receive_number DESC LIMIT 1',
    [`${prefix}%`]
  );
  let seq = 1;
  if (rows.length) {
    const match = String(rows[0].receiveNumber || '').match(/-(\d+)$/);
    if (match) seq = parseInt(match[1], 10) + 1;
  }
  return `${prefix}${String(seq).padStart(4, '0')}`;
}

async function getReceivesByPO(req, res) {
  try {
    const { poId } = req.query;
    const [results] = await db.query(
      `SELECT pr.id, pr.receive_number AS receiveNumber,
              CASE
                WHEN pr.receive_number LIKE 'REC-%' THEN CONCAT('GRN-', SUBSTRING(pr.receive_number, 5))
                ELSE pr.receive_number
              END AS grnNumber,
              pr.po_id AS poId,
              pr.receive_date AS receiveDate, pr.supplier_id AS supplierId,
              s.supplier_name AS supplierName, pr.notes, pr.status,
              po.supplier_invoice_number AS supplierInvoiceNumber,
              pr.created_at AS createdAt
       FROM purchase_receives pr
       LEFT JOIN suppliers s ON s.id = pr.supplier_id
       LEFT JOIN purchase_orders po ON po.id = pr.po_id
       WHERE pr.po_id = ?
       ORDER BY pr.id DESC`,
      [poId]
    );
    res.json(results);
  } catch (err) {
    console.error('Get receives by PO error:', err);
    res.status(500).json({ message: 'Error fetching receives', error: err });
  }
}

async function getReceiveById(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      `SELECT pr.id, pr.receive_number AS receiveNumber,
              CASE
                WHEN pr.receive_number LIKE 'REC-%' THEN CONCAT('GRN-', SUBSTRING(pr.receive_number, 5))
                ELSE pr.receive_number
              END AS grnNumber,
              pr.po_id AS poId, po.po_number AS poNumber, pr.receive_date AS receiveDate,
              pr.supplier_id AS supplierId, s.supplier_name AS supplierName,
              pr.notes, pr.status, pr.created_at AS createdAt,
              po.supplier_invoice_number AS supplierInvoiceNumber
       FROM purchase_receives pr
       LEFT JOIN suppliers s ON s.id = pr.supplier_id
       LEFT JOIN purchase_orders po ON po.id = pr.po_id
       WHERE pr.id = ?`,
      [id]
    );
    if (!rows.length) return res.status(404).json({ message: 'Receive record not found' });

    const [items] = await db.query(
      `SELECT pri.id, pri.product_id AS productId, p.product_name AS productName,
              p.hsn_number AS hsnNumber, p.size_capacity AS sizeCapacity,
              pri.ordered_quantity AS orderedQuantity, pri.received_quantity AS receivedQuantity,
              pri.returned_quantity AS alreadyReturned,
              GREATEST(pri.received_quantity - pri.returned_quantity, 0) AS returnableQuantity,
              pri.po_item_id AS poItemId, poi.purchase_rate AS purchaseRate, poi.gst_percent AS gstPercent, poi.tax_percent AS taxPercent,
              poi.unit_id AS unitId, u.unit_name AS unitName
       FROM purchase_receive_items pri
       LEFT JOIN products p ON p.id = pri.product_id
       LEFT JOIN purchase_order_items poi ON poi.id = pri.po_item_id
       LEFT JOIN units u ON u.id = poi.unit_id
       WHERE pri.receive_id = ?`,
      [id]
    );

    res.json({ ...rows[0], items });
  } catch (err) {
    console.error('Get receive by id error:', err);
    res.status(500).json({ message: 'Error fetching receive record', error: err });
  }
}

async function createReceive(req, res) {
  const { poId, receiveDate, notes, items, supplierInvoiceNumber } = req.body;

  if (!poId) return res.status(400).json({ message: 'Purchase Order is required' });
  if (!receiveDate) return res.status(400).json({ message: 'Receive date is required' });
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'At least one item is required' });
  }

  const conn = await db.getConnection();
  // Two concurrent receives can compute the same number; each retry runs in a
  // fresh transaction so it sees just-committed rows and picks the next one.
  const MAX_RECEIVE_ATTEMPTS = 5;
  try {
    for (let attempt = 1; attempt <= MAX_RECEIVE_ATTEMPTS; attempt++) {
      try {
        await conn.beginTransaction();

        const [poRows] = await conn.query(
      'SELECT id, supplier_id AS supplierId, status FROM purchase_orders WHERE id = ?',
      [poId]
    );
    if (!poRows.length) {
      await conn.rollback();
      return res.status(400).json({ message: 'Purchase Order not found' });
    }
    if (['Cancelled', 'Received'].includes(poRows[0].status)) {
      await conn.rollback();
      return res.status(400).json({ message: 'Cannot receive against this PO' });
    }

    const supplierId = poRows[0].supplierId;

    const receiveNumber = await getNextReceiveNumber(conn);
    const grnNumber = receiveNumber;

    const [headerResult] = await conn.query(
      `INSERT INTO purchase_receives (receive_number, po_id, receive_date, supplier_id, notes, status, created_by)
       VALUES (?, ?, ?, ?, ?, 'Pending', ?)`,
      [receiveNumber, poId, receiveDate, supplierId, notes || '', req.user?.id || null]
    );
    const receiveId = headerResult.insertId;

    for (const item of items) {
      if (!item.poItemId || !item.productId || !item.receivedQuantity || item.receivedQuantity <= 0) {
        await conn.rollback();
        return res.status(400).json({ message: 'Each item needs valid product and received quantity > 0' });
      }

      const [poItemRows] = await conn.query(
        'SELECT quantity, received_quantity AS receivedQuantity FROM purchase_order_items WHERE id = ? AND po_id = ?',
        [item.poItemId, poId]
      );
      if (!poItemRows.length) {
        await conn.rollback();
        return res.status(400).json({ message: `PO item ${item.poItemId} not found` });
      }

      const orderedQty = poItemRows[0].quantity;
      const alreadyReceived = poItemRows[0].receivedQuantity;
      const receivingNow = Number(item.receivedQuantity);

      if (receivingNow > orderedQty - alreadyReceived) {
        await conn.rollback();
        return res.status(400).json({
          message: `Cannot receive ${receivingNow}. Only ${orderedQty - alreadyReceived} pending for this item`
        });
      }

      await conn.query(
        `INSERT INTO purchase_receive_items (receive_id, po_item_id, product_id, ordered_quantity, received_quantity)
         VALUES (?, ?, ?, ?, ?)`,
        [receiveId, item.poItemId, item.productId, orderedQty, receivingNow]
      );

      await conn.query(
        'UPDATE purchase_order_items SET received_quantity = received_quantity + ? WHERE id = ?',
        [receivingNow, item.poItemId]
      );

      await conn.query(
        `INSERT INTO stock_transactions (product_id, transaction_type, quantity, reference_type, reference_id, transaction_date, remarks)
         VALUES (?, 'Purchase', ?, 'PurchaseOrder', ?, ?, ?)`,
        [item.productId, receivingNow, poId, receiveDate, `PO #${poRows[0].id || poId} - Receiving`]
      );

      await conn.query('UPDATE products SET purchase_price = ? WHERE id = ?',
        [item.purchaseRate || 0, item.productId]);
    }

    const [allItems] = await conn.query(
      'SELECT quantity, received_quantity AS receivedQty FROM purchase_order_items WHERE po_id = ?',
      [poId]
    );
    const allReceived = allItems.every(i => i.receivedQty >= i.quantity);
    const anyReceived = allItems.some(i => i.receivedQty > 0);
    const newStatus = allReceived ? 'Received' : (anyReceived ? 'Partially Received' : poRows[0].status);

    await conn.query('UPDATE purchase_orders SET status = ? WHERE id = ?', [newStatus, poId]);
    // Allow capturing/updating the supplier invoice number at receive time,
    // including after the PO moved to Partially Received / Received.
    if (typeof supplierInvoiceNumber === 'string' && supplierInvoiceNumber.trim()) {
      await conn.query('UPDATE purchase_orders SET supplier_invoice_number = ? WHERE id = ?', [
        supplierInvoiceNumber.trim(),
        poId,
      ]);
    }
    await conn.query('UPDATE purchase_receives SET status = ? WHERE id = ?', ['Confirmed', receiveId]);

    await conn.commit();
    return res.status(201).json({ message: 'Goods received successfully', receiveId, receiveNumber, grnNumber });
    } catch (err) {
      try { await conn.rollback(); } catch (_) { /* already rolled back */ }
      const isNumberClash = err.code === 'ER_DUP_ENTRY'
        && String(err.sqlMessage || '').includes('receive_number');
      if (isNumberClash && attempt < MAX_RECEIVE_ATTEMPTS) {
        continue; // number was taken concurrently â€” retry regenerates it
      }
      console.error('Create receive error:', err);
      return res.status(500).json({ message: 'Failed to receive goods', error: err });
    }
    }
  } finally {
    conn.release();
  }
}

module.exports = { getReceivesByPO, getReceiveById, createReceive };