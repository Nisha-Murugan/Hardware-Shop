const db = require('../config/db');
const { calculateGST, round2, resolveSupplyState } = require('../utils/gstCalculator');

const STATUSES = ['Draft', 'Confirmed', 'Processing', 'Partially Delivered', 'Delivered', 'Cancelled'];
// Closed/final statuses must not be freely edited or cancelled afterwards.
const LOCKED_STATUSES = ['Delivered', 'Cancelled'];

async function getShopState(conn) {
  try {
    const [rows] = await conn.query('SELECT shop_state FROM business_settings ORDER BY id DESC LIMIT 1');
    return rows[0]?.shop_state || 'Tamil Nadu';
  } catch {
    return 'Tamil Nadu';
  }
}

async function getCustomerState(conn, customerId, customerState, customerAddress, customerGstNumber) {
  const resolved = resolveSupplyState(customerState, customerAddress, customerGstNumber);
  if (resolved) return resolved;

  if (customerId) {
    try {
      const [rows] = await conn.query('SELECT state, address, gst_number FROM customers WHERE id = ?', [customerId]);
      if (rows.length) return resolveSupplyState(rows[0].state, rows[0].address, rows[0].gst_number) || '';
    } catch { /* fall through */ }
  }
  return '';
}

async function generateSalesOrderNumber(conn) {
  const [rows] = await conn.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(order_number, '-', -1) AS UNSIGNED)), 0) + 1 as next_num
     FROM sales_orders WHERE order_number LIKE 'SO-%'`
  );
  const nextNum = String(rows[0]?.next_num || 1).padStart(4, '0');
  return `SO-${nextNum}`;
}

async function getNextSalesOrderNumber(req, res) {
  try {
    const orderNumber = await generateSalesOrderNumber(db);
    res.json({ orderNumber });
  } catch (err) {
    console.error('Error generating sales order number:', err);
    res.status(500).json({ message: 'Failed to generate sales order number', error: err.message });
  }
}

async function getAllSalesOrders(req, res) {
  try {
    const {
      search,
      customerId,
      status,
      dateFrom,
      dateTo,
      page = 1,
      limit = 50
    } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (search) {
      whereClause += ` AND (so.order_number LIKE ? OR so.reference_no LIKE ? OR so.customer_name LIKE ? OR c.customer_name LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    if (customerId) {
      whereClause += ` AND so.customer_id = ?`;
      params.push(customerId);
    }
    if (status) {
      whereClause += ` AND so.status = ?`;
      params.push(status);
    }
    if (dateFrom) {
      whereClause += ` AND so.order_date >= ?`;
      params.push(dateFrom);
    }
    if (dateTo) {
      whereClause += ` AND so.order_date <= ?`;
      params.push(dateTo);
    }

    const offset = (Number(page) - 1) * Number(limit);
    params.push(Number(limit), offset);

    const [results] = await db.query(
      `SELECT
        so.id,
        so.order_number AS orderNumber,
        so.order_date AS orderDate,
        so.expected_delivery_date AS expectedDeliveryDate,
        so.customer_id AS customerId,
        COALESCE(c.customer_name, so.customer_name) AS customerName,
        so.customer_mobile AS customerMobile,
        so.customer_state AS customerState,
        so.reference_no AS referenceNo,
        so.subtotal,
        so.discount_amount AS discountAmount,
        so.tax_amount AS taxAmount,
        so.cgst_amount AS cgstAmount,
        so.sgst_amount AS sgstAmount,
        so.igst_amount AS igstAmount,
        so.grand_total AS grandTotal,
        so.status,
        so.notes,
        so.created_at AS createdAt,
        so.updated_at AS updatedAt,
        (SELECT COUNT(*) FROM sales_order_items soi WHERE soi.sales_order_id = so.id) AS itemCount
       FROM sales_orders so
       LEFT JOIN customers c ON c.id = so.customer_id
       ${whereClause}
       ORDER BY so.order_date DESC, so.id DESC
       LIMIT ? OFFSET ?`,
      params
    );

    const [countResult] = await db.query(
      `SELECT COUNT(*) as total FROM sales_orders so
       LEFT JOIN customers c ON c.id = so.customer_id
       ${whereClause}`,
      params.slice(0, -2)
    );

    res.json({
      data: results,
      total: countResult[0]?.total || 0,
      page: Number(page),
      limit: Number(limit)
    });
  } catch (err) {
    console.error('Error fetching sales orders:', err);
    res.status(500).json({ message: 'Failed to fetch sales orders', error: err.message });
  }
}

