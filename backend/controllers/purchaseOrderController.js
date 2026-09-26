const db = require('../config/db');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { calculateGST, round2 } = require('../utils/gstCalculator');

async function getShopState(conn) {
  try {
    const [rows] = await conn.query('SELECT shop_state FROM business_settings ORDER BY id DESC LIMIT 1');
    return rows[0]?.shop_state || 'Tamil Nadu';
  } catch {
    return 'Tamil Nadu';
  }
}

async function getSupplierState(conn, supplierId) {
  if (!supplierId) return '';
  try {
    const [rows] = await conn.query('SELECT state FROM suppliers WHERE id = ?', [supplierId]);
    return rows[0]?.state || '';
  } catch {
    return '';
  }
}

function generatePONumber(id) {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `PO-${y}${m}-${String(id).padStart(4, '0')}`;
}

async function getAllPurchaseOrders(req, res) {
  try {
    const { status, supplierId, search, startDate, endDate } = req.query;
    const params = [];
    const filters = [];

    if (status) { filters.push('po.status = ?'); params.push(status); }
    if (supplierId) { filters.push('po.supplier_id = ?'); params.push(supplierId); }
    if (startDate) { filters.push('po.po_date >= ?'); params.push(startDate); }
    if (endDate) { filters.push('po.po_date <= ?'); params.push(endDate); }
    if (search) {
      filters.push('(po.po_number LIKE ? OR s.supplier_name LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const [results] = await db.query(
      `SELECT po.id, po.po_number AS poNumber, po.po_date AS poDate,
              po.supplier_id AS supplierId, s.supplier_name AS supplierName,
              po.supplier_invoice_number AS supplierInvoiceNumber,
              po.payment_method AS paymentMethod,
              po.transport_charge AS transportCharge,
              po.expected_delivery_date AS expectedDeliveryDate,
              po.payment_terms AS paymentTerms, po.notes, po.status,
              po.sub_total AS subTotal, po.discount_amount AS discountAmount,
              po.gst_amount AS gstAmount,
              po.cgst_amount AS cgstAmount, po.sgst_amount AS sgstAmount, po.igst_amount AS igstAmount,
              po.other_charges AS otherCharges,
              po.round_off AS roundOff, po.grand_total AS grandTotal,
              po.created_at AS createdAt,
              (SELECT COUNT(*) FROM purchase_order_items WHERE po_id = po.id) AS itemCount,
              (SELECT pi.invoice_number FROM purchase_invoices pi WHERE pi.purchase_order_id = po.id ORDER BY pi.id DESC LIMIT 1) AS invoiceNumber
       FROM purchase_orders po
       LEFT JOIN suppliers s ON s.id = po.supplier_id
       ${where}
       ORDER BY po.id DESC`,
      params
    );
    res.json(results);
  } catch (err) {
    console.error('Get purchase orders error:', err);
    res.status(500).json({ message: 'Error fetching purchase orders', error: err });
  }
}

async function getPurchaseOrderById(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      `SELECT po.id, po.po_number AS poNumber, po.po_date AS poDate,
              po.supplier_id AS supplierId, s.supplier_name AS supplierName,
              po.supplier_invoice_number AS supplierInvoiceNumber,
              po.payment_method AS paymentMethod,
              po.transport_charge AS transportCharge,
              po.expected_delivery_date AS expectedDeliveryDate,
              po.payment_terms AS paymentTerms, po.notes, po.status,
              po.sub_total AS subTotal, po.discount_amount AS discountAmount,
              po.gst_amount AS gstAmount,
              po.cgst_amount AS cgstAmount, po.sgst_amount AS sgstAmount, po.igst_amount AS igstAmount,
              po.other_charges AS otherCharges,
              po.round_off AS roundOff, po.grand_total AS grandTotal,
              po.created_at AS createdAt, po.updated_at AS updatedAt
       FROM purchase_orders po
       LEFT JOIN suppliers s ON s.id = po.supplier_id
       WHERE po.id = ?`,
      [id]
    );

    if (!rows.length) return res.status(404).json({ message: 'Purchase Order not found' });

    const [items] = await db.query(
      `SELECT poi.id, poi.product_id AS productId, p.product_name AS productName,
              poi.quantity, poi.unit_id AS unitId,
              u.unit_name AS unitName, poi.purchase_rate AS purchaseRate,
              poi.gst_percent AS gstPercent, poi.discount_percent AS discountPercent,
              poi.tax_percent AS taxPercent, poi.hsn_number AS hsnNumber,
              poi.amount, poi.received_quantity AS receivedQuantity
       FROM purchase_order_items poi
       LEFT JOIN products p ON p.id = poi.product_id
       LEFT JOIN units u ON u.id = poi.unit_id
       WHERE poi.po_id = ?`,
      [id]
    );

    const [receives] = await db.query(
      `SELECT pr.id, pr.receive_number AS receiveNumber,
              CASE
                WHEN pr.receive_number LIKE 'REC-%' THEN CONCAT('GRN-', SUBSTRING(pr.receive_number, 5))
                ELSE pr.receive_number
              END AS grnNumber,
              pr.receive_date AS receiveDate, pr.status, pr.notes, pr.created_at AS createdAt
       FROM purchase_receives pr
       WHERE pr.po_id = ?
       ORDER BY pr.id DESC`,
      [id]
    );

    res.json({ ...rows[0], items, receives });
  } catch (err) {
    console.error('Get purchase order by id error:', err);
    res.status(500).json({ message: 'Error fetching purchase order', error: err });
  }
}

