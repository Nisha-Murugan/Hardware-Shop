const db = require('../config/db');
const { calculateGST, round2, resolveSupplyState } = require('../utils/gstCalculator');

async function getShopState(conn) {
  try {
    const [rows] = await conn.query('SELECT shop_state FROM business_settings ORDER BY id DESC LIMIT 1');
    return rows[0]?.shop_state || 'Tamil Nadu';
  } catch {
    return 'Tamil Nadu';
  }
}

async function getCustomerState(conn, customerId, customerState, customerAddress, customerGstNumber) {
  const resolvedState = resolveSupplyState(customerState, customerAddress, customerGstNumber);
  if (resolvedState) return resolvedState;

  if (customerId) {
    try {
      const [rows] = await conn.query('SELECT state FROM customers WHERE id = ?', [customerId]);
      if (rows.length) return rows[0]?.state || '';
    } catch { /* fall through */ }
  }
  return '';
}

async function generateQuotationNumber(conn, quotationDate) {
  const dateStr = new Date(quotationDate || Date.now()).toISOString().split('T')[0].replace(/-/g, '');
  const [rows] = await conn.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING_INDEX(quotation_number, '-', -1) AS UNSIGNED)), 0) + 1 as next_num
     FROM quotations WHERE quotation_number LIKE ?`,
    [`QT-${dateStr}-%`]
  );
  const nextNum = String(rows[0]?.next_num || 1).padStart(4, '0');
  return `QT-${dateStr}-${nextNum}`;
}

async function getNextQuotationNumber(req, res) {
  try {
    const quotationDate = req.query.date || new Date().toISOString().split('T')[0];
    const quotationNumber = await generateQuotationNumber(db, quotationDate);
    res.json({ quotationNumber });
  } catch (err) {
    console.error('Error generating quotation number:', err);
    res.status(500).json({ message: 'Failed to generate quotation number', error: err.message });
  }
}

async function getAllQuotations(req, res) {
  try {
    const {
      search,
      customerId,
      salesmanId,
      status,
      dateFrom,
      dateTo,
      page = 1,
      limit = 50
    } = req.query;

    let whereClause = 'WHERE 1=1';
    const params = [];

    if (search) {
      whereClause += ` AND (q.quotation_number LIKE ? OR q.customer_name LIKE ? OR c.customer_name LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm);
    }
    if (customerId) {
      whereClause += ` AND q.customer_id = ?`;
      params.push(customerId);
    }
    if (salesmanId) {
      whereClause += ` AND q.salesman_id = ?`;
      params.push(salesmanId);
    }
    if (status) {
      whereClause += ` AND q.status = ?`;
      params.push(status);
    }
    if (dateFrom) {
      whereClause += ` AND q.quotation_date >= ?`;
      params.push(dateFrom);
    }
    if (dateTo) {
      whereClause += ` AND q.quotation_date <= ?`;
      params.push(dateTo);
    }

    const offset = (Number(page) - 1) * Number(limit);
    params.push(Number(limit), offset);

    const [results] = await db.query(
      `SELECT
        q.id,
        q.quotation_number AS quotationNumber,
        q.quotation_date AS quotationDate,
        q.valid_until AS validUntil,
        q.customer_id AS customerId,
        COALESCE(c.customer_name, q.customer_name) AS customerName,
        q.customer_mobile AS customerMobile,
        q.customer_email AS customerEmail,
        q.customer_address AS customerAddress,
        q.customer_gst_number AS customerGstNumber,
        q.customer_state AS customerState,
        q.salesman_id AS salesmanId,
        COALESCE(NULLIF(TRIM(u.username), ''), u.name) AS salesmanName,
        q.subtotal,
        q.discount_amount AS discountAmount,
        q.tax_amount AS taxAmount,
        q.grand_total AS grandTotal,
        q.status,
        q.terms_conditions AS termsConditions,
        q.notes,
        q.converted_sale_id AS convertedSaleId,
        q.created_at AS createdAt,
        q.updated_at AS updatedAt,
        (SELECT COUNT(*) FROM quotation_items qi WHERE qi.quotation_id = q.id) AS itemCount
       FROM quotations q
       LEFT JOIN customers c ON c.id = q.customer_id
       LEFT JOIN users u ON u.id = q.salesman_id
       ${whereClause}
       ORDER BY q.quotation_date DESC, q.id DESC
       LIMIT ? OFFSET ?`,
      params
    );

    const [countResult] = await db.query(
      `SELECT COUNT(*) as total FROM quotations q
       LEFT JOIN customers c ON c.id = q.customer_id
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
    console.error('Error fetching quotations:', err);
    res.status(500).json({ message: 'Failed to fetch quotations', error: err.message });
  }
}

async function getQuotationById(req, res) {
  try {
    const { id } = req.params;

    const [quotations] = await db.query(
      `SELECT
        q.id,
        q.quotation_number AS quotationNumber,
        q.quotation_date AS quotationDate,
        q.valid_until AS validUntil,
        q.customer_id AS customerId,
        COALESCE(c.customer_name, q.customer_name) AS customerName,
        COALESCE(q.customer_mobile, c.mobile) AS customerMobile,
        COALESCE(q.customer_email, c.email) AS customerEmail,
        COALESCE(q.customer_address, c.address) AS customerAddress,
        c.city AS customerCity,
        c.state AS customerState,
        c.pincode AS customerPincode,
        COALESCE(q.customer_gst_number, c.gst_number) AS customerGstNumber,
        c.city AS customerCity,
        c.state AS customerState,
        c.pincode AS customerPincode,
        q.customer_state AS billState,
        q.salesman_id AS salesmanId,
        COALESCE(NULLIF(TRIM(u.username), ''), u.name) AS salesmanName,
        q.subtotal,
        q.discount_amount AS discountAmount,
        q.tax_amount AS taxAmount,
        q.cgst_amount AS cgstAmount,
        q.sgst_amount AS sgstAmount,
        q.igst_amount AS igstAmount,
        q.grand_total AS grandTotal,
        q.status,
        q.terms_conditions AS termsConditions,
        q.notes,
        q.converted_sale_id AS convertedSaleId,
        q.created_at AS createdAt,
        q.updated_at AS updatedAt
       FROM quotations q
       LEFT JOIN customers c ON c.id = q.customer_id
       LEFT JOIN users u ON u.id = q.salesman_id
       WHERE q.id = ?`,
      [id]
    );

    if (quotations.length === 0) {
      return res.status(404).json({ message: 'Quotation not found' });
    }

    const quotation = quotations[0];

    const [items] = await db.query(
      `SELECT
        qi.id AS itemId,
        qi.product_id AS productId,
        p.product_name AS productName,
        p.sku,
        COALESCE(qi.hsn_number, p.hsn_number) AS hsnNumber,
        p.unit_id AS unitId,
        un.unit_name AS unitName,
        qi.quantity,
        qi.unit_rate AS unitRate,
        qi.discount_percent AS discountPercent,
        qi.tax_percent AS taxPercent,
        qi.amount,
        COALESCE(p.opening_stock, 0) AS currentStock
       FROM quotation_items qi
       LEFT JOIN products p ON p.id = qi.product_id
       LEFT JOIN units un ON un.id = p.unit_id
       WHERE qi.quotation_id = ?
       ORDER BY qi.id ASC`,
      [id]
    );

    quotation.items = items;
    res.json(quotation);
  } catch (err) {
    console.error('Error fetching quotation details:', err);
    res.status(500).json({ message: 'Failed to fetch quotation details', error: err.message });
  }
}

async function createQuotation(req, res) {
  let conn;
  try {
    const {
      quotationDate = new Date().toISOString().split('T')[0],
      validUntil,
      customerId,
      customerName,
      customerMobile,
      customerEmail,
      customerAddress,
      customerGstNumber,
      salesmanId,
      quotationNumber: customQuotationNumber,
      status = 'Draft',
      termsConditions,
      notes,
      items = []
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'At least one product item is required' });
    }

    conn = await db.getConnection();
    const [lock] = await conn.query("SELECT GET_LOCK('quotation_number', 10) AS acquired");
    if (Number(lock[0].acquired) !== 1) return res.status(503).json({ message: 'Please retry saving the quotation' });
    await conn.beginTransaction();

    // The displayed automatic number is a preview, not a reservation.
    const quotationNumber = !customQuotationNumber || /^QT-\d{8}-\d+$/.test(customQuotationNumber)
      ? await generateQuotationNumber(conn, quotationDate) : customQuotationNumber;

    // Calculate totals from items using centralized GST utility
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

    // Use centralized GST calculation for CGST/SGST/IGST breakdown
    const gstCalculation = calculateGST(items.map((item) => ({
      quantity: Number(item.quantity) || 0,
      unitRate: Number(item.unitRate ?? item.sellingRate ?? 0),
      discountPercent: Number(item.discountPercent) || 0,
      taxPercent: Number(item.taxPercent) || 0,
    })), 0, shopState, customerState);

    const grandTotal = round2(gstCalculation.grandTotal);

    const [headerResult] = await conn.query(
      `INSERT INTO quotations (
        quotation_number, quotation_date, valid_until, customer_id,
        customer_name, customer_mobile, customer_email, customer_address, customer_gst_number,
        customer_state, salesman_id, subtotal, discount_amount, tax_amount, cgst_amount, sgst_amount, igst_amount, grand_total,
        status, terms_conditions, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        quotationNumber,
        quotationDate,
        validUntil || null,
        customerId || null,
        customerName || '',
        customerMobile || '',
        customerEmail || '',
        customerAddress || '',
        customerGstNumber || '',
        customerState,
        salesmanId || null,
        calculatedSubtotal,
        calculatedDiscount,
        gstCalculation.totalTax,
        gstCalculation.cgst,
        gstCalculation.sgst,
        gstCalculation.igst,
        grandTotal,
        status,
        termsConditions || '',
        notes || ''
      ]
    );

    const quotationId = headerResult.insertId;

    for (const item of processedItems) {
      await conn.query(
        `INSERT INTO quotation_items (
          quotation_id, product_id, quantity, unit_rate, discount_percent, tax_percent, amount
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          quotationId,
          item.productId,
          item.quantity,
          item.unitRate,
          item.discountPercent,
          item.taxPercent,
          item.amount
        ]
      );
    }

    for (const item of items) {
      await conn.query('UPDATE quotation_items SET hsn_number = ? WHERE quotation_id = ? AND product_id = ?', [item.hsnNumber ?? null, quotationId, item.productId]);
    }
    await conn.commit();
    res.status(201).json({
      message: 'Quotation created successfully',
      quotationId,
      quotationNumber
    });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Create quotation error:', err);
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Quotation number already exists' });
    if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'Selected customer, salesman or product no longer exists' });
    res.status(500).json({ message: 'Failed to create quotation' });
  } finally {
    if (conn) {
      try { await conn.query("SELECT RELEASE_LOCK('quotation_number')"); }
      finally { conn.release(); }
    }
  }
}

async function updateQuotation(req, res) {
  let conn;
  try {
    const { id } = req.params;
    const {
      quotationDate,
      validUntil,
      customerId,
      customerName,
      customerMobile,
      customerEmail,
      customerAddress,
      customerGstNumber,
      salesmanId,
      status,
      termsConditions,
      notes,
      items = []
    } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: 'At least one product item is required' });
    }

    conn = await db.getConnection();
    await conn.beginTransaction();
    const [existing] = await conn.query('SELECT status, converted_sale_id FROM quotations WHERE id = ? FOR UPDATE', [id]);
    if (!existing.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Quotation not found' });
    }
    if (existing[0].status === 'Converted' || existing[0].converted_sale_id) {
      await conn.rollback();
      return res.status(409).json({ message: 'Converted quotations cannot be edited' });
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
      `UPDATE quotations SET
        quotation_date = ?,
        valid_until = ?,
        customer_id = ?,
        customer_name = ?,
        customer_mobile = ?,
        customer_email = ?,
        customer_address = ?,
        customer_gst_number = ?,
        customer_state = ?,
        salesman_id = ?,
        subtotal = ?,
        discount_amount = ?,
        tax_amount = ?,
        cgst_amount = ?,
        sgst_amount = ?,
        igst_amount = ?,
        grand_total = ?,
        status = ?,
        terms_conditions = ?,
        notes = ?
      WHERE id = ?`,
      [
        quotationDate,
        validUntil || null,
        customerId || null,
        customerName || '',
        customerMobile || '',
        customerEmail || '',
        customerAddress || '',
        customerGstNumber || '',
        customerState,
        salesmanId || null,
        calculatedSubtotal,
        calculatedDiscount,
        gstCalculation.totalTax,
        gstCalculation.cgst,
        gstCalculation.sgst,
        gstCalculation.igst,
        grandTotal,
        status || 'Draft',
        termsConditions || '',
        notes || '',
        id
      ]
    );

    // Delete existing items and re-insert
    await conn.query(`DELETE FROM quotation_items WHERE quotation_id = ?`, [id]);

    for (const item of processedItems) {
      await conn.query(
        `INSERT INTO quotation_items (
          quotation_id, product_id, quantity, unit_rate, discount_percent, tax_percent, amount
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          item.productId,
          item.quantity,
          item.unitRate,
          item.discountPercent,
          item.taxPercent,
          item.amount
        ]
      );
    }

    for (const item of items) {
      await conn.query('UPDATE quotation_items SET hsn_number = ? WHERE quotation_id = ? AND product_id = ?', [item.hsnNumber ?? null, id, item.productId]);
    }
    await conn.commit();
    res.json({ message: 'Quotation updated successfully', quotationId: id });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Update quotation error:', err);
    res.status(500).json({ message: 'Failed to update quotation', error: err.message });
  } finally {
    if (conn) conn.release();
  }
}