async function getSalesOrderById(req, res) {
  try {
    const { id } = req.params;

    const [orders] = await db.query(
      `SELECT
        so.id,
        so.order_number AS orderNumber,
        so.order_date AS orderDate,
        so.expected_delivery_date AS expectedDeliveryDate,
        so.customer_id AS customerId,
        COALESCE(c.customer_name, so.customer_name) AS customerName,
        COALESCE(so.customer_mobile, c.mobile) AS customerMobile,
        COALESCE(so.customer_address, c.address) AS customerAddress,
        c.city AS customerCity,
        so.customer_state AS customerState,
        c.pincode AS customerPincode,
        COALESCE(so.customer_gst_number, c.gst_number) AS customerGstNumber,
        so.reference_no AS referenceNo,
        so.subtotal,
        so.discount_amount AS discountAmount,
        so.tax_amount AS taxAmount,
        so.cgst_amount AS cgstAmount,
        so.sgst_amount AS sgstAmount,
        so.igst_amount AS igstAmount,
        so.grand_total AS grandTotal,
        so.status,
        so.notes,
        so.created_at AS createdAt,
        so.updated_at AS updatedAt
       FROM sales_orders so
       LEFT JOIN customers c ON c.id = so.customer_id
       WHERE so.id = ?`,
      [id]
    );

    if (orders.length === 0) {
      return res.status(404).json({ message: 'Sales order not found' });
    }

    const order = orders[0];

    const [items] = await db.query(
      `SELECT
        soi.id AS itemId,
        soi.product_id AS productId,
        p.product_name AS productName,
        p.sku,
        COALESCE(soi.hsn_number, p.hsn_number) AS hsnNumber,
        p.unit_id AS unitId,
        un.unit_name AS unitName,
        soi.quantity,
        soi.unit_rate AS unitRate,
        soi.discount_percent AS discountPercent,
        soi.tax_percent AS taxPercent,
        soi.amount
       FROM sales_order_items soi
       LEFT JOIN (
         SELECT id, MIN(product_name) product_name, MIN(sku) sku, MIN(hsn_number) hsn_number, MIN(unit_id) unit_id
         FROM products GROUP BY id
       ) p ON p.id = soi.product_id
       LEFT JOIN units un ON un.id = p.unit_id
       WHERE soi.sales_order_id = ?
       ORDER BY soi.id ASC`,
      [id]
    );

    order.items = items;
    res.json(order);
  } catch (err) {
    console.error('Error fetching sales order details:', err);
    res.status(500).json({ message: 'Failed to fetch sales order details', error: err.message });
  }
}

