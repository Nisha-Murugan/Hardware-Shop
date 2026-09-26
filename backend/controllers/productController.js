const db = require('../config/db');
const { getSuggestedSpecs } = require('../config/categorySpecs');

function formatWarrantyRow(row) {
  if (!row) return null;
  const isYes = row.isAvailable === 'Yes' || row.isAvailable === 1 || row.isAvailable === '1' || row.isAvailable === true;
  return {
    ...row,
    isAvailable: isYes ? 'Yes' : 'No'
  };
}

const PRODUCT_ACTIVITY_FIELDS = `
        COALESCE(pa.totalPurchased, 0) AS totalPurchased,
        pa.lastPurchaseDate,
        COALESCE(sa.totalSold, 0) AS totalSold,
        sa.lastSaleDate,`;

const PRODUCT_ACTIVITY_JOINS = `
       LEFT JOIN (
         SELECT
           product_id,
           SUM(CASE
             WHEN transaction_type = 'Purchase'
               AND COALESCE(reference_type, '') <> 'Opening'
             THEN quantity
             ELSE 0
           END) AS totalPurchased,
           MAX(CASE
             WHEN transaction_type = 'Purchase'
               AND COALESCE(reference_type, '') <> 'Opening'
             THEN transaction_date
             ELSE NULL
           END) AS lastPurchaseDate
         FROM stock_transactions
         GROUP BY product_id
       ) pa ON pa.product_id = p.id
       LEFT JOIN (
         SELECT
           si.product_id,
           SUM(si.quantity) AS totalSold,
           MAX(s.sale_date) AS lastSaleDate
         FROM sales_items si
         INNER JOIN sales s ON s.id = si.sale_id
         GROUP BY si.product_id
       ) sa ON sa.product_id = p.id`;