async function createPurchaseOrder(req, res) {
  const {
    poDate,
    supplierId,
    expectedDeliveryDate,
    paymentTerms,
    notes,
    transportCharge = 0,
    otherCharges = 0,
    paymentMethod = '',
    items
  } = req.body;

  if (!poDate) return res.status(400).json({ message: 'PO date is required' });
  if (!supplierId) return res.status(400).json({ message: 'Supplier is required' });
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'At least one item is required' });
  }

  const conn = await db.getConnection();
  try {
    // Ensure optional tax/hsn columns exist (safe for DBs created before they were added)
    try {
      await conn.query(`ALTER TABLE purchase_order_items ADD COLUMN IF NOT EXISTS tax_percent DECIMAL(5,2) DEFAULT NULL`);
    } catch (e) { /* older MySQL without IF NOT EXISTS — ignore, migration SQL covers it */ }
    try {
      await conn.query(`ALTER TABLE purchase_order_items ADD COLUMN IF NOT EXISTS hsn_number VARCHAR(50) DEFAULT ''`);
    } catch (e) { /* ignore */ }
    await conn.beginTransaction();

    const [supplierCheck] = await conn.query('SELECT id FROM suppliers WHERE id = ?', [supplierId]);
    if (!supplierCheck.length) {
      await conn.rollback();
      return res.status(400).json({ message: 'Supplier not found' });
    }

    const [countResult] = await conn.query('SELECT COUNT(*) AS cnt FROM purchase_orders');
    const poNumber = generatePONumber(countResult[0].cnt + 1);

    const shopState = await getShopState(conn);
    const supplierState = await getSupplierState(conn, supplierId);

    const gstCalculation = calculateGST(items.map((item) => ({
      quantity: Number(item.quantity) || 0,
      unitRate: Number(item.purchaseRate || 0),
      discountPercent: Number(item.discountPercent || 0),
      taxPercent: Number(item.gstPercent || item.taxPercent || 0),
    })), 0, shopState, supplierState);

    const [headerResult] = await conn.query(
      `INSERT INTO purchase_orders (po_number, po_date, supplier_id, expected_delivery_date, payment_terms, notes, payment_method, status, sub_total, discount_amount, gst_amount, cgst_amount, sgst_amount, igst_amount, other_charges, transport_charge, round_off, grand_total, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Draft', 0, 0, 0, ?, ?, ?, ?, ?, 0, 0, ?)`,
      [poNumber, poDate, supplierId, expectedDeliveryDate || null, paymentTerms || '', notes || '', paymentMethod || '',
       gstCalculation.cgst, gstCalculation.sgst, gstCalculation.igst,
       Number(otherCharges || 0), transportCharge, req.user?.id || null]
    );
    const poId = headerResult.insertId;

    let subTotal = 0;
    let discountAmount = 0;
    let gstAmount = 0;

    for (const item of items) {
      if (!item.productId || !item.quantity || item.quantity <= 0) {
        await conn.rollback();
        return res.status(400).json({ message: 'Each item needs a valid product and quantity > 0' });
      }
      const purchaseRate = Number(item.purchaseRate || 0);
      const gstPercent = Number(item.gstPercent || item.taxPercent || 0);
      const discountPercent = Number(item.discountPercent || 0);
      const taxPercent = (item.taxPercent === '' || item.taxPercent === null || item.taxPercent === undefined) ? null : Number(item.taxPercent);
      const hsnNumber = item.hsnNumber ? String(item.hsnNumber).trim() : '';
      const amount = purchaseRate * item.quantity;
      const discount = amount * discountPercent / 100;
      const gst = (amount - discount) * gstPercent / 100;

      subTotal += amount;
      discountAmount += discount;
      gstAmount += gst;

      await conn.query(
        `INSERT INTO purchase_order_items (po_id, product_id, quantity, unit_id, purchase_rate, gst_percent, tax_percent, hsn_number, discount_percent, amount, received_quantity)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        [poId, item.productId, item.quantity, item.unitId || null,
         purchaseRate, gstPercent, taxPercent, hsnNumber, discountPercent, amount]
      );
    }

    const calcRound2 = (v) => Math.round(Number(v) * 100) / 100;
    subTotal = calcRound2(subTotal);
    discountAmount = calcRound2(discountAmount);
    gstAmount = calcRound2(gstAmount);
    const transport = calcRound2(transportCharge);
    const other = calcRound2(otherCharges);
    const grandTotal = calcRound2(gstCalculation.grandTotal);

    await conn.query(
      `UPDATE purchase_orders SET sub_total = ?, discount_amount = ?, gst_amount = ?, cgst_amount = ?, sgst_amount = ?, igst_amount = ?, grand_total = ? WHERE id = ?`,
      [subTotal, discountAmount, gstAmount, gstCalculation.cgst, gstCalculation.sgst, gstCalculation.igst, grandTotal, poId]
    );

    await conn.commit();
    res.status(201).json({ message: 'Purchase Order created successfully', poId, poNumber });
  } catch (err) {
    await conn.rollback();
    console.error('Create purchase order error:', err);
    res.status(500).json({ message: 'Failed to create Purchase Order', error: err });
  } finally {
    conn.release();
  }
}

async function updatePurchaseOrder(req, res) {
  const { id } = req.params;
  const {
    poDate, supplierId, expectedDeliveryDate, paymentTerms, notes,
    items
  } = req.body;

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const shopState = await getShopState(conn);
    const supplierState = await getSupplierState(conn, supplierId);

    const gstCalculation = calculateGST((items || []).map((item) => ({
      quantity: Number(item.quantity) || 0,
      unitRate: Number(item.purchaseRate || 0),
      discountPercent: Number(item.discountPercent || 0),
      taxPercent: Number(item.gstPercent || item.taxPercent || 0),
    })), 0, shopState, supplierState);

    const [existing] = await conn.query('SELECT status, transport_charge, other_charges FROM purchase_orders WHERE id = ?', [id]);
    if (!existing.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Purchase Order not found' });
    }
    if (!['Draft', 'Sent'].includes(existing[0].status)) {
      await conn.rollback();
      return res.status(400).json({ message: 'Only Draft or Sent POs can be edited' });
    }

    await conn.query('DELETE FROM purchase_order_items WHERE po_id = ?', [id]);

    const calcRound2 = (v) => Math.round(Number(v) * 100) / 100;
    let subTotal = 0;
    let discountAmount = 0;
    let gstAmount = 0;

    if (Array.isArray(items)) {
      for (const item of items) {
        if (!item.productId || !item.quantity || item.quantity <= 0) {
          await conn.rollback();
          return res.status(400).json({ message: 'Each item needs a valid product and quantity > 0' });
        }
        const purchaseRate = Number(item.purchaseRate || 0);
        const gstPercent = Number(item.gstPercent || item.taxPercent || 0);
        const discountPercent = Number(item.discountPercent || 0);
        const taxPercent = (item.taxPercent === '' || item.taxPercent === null || item.taxPercent === undefined) ? null : Number(item.taxPercent);
        const hsnNumber = item.hsnNumber ? String(item.hsnNumber).trim() : '';
        const amount = purchaseRate * item.quantity;
        const discount = amount * discountPercent / 100;
        const gst = (amount - discount) * gstPercent / 100;

        subTotal += amount;
        discountAmount += discount;
        gstAmount += gst;

        await conn.query(
          `INSERT INTO purchase_order_items (po_id, product_id, quantity, unit_id, purchase_rate, gst_percent, tax_percent, hsn_number, discount_percent, amount, received_quantity)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, item.productId, item.quantity, item.unitId || null,
           purchaseRate, gstPercent, taxPercent, hsnNumber, discountPercent, amount, item.receivedQuantity || 0]
        );
      }
    }

    subTotal = calcRound2(subTotal);
    discountAmount = calcRound2(discountAmount);
    gstAmount = calcRound2(gstAmount);
    // Preserve existing extra charges so editing items doesn't wipe them.
    const otherCharges = calcRound2(existing[0].other_charges || 0);
    const transportCharge = calcRound2(existing[0].transport_charge || 0);
    const grandTotal = calcRound2(gstCalculation.grandTotal);

    await conn.query(
      `UPDATE purchase_orders SET
        po_date = ?, supplier_id = ?, expected_delivery_date = ?, payment_terms = ?, notes = ?,
        sub_total = ?, discount_amount = ?, gst_amount = ?, cgst_amount = ?, sgst_amount = ?, igst_amount = ?, grand_total = ?
       WHERE id = ?`,
      [poDate, supplierId, expectedDeliveryDate || null, paymentTerms || '', notes || '',
       subTotal, discountAmount, gstAmount, gstCalculation.cgst, gstCalculation.sgst, gstCalculation.igst, grandTotal, id]
    );

    await conn.commit();
    res.json({ message: 'Purchase Order updated successfully' });
  } catch (err) {
    await conn.rollback();
    console.error('Update purchase order error:', err);
    res.status(500).json({ message: 'Failed to update Purchase Order', error: err });
  } finally {
    conn.release();
  }
}