async function createSalesOrder(req, res) {
  let conn;
  try {
    const {
      orderDate = new Date().toISOString().split('T')[0],
      expectedDeliveryDate,
      customerId,
      customerName,
      customerMobile,
      customerAddress,
      customerGstNumber,
      referenceNo,
      orderNumber: customOrderNumber,
      status = 'Draft',
      notes,
      items = []
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'At least one product item is required' });
    }
    if (LOCKED_STATUSES.includes(status)) {
      return res.status(400).json({ message: `A new sales order cannot be saved with status ${status}` });
    }

    conn = await db.getConnection();
    const [lock] = await conn.query("SELECT GET_LOCK('sales_order_number', 10) AS acquired");
    if (Number(lock[0].acquired) !== 1) return res.status(503).json({ message: 'Please retry saving the sales order' });
    await conn.beginTransaction();

    // The preview number fetched by the client is not a reservation — always
    // regenerate inside the transaction so the sequence stays unique.
    const orderNumber = !customOrderNumber || /^SO-\d{4,}$/.test(customOrderNumber)
      ? await generateSalesOrderNumber(conn) : customOrderNumber;

    // Calculate totals from items using the centralized GST utility.
    const shopState = await getShopState(conn);
    const customerState = await getCustomerState(conn, customerId, req.body.customerState, customerAddress, customerGstNumber);

    let calculatedSubtotal = 0;
    let calculatedDiscount = 0;
    let calculatedTax = 0;

    const processedItems = items.map((item) => {
      const qty = Number(item.quantity) || 0;
      const rate = Number(item.unitRate ?? item.sellingRate ?? 0);
      const discPct = Number(item.discountPercent) || 0;
      const taxPct = Number(item.taxPercent) || 0;

      const baseAmount = round2(qty * rate);
      const discAmount = round2(baseAmount * (discPct / 100));
      const taxableAmount = round2(baseAmount - discAmount);
      const taxAmount = round2(taxableAmount * (taxPct / 100));
      const lineTotal = round2(taxableAmount + taxAmount);

      calculatedSubtotal += baseAmount;
      calculatedDiscount += discAmount;
      calculatedTax += taxAmount;

      return {
        productId: item.productId,
        quantity: qty,
        unitRate: rate,
        discountPercent: discPct,
        taxPercent: taxPct,
        amount: lineTotal
      };
    });

    const gstCalculation = calculateGST(items.map((item) => ({
      quantity: Number(item.quantity) || 0,
      unitRate: Number(item.unitRate ?? item.sellingRate ?? 0),
      discountPercent: Number(item.discountPercent) || 0,
      taxPercent: Number(item.taxPercent) || 0,
    })), 0, shopState, customerState);

    const grandTotal = round2(gstCalculation.grandTotal);

    const [headerResult] = await conn.query(
      `INSERT INTO sales_orders (
        order_number, order_date, expected_delivery_date, customer_id,
        customer_name, customer_mobile, customer_address, customer_gst_number,
        customer_state, reference_no, subtotal, discount_amount, tax_amount,
        cgst_amount, sgst_amount, igst_amount, grand_total, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderNumber,
        orderDate,
        expectedDeliveryDate || null,
        customerId || null,
        customerName || '',
        customerMobile || '',
        customerAddress || '',
        customerGstNumber || '',
        customerState,
        referenceNo || '',
        calculatedSubtotal,
        calculatedDiscount,
        gstCalculation.totalTax,
        gstCalculation.cgst,
        gstCalculation.sgst,
        gstCalculation.igst,
        grandTotal,
        status,
        notes || ''
      ]
    );

    const salesOrderId = headerResult.insertId;

    for (const item of processedItems) {
      await conn.query(
        `INSERT INTO sales_order_items (
          sales_order_id, product_id, quantity, unit_rate, discount_percent, tax_percent, amount, hsn_number
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          salesOrderId,
          item.productId,
          item.quantity,
          item.unitRate,
          item.discountPercent,
          item.taxPercent,
          item.amount,
          items.find((raw) => Number(raw.productId) === Number(item.productId))?.hsnNumber ?? null
        ]
      );
    }

    await conn.commit();
    res.status(201).json({
      message: 'Sales order created successfully',
      salesOrderId,
      orderNumber
    });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Create sales order error:', err);
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Sales order number already exists' });
    if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'Selected customer or product no longer exists' });
    res.status(500).json({ message: 'Failed to create sales order' });
  } finally {
    if (conn) {
      try { await conn.query("SELECT RELEASE_LOCK('sales_order_number')"); }
      finally { conn.release(); }
    }
  }
}