async function getAllProducts(req, res) {
  try {
    const { search = '', categoryId, brandId, status = '' } = req.query;
    const params = [];
    const filters = [];

    if (search) {
      filters.push('(p.product_name LIKE ? OR p.sku LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (categoryId) {
      filters.push('p.category_id = ?');
      params.push(categoryId);
    }
    if (brandId) {
      filters.push('p.brand_id = ?');
      params.push(brandId);
    }
    if (status) {
      filters.push('p.product_status = ?');
      params.push(status);
    }

    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';

    const [results] = await db.query(
      `SELECT
        p.id,
        p.product_name AS productName,
        p.sku,
        p.category_id AS categoryId,
        c.category_name AS categoryName,
         c.category_name AS productType,
        p.sub_category AS subCategory,

        p.brand_id AS brandId,
        b.brand_name AS brandName,
        p.unit_id AS unitId,
        u.unit_name AS unitName,
        p.size_capacity AS sizeCapacity,
        p.storage_location_id AS storageLocationId,
        sl.floor_area AS godownName,
        sl.rack,
        sl.shelf,
        sl.location_code AS locationCode,
        p.supplier_id AS supplierId,
        s.supplier_name AS supplierName,
        p.description,
        p.mrp,
        p.purchase_price AS purchasePrice,
        p.wholesale_price AS wholesalePrice,
        p.selling_price AS sellingPrice,
        p.gst_percent AS gstPercent,
        p.tax_percent AS taxPercent,
        p.hsn_number AS hsnNumber,
        p.discount_percent AS discountPercent,
         p.discount_available AS discountAvailable,
         p.recent_issue_date AS recentIssueDate,

        p.opening_stock AS openingStock,
        COALESCE(
          (SELECT SUM(st.quantity) FROM stock_transactions st WHERE st.product_id = p.id),
          p.opening_stock
        ) AS currentStock,
         ${PRODUCT_ACTIVITY_FIELDS}

        p.min_stock_level AS minStockLevel,
        p.reorder_level AS reorderLevel,
        p.max_stock_level AS maxStockLevel,
        p.product_status AS productStatus,
        p.created_at AS createdAt,
        p.updated_at AS updatedAt
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN units u ON u.id = p.unit_id
       LEFT JOIN storage_locations sl ON sl.id = p.storage_location_id
       LEFT JOIN suppliers s ON s.id = p.supplier_id
       ${PRODUCT_ACTIVITY_JOINS}
       ${where}
       ORDER BY p.id DESC`,
      params
    );
    res.json(results);
  } catch (err) {
    console.error('Get products error:', err);
    res.status(500).json({ message: 'Error fetching products', error: err });
  }
}

async function getProductById(req, res) {
  try {
    const { id } = req.params;

    const [rows] = await db.query(
      `SELECT
        p.id,
        p.product_name AS productName,
        p.sku,
        p.category_id AS categoryId,
        c.category_name AS categoryName,
         c.category_name AS productType,

        p.sub_category AS subCategory,
        p.brand_id AS brandId,
        b.brand_name AS brandName,
        p.unit_id AS unitId,
        u.unit_name AS unitName,
        p.size_capacity AS sizeCapacity,
        p.storage_location_id AS storageLocationId,
        sl.floor_area AS godownName,
        sl.rack,
        sl.shelf,
        sl.location_code AS locationCode,
        p.supplier_id AS supplierId,
        s.supplier_name AS supplierName,
        p.description,
        p.mrp,
        p.purchase_price AS purchasePrice,
        p.wholesale_price AS wholesalePrice,
        p.selling_price AS sellingPrice,
        p.gst_percent AS gstPercent,
        p.tax_percent AS taxPercent,
        p.hsn_number AS hsnNumber,
        p.discount_percent AS discountPercent,
         p.discount_available AS discountAvailable,
         p.recent_issue_date AS recentIssueDate,

        p.opening_stock AS openingStock,
         ${PRODUCT_ACTIVITY_FIELDS}
        p.min_stock_level AS minStockLevel,
        p.reorder_level AS reorderLevel,
        p.max_stock_level AS maxStockLevel,
        p.product_status AS productStatus,
        p.created_at AS createdAt,
        p.updated_at AS updatedAt
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN units u ON u.id = p.unit_id
       LEFT JOIN storage_locations sl ON sl.id = p.storage_location_id
       LEFT JOIN suppliers s ON s.id = p.supplier_id
       ${PRODUCT_ACTIVITY_JOINS}
       WHERE p.id = ?`,
      [id]
    );

    if (!rows.length) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const product = rows[0];

    const categoryName = product.categoryName || '';
    const suggestedSpecs = getSuggestedSpecs(categoryName).map((name) => ({ name }));

    const [specs] = await db.query(
      `SELECT id, product_id AS productId, spec_name AS specName, spec_value AS specValue, unit
       FROM product_specifications
       WHERE product_id = ?
       ORDER BY id`,
      [id]
    );

    const [warrantyRows] = await db.query(
      `SELECT id, product_id AS productId, is_available AS isAvailable, period, period_unit AS periodUnit,
              warranty_type AS warrantyType, terms
       FROM product_warranty
       WHERE product_id = ?`,
      [id]
    );

    const [stockRows] = await db.query(
      `SELECT
         COALESCE(
           (SELECT SUM(st.quantity) FROM stock_transactions st WHERE st.product_id = p.id),
           p.opening_stock
         ) AS currentStock
       FROM products p
       WHERE p.id = ?`,
      [id]
    );

    res.json({
      ...product,
      specifications: specs,
      warranty: formatWarrantyRow(warrantyRows[0]),
      currentStock: Number(stockRows[0]?.currentStock || 0),
      suggestedSpecs
    });
  } catch (err) {
    console.error('Get product by id error:', err);
    res.status(500).json({ message: 'Error fetching product', error: err });
  }
}

async function createProduct(req, res) {
  const {
    productName = '',
    sku = '',
    categoryId = null,
    subCategory = '',
    brandId = null,
    unitId = null,
    sizeCapacity = '',
    storageLocationId = null,
    floor = '',
    rack = '',
    shelf = '',
    locationCode = '',
    supplierId = null,
    description = '',
    lastPurchaseRate = null,
    averagePurchaseRate = null,
    mrp = null,
    purchasePrice = null,
    wholesalePrice = null,
    sellingPrice = 0,
    gstPercent = 0,
    taxPercent = null,
    hsnNumber = '',
    discountPercent = 0,
    discountAvailable = 'No',
    recentIssueDate = null,
    openingStock = 0,
    minStockLevel = null,
    reorderLevel = null,
    maxStockLevel = null,
    productStatus = 'Active'
  } = req.body;

  try {
    // Find or create storage location if floor/rack/shelf provided and no storageLocationId
    let resolvedStorageLocationId = storageLocationId;

    if (!resolvedStorageLocationId && (floor || rack || shelf)) {
      // Try to find existing storage location matching floor/rack/shelf
      const [existing] = await db.query(
        `SELECT id FROM storage_locations
         WHERE (floor_area = ? OR ? = '')
           AND (rack = ? OR ? = '')
           AND (shelf = ? OR ? = '')
         LIMIT 1`,
        [floor || '', rack || '', shelf || '', rack || '', floor || '', shelf || '', floor || '']
      );

      if (existing.length > 0) {
        resolvedStorageLocationId = existing[0].id;
      } else {
        // Create new storage location
        const [newLocation] = await db.query(
          `INSERT INTO storage_locations (floor_area, rack, shelf, location_code, status)
           VALUES (?, ?, ?, ?, ?)`,
          [floor || '', rack || '', shelf || '', locationCode || '', 'Active']
        );
        resolvedStorageLocationId = newLocation.insertId;
      }
    }

    const [result] = await db.query(
      `INSERT INTO products
        (product_name, sku, category_id, sub_category, brand_id, unit_id, size_capacity, storage_location_id, supplier_id,
         description, last_purchase_rate, average_purchase_rate, mrp, purchase_price, wholesale_price, selling_price, gst_percent, tax_percent, hsn_number, discount_percent, discount_available, recent_issue_date,
         opening_stock, min_stock_level, reorder_level, max_stock_level, product_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, 
      [
        productName,
        sku.trim() !== '' ? sku.trim() : null,
        categoryId || null,
        subCategory || null,
        brandId || null,
        unitId || null,
        sizeCapacity || '',
        resolvedStorageLocationId || null,
        supplierId || null,
        description || '',
        lastPurchaseRate || null,
        averagePurchaseRate || null,
        mrp || null,
        purchasePrice || null,
        wholesalePrice || null,
        sellingPrice,
        gstPercent || 0,
        taxPercent === '' || taxPercent === undefined || taxPercent === null ? null : Number(taxPercent),
        hsnNumber ? String(hsnNumber).trim() : '',
        discountPercent || 0,
         discountAvailable === 'Yes' ? 'Yes' : 'No',
         recentIssueDate || null,

        openingStock,
        minStockLevel || null,
        reorderLevel || null,
        maxStockLevel || null,
        productStatus || 'Active'
      ]
    );

    await db.query(
      `INSERT INTO stock_transactions
        (product_id, transaction_type, quantity, reference_type, reference_id, transaction_date, remarks)
       VALUES (?, 'Purchase', ?, 'Opening', ?, CURDATE(), ?)`,
      [result.insertId, openingStock, result.insertId, `Opening stock for ${productName}`]
    );

    if (req.body.warranty && typeof req.body.warranty === 'object') {
      const w = req.body.warranty;
      const isYes = w.isAvailable === 'Yes' || w.isAvailable === 1 || w.isAvailable === '1' || w.isAvailable === true;
      if (isYes) {
        await db.query(
          `INSERT INTO product_warranty
            (product_id, is_available, period, period_unit, warranty_type, terms)
           VALUES (?, 'Yes', ?, ?, ?, ?)`,
          [result.insertId, w.period || null, w.periodUnit || 'Years', w.warrantyType || '', w.terms || '']
        );
      }
    }

    res.status(201).json({ message: 'Product added successfully', productId: result.insertId });
  } catch (err) {
    console.error('Create product error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Product with this SKU already exists' });
    }
    res.status(500).json({ message: 'Failed to create product', error: err });
  }
}

async function updateProduct(req, res) {
  const { id } = req.params;
  const {
    productName = '',
    sku = '',
    categoryId = null,
    subCategory = '',
    brandId = null,
    unitId = null,
    sizeCapacity = '',
    storageLocationId = null,
    floor = '',
    rack = '',
    shelf = '',
    locationCode = '',
    supplierId = null,
    description = '',
    lastPurchaseRate = null,
    averagePurchaseRate = null,
    mrp = null,
    purchasePrice = null,
    wholesalePrice = null,
    sellingPrice = 0,
    gstPercent = 0,
    taxPercent = null,
    hsnNumber = '',
    discountPercent = 0,
    discountAvailable = 'No',
    recentIssueDate = null,
    openingStock = 0,
    minStockLevel = null,
    reorderLevel = null,
    maxStockLevel = null,
    productStatus = 'Active'
  } = req.body;

  try {
    const trimmedSku = sku.trim();

    if (trimmedSku) {
      const [dup] = await db.query(
        'SELECT id FROM products WHERE sku = ? AND id != ?',
        [trimmedSku, id]
      );
      if (dup.length > 0) {
        return res.status(409).json({ message: 'Product with this SKU already exists' });
      }
    }

    let resolvedStorageLocationId = storageLocationId;

    if (!resolvedStorageLocationId && (floor || rack || shelf)) {
      const [existing] = await db.query(
        `SELECT id FROM storage_locations
         WHERE (floor_area = ? OR ? = '')
           AND (rack = ? OR ? = '')
           AND (shelf = ? OR ? = '')
         LIMIT 1`,
        [floor || '', rack || '', shelf || '', rack || '', floor || '', shelf || '', floor || '']
      );

      if (existing.length > 0) {
        resolvedStorageLocationId = existing[0].id;
      } else {
        const [newLocation] = await db.query(
          `INSERT INTO storage_locations (floor_area, rack, shelf, location_code, status)
           VALUES (?, ?, ?, ?, ?)`,
          [floor || '', rack || '', shelf || '', locationCode || '', 'Active']
        );
        resolvedStorageLocationId = newLocation.insertId;
      }
    }

    const [result] = await db.query(
      `UPDATE products SET
        product_name = ?, sku = ?, category_id = ?, sub_category = ?, brand_id = ?, unit_id = ?, size_capacity = ?, storage_location_id = ?, supplier_id = ?,
        description = ?, last_purchase_rate = ?, average_purchase_rate = ?, mrp = ?, purchase_price = ?, wholesale_price = ?, selling_price = ?, gst_percent = ?, tax_percent = ?, hsn_number = ?, discount_percent = ?,
         discount_available = ?, recent_issue_date = ?,

        opening_stock = ?, min_stock_level = ?, reorder_level = ?, max_stock_level = ?, product_status = ?
       WHERE id = ?`,
      [
        productName,
        trimmedSku || null,
        categoryId || null,
        subCategory || null,
        brandId || null,
        unitId || null,
        sizeCapacity || '',
        resolvedStorageLocationId || null,
        supplierId || null,
        description || '',
        lastPurchaseRate || null,
        averagePurchaseRate || null,
        mrp || null,
        purchasePrice || null,
        wholesalePrice || null,
        sellingPrice,
        gstPercent || 0,
        taxPercent === '' || taxPercent === undefined || taxPercent === null ? null : Number(taxPercent),
        hsnNumber ? String(hsnNumber).trim() : '',
        discountPercent || 0,
         discountAvailable === 'Yes' ? 'Yes' : 'No',
         recentIssueDate || null,

        openingStock,
        minStockLevel || null,
        reorderLevel || null,
        maxStockLevel || null,
        productStatus || 'Active',
        id
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (req.body.warranty && typeof req.body.warranty === 'object') {
      const w = req.body.warranty;
      const isYes = w.isAvailable === 'Yes' || w.isAvailable === 1 || w.isAvailable === '1' || w.isAvailable === true;
      const normIsAvailable = isYes ? 'Yes' : 'No';
      const normPeriod = isYes && w.period !== null && w.period !== undefined && w.period !== '' ? Number(w.period) : null;
      const [existingW] = await db.query('SELECT id FROM product_warranty WHERE product_id = ?', [id]);
      if (existingW.length) {
        await db.query(
          `UPDATE product_warranty SET
            is_available = ?, period = ?, period_unit = ?, warranty_type = ?, terms = ?
           WHERE product_id = ?`,
          [normIsAvailable, normPeriod, w.periodUnit || 'Years', isYes ? (w.warrantyType || '') : '', isYes ? (w.terms || '') : '', id]
        );
      } else if (normIsAvailable === 'Yes') {
        await db.query(
          `INSERT INTO product_warranty
            (product_id, is_available, period, period_unit, warranty_type, terms)
           VALUES (?, 'Yes', ?, ?, ?, ?)`,
          [id, normPeriod, w.periodUnit || 'Years', w.warrantyType || '', w.terms || '']
        );
      }
    }

    res.json({ message: 'Product updated successfully' });
  } catch (err) {
    console.error('Update product error:', err);
    res.status(500).json({ message: 'Failed to update product', error: err });
  }
}

async function deleteProduct(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM products WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({ message: 'Failed to delete product', error: err });
  }
}

async function getLatestPurchaseOrderForProduct(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      `SELECT po.id AS purchaseOrderId,
              po.po_number AS poNumber,
              po.po_date AS poDate,
              po.status,
              s.supplier_name AS supplierName,
              poi.quantity AS orderedQuantity,
              poi.received_quantity AS receivedQuantity
       FROM purchase_order_items poi
       INNER JOIN purchase_orders po ON po.id = poi.po_id
       LEFT JOIN suppliers s ON s.id = po.supplier_id
       WHERE poi.product_id = ?
       ORDER BY po.id DESC
       LIMIT 1`,
      [id]
    );

    if (!rows.length) {
      return res.json({
        hasOrder: false,
        receiptStatus: 'Not Received',
      });
    }

    const row = rows[0];
    const orderedQuantity = Number(row.orderedQuantity) || 0;
    const receivedQuantity = Number(row.receivedQuantity) || 0;
    const pendingQuantity = Math.max(orderedQuantity - receivedQuantity, 0);
    const receiptStatus = receivedQuantity <= 0
      ? 'Not Received'
      : pendingQuantity === 0
        ? 'Received'
        : 'Partially Received';

    return res.json({
      hasOrder: true,
      ...row,
      orderedQuantity,
      receivedQuantity,
      pendingQuantity,
      receiptStatus,
    });
  } catch (err) {
    console.error('Get latest purchase order for product error:', err);
    return res.status(500).json({ message: 'Error fetching product purchase history', error: err });
  }
}

async function getProductSpecifications(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      `SELECT id, product_id AS productId, spec_name AS specName, spec_value AS specValue, unit
       FROM product_specifications
       WHERE product_id = ?
       ORDER BY id`,
      [id]
    );
    res.json(rows);
  } catch (err) {
    console.error('Get product specifications error:', err);
    res.status(500).json({ message: 'Error fetching specifications', error: err });
  }
}

async function addProductSpecification(req, res) {
  const { id } = req.params;
  const { specName, specValue, unit } = req.body;

  try {
    const [result] = await db.query(
      'INSERT INTO product_specifications (product_id, spec_name, spec_value, unit) VALUES (?, ?, ?, ?)',
      [id, specName || '', specValue || '', unit || '']
    );
    res.status(201).json({ message: 'Specification added', specId: result.insertId });
  } catch (err) {
    console.error('Add specification error:', err);
    res.status(500).json({ message: 'Failed to add specification', error: err });
  }
}

async function updateProductSpecification(req, res) {
  const { id, specId } = req.params;
  const { specName, specValue, unit } = req.body;

  try {
    const [result] = await db.query(
      'UPDATE product_specifications SET spec_name = ?, spec_value = ?, unit = ? WHERE id = ? AND product_id = ?',
      [specName, specValue, unit || '', specId, id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Specification not found' });
    }
    res.json({ message: 'Specification updated' });
  } catch (err) {
    console.error('Update specification error:', err);
    res.status(500).json({ message: 'Failed to update specification', error: err });
  }
}

async function deleteProductSpecification(req, res) {
  const { id, specId } = req.params;

  try {
    const [result] = await db.query('DELETE FROM product_specifications WHERE id = ? AND product_id = ?', [specId, id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Specification not found' });
    }
    res.json({ message: 'Specification deleted' });
  } catch (err) {
    console.error('Delete specification error:', err);
    res.status(500).json({ message: 'Failed to delete specification', error: err });
  }
}

async function getProductWarranty(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await db.query(
      `SELECT id, product_id AS productId, is_available AS isAvailable, period, period_unit AS periodUnit,
              warranty_type AS warrantyType, terms
       FROM product_warranty
       WHERE product_id = ?`,
      [id]
    );
    res.json(formatWarrantyRow(rows[0]));
  } catch (err) {
    console.error('Get product warranty error:', err);
    res.status(500).json({ message: 'Error fetching warranty', error: err });
  }
}

async function setProductWarranty(req, res) {
  const { id } = req.params;
  const { isAvailable, period, periodUnit, warrantyType, terms } = req.body;
  const isYes = isAvailable === 'Yes' || isAvailable === 1 || isAvailable === '1' || isAvailable === true;
  const normIsAvailable = isYes ? 'Yes' : 'No';
  const normPeriod = isYes && period !== null && period !== undefined && period !== '' ? Number(period) : null;
  const normPeriodUnit = periodUnit || 'Years';
  const normWarrantyType = isYes ? (warrantyType || '') : '';
  const normTerms = isYes ? (terms || '') : '';

  try {
    const [existing] = await db.query('SELECT id FROM product_warranty WHERE product_id = ?', [id]);

    if (existing.length) {
      await db.query(
        `UPDATE product_warranty SET
          is_available = ?, period = ?, period_unit = ?, warranty_type = ?, terms = ?
         WHERE product_id = ?`,
        [normIsAvailable, normPeriod, normPeriodUnit, normWarrantyType, normTerms, id]
      );
      res.json({ message: 'Warranty updated' });
    } else {
      const [result] = await db.query(
        `INSERT INTO product_warranty
          (product_id, is_available, period, period_unit, warranty_type, terms)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, normIsAvailable, normPeriod, normPeriodUnit, normWarrantyType, normTerms]
      );
      res.status(201).json({ message: 'Warranty added', warrantyId: result.insertId });
    }
  } catch (err) {
    console.error('Set warranty error:', err);
    res.status(500).json({ message: 'Failed to save warranty', error: err });
  }
}

async function deleteProductWarranty(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM product_warranty WHERE product_id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Warranty not found' });
    }
    res.json({ message: 'Warranty deleted' });
  } catch (err) {
    console.error('Delete warranty error:', err);
    res.status(500).json({ message: 'Failed to delete warranty', error: err });
  }
}

module.exports = {
  getAllProducts,
  getProductById,
  getLatestPurchaseOrderForProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductSpecifications,
  addProductSpecification,
  updateProductSpecification,
  deleteProductSpecification,
  getProductWarranty,
  setProductWarranty,
  deleteProductWarranty
};