async function updatePOStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body;
  const VALID_STATUSES = ['Draft', 'Sent', 'Confirmed', 'Partially Received', 'Received', 'Cancelled'];
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ message: 'Invalid status' });
  }

  try {
    const [result] = await db.query('UPDATE purchase_orders SET status = ? WHERE id = ?', [status, id]);
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Purchase Order not found' });
    res.json({ message: 'Status updated successfully' });
  } catch (err) {
    console.error('Update PO status error:', err);
    res.status(500).json({ message: 'Failed to update status', error: err });
  }
}

async function updatePOInvoiceNumber(req, res) {
  const { id } = req.params;
  const { supplierInvoiceNumber } = req.body;

  try {
    const [existing] = await db.query('SELECT status FROM purchase_orders WHERE id = ?', [id]);
    if (!existing.length) return res.status(404).json({ message: 'Purchase Order not found' });
    if (existing[0].status === 'Cancelled') {
      return res.status(400).json({ message: 'Cancelled purchases cannot be edited' });
    }
    await db.query('UPDATE purchase_orders SET supplier_invoice_number = ? WHERE id = ?', [
      supplierInvoiceNumber ? String(supplierInvoiceNumber).trim() : '',
      id,
    ]);
    res.json({ message: 'Invoice number saved' });
  } catch (err) {
    console.error('Update PO invoice number error:', err);
    res.status(500).json({ message: 'Failed to save invoice number', error: err });
  }
}