async function updateSalesOrder(req, res) {
  let conn;
  try {
    const { id } = req.params;
    const {
      orderDate,
      expectedDeliveryDate,
      customerId,
      customerName,
      customerMobile,
      customerAddress,
      customerGstNumber,
      referenceNo,
      status = 'Draft',
      notes,
      items = []
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'At least one product item is required' });
    }

    conn = await db.getConnection();
    await conn.beginTransaction();
    const [existing] = await conn.query('SELECT status FROM sales_orders WHERE id = ? FOR UPDATE', [id]);
    if (!existing.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Sales order not found' });
    }
    if (LOCKED_STATUSES.includes(existing[0].status)) {
      await conn.rollback();
      return res.status(409).json({ message: `${existing[0].status} sales orders cannot be edited` });
    }
    if (LOCKED_STATUSES.includes(status)) {
      await conn.rollback();
      return res.status(400).json({ message: `Use the status endpoint to move an order to ${status}` });
    }

    const shopState = await getShopState(conn);
    const customerState = await getCustomerState(conn, customerId, req.body.customerState, customerAddress, customerGstNumber);

    let calculatedSubtotal = 0;
    let calculatedDiscount = 0;
    let calculatedTax = 0;

    const processedItems = items.map((item) => {
      const qty = Number(item.quantity) || 0;
      const rate = Number(item.unitRate ?? item.sellingRate ?? 0);
      const discPct = Number(item.discountPercent) || 0;
      const taxPct = Number(item.taxPercent) || 0;

      const baseAmount = round2(qty * rate);
      const discAmount = round2(baseAmount * (discPct / 100));
      const taxableAmount = round2(baseAmount - discAmount);
      const taxAmount = round2(taxableAmount * (taxPct / 100));
      const lineTotal = round2(taxableAmount + taxAmount);

      calculatedSubtotal += baseAmount;
      calculatedDiscount += discAmount;
      calculatedTax += taxAmount;

      return {
        productId: item.productId,
        quantity: qty,
        unitRate: rate,
        discountPercent: discPct,
        taxPercent: taxPct,
        amount: lineTotal
      };
    });

    const gstCalculation = calculateGST(items.map((item) => ({
      quantity: Number(item.quantity) || 0,
      unitRate: Number(item.unitRate ?? item.sellingRate ?? 0),
      discountPercent: Number(item.discountPercent) || 0,
      taxPercent: Number(item.taxPercent) || 0,
    })), 0, shopState, customerState);

    const grandTotal = round2(gstCalculation.grandTotal);

    await conn.query(
      `UPDATE sales_orders SET
        order_date = ?,
        expected_delivery_date = ?,
        customer_id = ?,
        customer_name = ?,
        customer_mobile = ?,
        customer_address = ?,
        customer_gst_number = ?,
        customer_state = ?,
        reference_no = ?,
        subtotal = ?,
        discount_amount = ?,
        tax_amount = ?,
        cgst_amount = ?,
        sgst_amount = ?,
        igst_amount = ?,
        grand_total = ?,
        status = ?,
        notes = ?
      WHERE id = ?`,
      [
        orderDate,
        expectedDeliveryDate || null,
        customerId || null,
        customerName || '',
        customerMobile || '',
        customerAddress || '',
        customerGstNumber || '',
        customerState,
        referenceNo || '',
        calculatedSubtotal,
        calculatedDiscount,
        gstCalculation.totalTax,
        gstCalculation.cgst,
        gstCalculation.sgst,
        gstCalculation.igst,
        grandTotal,
        status,
        notes || '',
        id
      ]
    );

    // Delete existing items and re-insert.
    await conn.query(`DELETE FROM sales_order_items WHERE sales_order_id = ?`, [id]);

    for (const item of processedItems) {
      await conn.query(
        `INSERT INTO sales_order_items (
          sales_order_id, product_id, quantity, unit_rate, discount_percent, tax_percent, amount, hsn_number
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          item.productId,
          item.quantity,
          item.unitRate,
          item.discountPercent,
          item.taxPercent,
          item.amount,
          items.find((raw) => Number(raw.productId) === Number(item.productId))?.hsnNumber ?? null
        ]
      );
    }

    await conn.commit();
    res.json({ message: 'Sales order updated successfully', salesOrderId: id });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Update sales order error:', err);
    res.status(500).json({ message: 'Failed to update sales order', error: err.message });
  } finally {
    if (conn) conn.release();
  }
}

async function updateSalesOrderStatus(req, res) {
  let conn;
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status; must be Draft, Confirmed, Processing, Partially Delivered, Delivered or Cancelled' });
    }
    conn = await db.getConnection();
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT status FROM sales_orders WHERE id = ? FOR UPDATE', [id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Sales order not found' });
    }
    if (rows[0].status === 'Cancelled') {
      await conn.rollback();
      return res.status(409).json({ message: 'Cancelled sales orders cannot change status' });
    }
    if (rows[0].status === 'Delivered' && status !== 'Cancelled') {
      await conn.rollback();
      return res.status(409).json({ message: 'Delivered sales orders can only be cancelled' });
    }
    await conn.query('UPDATE sales_orders SET status = ? WHERE id = ?', [status, id]);
    await conn.commit();
    res.json({ message: 'Status updated successfully', status });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Update sales order status error:', err);
    res.status(500).json({ message: 'Failed to update status' });
  } finally {
    if (conn) conn.release();
  }
}

async function deleteSalesOrder(req, res) {
  let conn;
  try {
    const { id } = req.params;
    conn = await db.getConnection();
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT status, order_number FROM sales_orders WHERE id = ? FOR UPDATE', [id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Sales order not found' });
    }
    if (rows[0].status === 'Delivered') {
      await conn.rollback();
      return res.status(409).json({ message: 'Delivered sales orders cannot be deleted — use Cancel to keep them in history' });
    }
    await conn.query('DELETE FROM sales_order_items WHERE sales_order_id = ?', [id]);
    await conn.query('DELETE FROM sales_orders WHERE id = ?', [id]);
    await conn.commit();
    res.json({ message: `Sales order ${rows[0].order_number || `#${id}`} deleted successfully` });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Delete sales order error:', err);
    res.status(500).json({ message: 'Failed to delete sales order' });
  } finally {
    if (conn) conn.release();
  }
}

module.exports = {
  getNextSalesOrderNumber,
  getAllSalesOrders,
  getSalesOrderById,
  createSalesOrder,
  updateSalesOrder,
  updateSalesOrderStatus,
  deleteSalesOrder
};