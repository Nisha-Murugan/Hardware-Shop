const db = require('../config/db');

const round2 = (value) => Math.round(Number(value) * 100) / 100;

async function getAllPurchases(req, res) {
  try {
    const [results] = await db.query(
      `SELECT
        pu.id,
        pu.purchase_date AS purchaseDate,
        pu.supplier_id AS supplierId,
        s.supplier_name AS supplierName,
        pu.invoice_number AS invoiceNumber,
        pu.notes,
        pu.total_amount AS totalAmount,
        pu.created_at AS createdAt
       FROM purchases pu
       LEFT JOIN suppliers s ON s.id = pu.supplier_id
       ORDER BY pu.purchase_date DESC, pu.id DESC`
    );
    res.json(results);
  } catch (err) {
    console.error('Get purchases error:', err);
    res.status(500).json({ message: 'Error fetching purchases', error: err });
  }
}

async function getPurchaseById(req, res) {
  try {
    const { id } = req.params;

    const [rows] = await db.query(
      `SELECT
        pu.id,
        pu.purchase_date AS purchaseDate,
        pu.supplier_id AS supplierId,
        s.supplier_name AS supplierName,
        pu.invoice_number AS invoiceNumber,
        pu.notes,
        pu.total_amount AS totalAmount,
        pu.created_at AS createdAt
       FROM purchases pu
       LEFT JOIN suppliers s ON s.id = pu.supplier_id
       WHERE pu.id = ?`,
      [id]
    );

    if (!rows.length) {
      return res.status(404).json({ message: 'Purchase not found' });
    }

    const [items] = await db.query(
      `SELECT
        pi.id,
        pi.product_id AS productId,
        p.product_name AS productName,
        pi.quantity,
        pi.purchase_rate AS purchaseRate
       FROM purchase_items pi
       LEFT JOIN products p ON p.id = pi.product_id
       WHERE pi.purchase_id = ?`,
      [id]
    );

    res.json({ ...rows[0], items });
  } catch (err) {
    console.error('Get purchase by id error:', err);
    res.status(500).json({ message: 'Error fetching purchase', error: err });
  }
}

async function createPurchase(req, res) {
  const { purchaseDate, supplierId, invoiceNumber, notes, items } = req.body;

  if (!purchaseDate) {
    return res.status(400).json({ message: 'Purchase date is required' });
  }
  if (!supplierId) {
    return res.status(400).json({ message: 'Supplier is required' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'At least one item is required' });
  }

  for (const item of items) {
    const quantity = Number(item.quantity);
    const rate = Number(item.purchaseRate);
    if (!item.productId || !Number.isFinite(quantity) || quantity <= 0) {
      return res.status(400).json({ message: 'Each item needs a valid product and a quantity greater than 0' });
    }
    if (!Number.isFinite(rate) || rate < 0) {
      return res.status(400).json({ message: 'Each item needs a valid non-negative purchase rate' });
    }
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [supplierRows] = await conn.query(
      'SELECT supplier_name AS supplierName FROM suppliers WHERE id = ?',
      [supplierId]
    );
    if (!supplierRows.length) {
      await conn.rollback();
      return res.status(400).json({ message: 'Supplier not found' });
    }
    const supplierName = supplierRows[0].supplierName;

    const [headerResult] = await conn.query(
      `INSERT INTO purchases (purchase_date, supplier_id, invoice_number, notes, total_amount)
       VALUES (?, ?, ?, ?, 0)`,
      [purchaseDate, supplierId, invoiceNumber || '', notes || '']
    );
    const purchaseId = headerResult.insertId;

    let total = 0;
    for (const item of items) {
      const productId = item.productId;
      const quantity = Number(item.quantity);
      const rate = Number(item.purchaseRate);

      const [productRows] = await conn.query('SELECT id FROM products WHERE id = ?', [productId]);
      if (!productRows.length) {
        await conn.rollback();
        return res.status(400).json({ message: `Product id ${productId} not found` });
      }

      await conn.query(
        'INSERT INTO purchase_items (purchase_id, product_id, quantity, purchase_rate) VALUES (?, ?, ?, ?)',
        [purchaseId, productId, quantity, rate]
      );

      // Cache the latest purchase rate on the product (auto → Purchase module)
      await conn.query('UPDATE products SET purchase_price = ? WHERE id = ?', [rate, productId]);

      await conn.query(
        `INSERT INTO stock_transactions
           (product_id, transaction_type, quantity, reference_type, reference_id, transaction_date, remarks)
         VALUES (?, 'Purchase', ?, 'Purchase', ?, ?, ?)`,
        [productId, quantity, purchaseId, purchaseDate, `Purchase #${purchaseId} · ${supplierName}`]
      );

      total += quantity * rate;
    }

    await conn.query('UPDATE purchases SET total_amount = ? WHERE id = ?', [round2(total), purchaseId]);
    await conn.commit();
    res.status(201).json({ message: 'Purchase recorded successfully', purchaseId });
  } catch (err) {
    await conn.rollback();
    console.error('Create purchase error:', err);
    res.status(500).json({ message: 'Failed to record purchase', error: err });
  } finally {
    conn.release();
  }
}

async function deletePurchase(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM purchases WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Purchase not found' });
    }
    res.json({ message: 'Purchase deleted successfully' });
  } catch (err) {
    console.error('Delete purchase error:', err);
    res.status(500).json({ message: 'Failed to delete purchase', error: err });
  }
}

module.exports = { getAllPurchases, getPurchaseById, createPurchase, deletePurchase };