async function updateQuotationStatus(req, res) {
  let conn;
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    const validStatuses = ['Draft', 'Sent', 'Accepted', 'Rejected', 'Expired'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status; use conversion to mark a quotation Converted' });
    }
    conn = await db.getConnection();
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT status, converted_sale_id FROM quotations WHERE id = ? FOR UPDATE', [id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Quotation not found' });
    }
    if (rows[0].status === 'Converted' || rows[0].converted_sale_id) {
      await conn.rollback();
      return res.status(409).json({ message: 'Converted quotations cannot change status' });
    }
    await conn.query('UPDATE quotations SET status = ? WHERE id = ?', [status, id]);
    await conn.commit();
    res.json({ message: 'Status updated successfully', status });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Update quotation status error:', err);
    res.status(500).json({ message: 'Failed to update status' });
  } finally {
    if (conn) conn.release();
  }
}

async function convertToSale(req, res) {
  let conn;
  try {
    const { id } = req.params;
    const saleDate = req.body.saleDate || new Date().toISOString().split('T')[0];

    conn = await db.getConnection();
    await conn.beginTransaction();

    const result = await require('../utils/convertQuotation')(conn, id, saleDate);
    await conn.commit();
    res.json({ message: 'Quotation successfully converted to Sale invoice', ...result });
  } catch (err) {
    if (conn) await conn.rollback();
    if (err.status) return res.status(err.status).json({ message: err.message });
    console.error('Convert to sale error:', err);
    res.status(500).json({ message: 'Failed to convert quotation to sale' });
  } finally {
    if (conn) conn.release();
  }
}

async function deleteQuotation(req, res) {
  let conn;
  try {
    const { id } = req.params;
    conn = await db.getConnection();
    await conn.beginTransaction();
    const [rows] = await conn.query('SELECT status, converted_sale_id FROM quotations WHERE id = ? FOR UPDATE', [id]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Quotation not found' });
    }
    if (rows[0].status === 'Converted' || rows[0].converted_sale_id) {
      await conn.rollback();
      return res.status(409).json({ message: 'Converted quotations cannot be deleted' });
    }
    await conn.query('DELETE FROM quotation_items WHERE quotation_id = ?', [id]);
    await conn.query('DELETE FROM quotations WHERE id = ?', [id]);
    await conn.commit();
    res.json({ message: 'Quotation deleted successfully' });
  } catch (err) {
    if (conn) await conn.rollback();
    console.error('Delete quotation error:', err);
    res.status(500).json({ message: 'Failed to delete quotation' });
  } finally {
    if (conn) conn.release();
  }
}

module.exports = {
  getNextQuotationNumber,
  getAllQuotations,
  getQuotationById,
  createQuotation,
  updateQuotation,
  updateQuotationStatus,
  convertToSale,
  deleteQuotation
};