async function getLatestOrdersBySupplier(req, res) {
  try {
    const { supplierId } = req.params;
    const { limit = 5 } = req.query;

    const [orders] = await db.query(
      `SELECT po.id, po.po_number AS poNumber, po.po_date AS poDate,
              po.status, po.grand_total AS grandTotal,
              s.supplier_name AS supplierName,
              (SELECT COUNT(*) FROM purchase_order_items WHERE po_id = po.id) AS itemCount
       FROM purchase_orders po
       LEFT JOIN suppliers s ON s.id = po.supplier_id
       WHERE po.supplier_id = ?
       ORDER BY po.id DESC
       LIMIT ?`,
      [supplierId, parseInt(limit)]
    );

    res.json(orders);
  } catch (err) {
    console.error('Get latest orders by supplier error:', err);
    res.status(500).json({ message: 'Error fetching orders', error: err });
  }
}

async function deletePurchaseOrder(req, res) {
  const { id } = req.params;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [existing] = await conn.query('SELECT status FROM purchase_orders WHERE id = ?', [id]);
    if (!existing.length) {
      await conn.rollback();
      return res.status(404).json({ message: 'Purchase Order not found' });
    }
    if (existing[0].status !== 'Draft') {
      await conn.rollback();
      return res.status(400).json({ message: 'Only Draft POs can be deleted' });
    }
    await conn.query('DELETE FROM purchase_order_items WHERE po_id = ?', [id]);
    await conn.query('DELETE FROM purchase_orders WHERE id = ?', [id]);
    await conn.commit();
    res.json({ message: 'Purchase Order deleted successfully' });
  } catch (err) {
    await conn.rollback();
    console.error('Delete purchase order error:', err);
    res.status(500).json({ message: 'Failed to delete Purchase Order', error: err });
  } finally {
    conn.release();
  }
}


// ─── Supplier invoice files (bill scan/photo uploaded from device) ──────────
// Stored on disk per purchase order — no DB migration needed:
//   backend/uploads/purchase-orders/<poId>/<timestamp>-<originalName>
const INVOICE_FILE_ROOT = path.join(__dirname, '..', 'uploads', 'purchase-orders');
const INVOICE_FILE_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 'image/webp'];

function poInvoiceDir(poId) {
  return path.join(INVOICE_FILE_ROOT, String(poId));
}

const poInvoiceUpload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, cb) => {
      const dir = poInvoiceDir(req.params.id);
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (_req, file, cb) => {
      const safe = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
      cb(null, `${Date.now()}-${safe}`);
    },
  }),
  fileFilter: (_req, file, cb) => {
    if (INVOICE_FILE_MIME.includes(file.mimetype)) return cb(null, true);
    cb(new Error('Only PDF, JPG, PNG or WEBP files are allowed'));
  },
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
});

async function poExists(id) {
  const [rows] = await db.query('SELECT id FROM purchase_orders WHERE id = ?', [id]);
  return rows.length > 0;
}

async function uploadPOInvoiceFile(req, res) {
  try {
    const { id } = req.params;
    if (!(await poExists(id))) {
      if (req.file) fs.unlink(req.file.path, () => {});
      return res.status(404).json({ message: 'Purchase not found' });
    }
    if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
    res.status(201).json({
      message: 'Invoice uploaded successfully',
      file: {
        name: req.file.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        url: `/uploads/purchase-orders/${id}/${req.file.filename}`,
      },
    });
  } catch (err) {
    console.error('Upload PO invoice file error:', err);
    res.status(500).json({ message: 'Failed to upload file', error: err.message });
  }
}

function readPOInvoiceFiles(id) {
  const dir = poInvoiceDir(id);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => fs.statSync(path.join(dir, name)).isFile())
    .map((name) => {
      const stat = fs.statSync(path.join(dir, name));
      const lower = name.toLowerCase();
      const isImage = lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png') || lower.endsWith('.webp');
      return {
        name,
        originalName: name.replace(/^\d+-/, ''),
        size: stat.size,
        uploadedAt: stat.mtime,
        isImage,
        url: `/uploads/purchase-orders/${id}/${name}`,
      };
    })
    .sort((a, b) => b.name.localeCompare(a.name));
}

async function listPOInvoiceFiles(req, res) {
  try {
    const { id } = req.params;
    if (!(await poExists(id))) return res.status(404).json({ message: 'Purchase not found' });
    res.json(readPOInvoiceFiles(id));
  } catch (err) {
    console.error('List PO invoice files error:', err);
    res.status(500).json({ message: 'Failed to list files', error: err });
  }
}


async function downloadPOInvoiceFile(req, res) {
  try {
    const { id, filename } = req.params;
    if (!(await poExists(id))) return res.status(404).json({ message: 'Purchase not found' });
    const filePath = path.join(poInvoiceDir(id), path.basename(filename));
    if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'File not found' });
    res.sendFile(filePath);
  } catch (err) {
    console.error('Download PO invoice file error:', err);
    res.status(500).json({ message: 'Failed to load file', error: err });
  }
}

async function deletePOInvoiceFile(req, res) {
  try {
    const { id, filename } = req.params;
    if (!(await poExists(id))) return res.status(404).json({ message: 'Purchase not found' });
    const safe = path.basename(filename);
    const filePath = path.join(poInvoiceDir(id), safe);
    if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'File not found' });
    fs.unlinkSync(filePath);
    res.json({ message: 'Invoice file removed' });
  } catch (err) {
    console.error('Delete PO invoice file error:', err);
    res.status(500).json({ message: 'Failed to remove file', error: err });
  }
}

module.exports = { getAllPurchaseOrders, getPurchaseOrderById, createPurchaseOrder, updatePurchaseOrder, updatePOStatus, deletePurchaseOrder, getLatestOrdersBySupplier, poInvoiceUpload, uploadPOInvoiceFile, listPOInvoiceFiles, deletePOInvoiceFile, downloadPOInvoiceFile, updatePOInvoiceNumber };