function validateLogin(req, res, next) {
  const { username, email, password } = req.body;
  // `username` is the login id; `email` is still accepted for older accounts.
  if ((!username && !email) || !password) {
    return res.status(400).json({ status: 'Error', message: 'Username and password are required' });
  }
  next();
}

function validateUser(req, res, next) {
  const { username, name, password, role } = req.body;
  if (!String(username ?? name ?? '').trim() || !password) {
    return res.status(400).json({ message: 'Username and password are required' });
  }
  if (role) {
    const VALID_ROLES = ['OWNER', 'ADMIN', 'SALESMAN', 'PURCHASE'];
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
  }
  next();
}

function validateSupplier(req, res, next) {
  const { supplierName, phone } = req.body;
  if (!supplierName || !phone) {
    return res.status(400).json({ message: 'Supplier name and phone are required' });
  }
  next();
}

function validateUnit(req, res, next) {
  const { unitName } = req.body;
  if (!unitName || !String(unitName).trim()) {
    return res.status(400).json({ message: 'Unit name is required' });
  }
  next();
}

function validateB2bCustomer(req, res, next) {
  const { companyName } = req.body;
  if (!companyName || !String(companyName).trim()) {
    return res.status(400).json({ message: 'Company name is required' });
  }
  next();
}

function validateB2cCustomer(req, res, next) {
  const { customerName } = req.body;
  if (!customerName || !String(customerName).trim()) {
    return res.status(400).json({ message: 'Customer name is required' });
  }
  next();
}

function validateCategory(req, res, next) {
  const { categoryName, categoryCode } = req.body;
  if (!categoryName || !String(categoryName).trim()) {
    return res.status(400).json({ message: 'Category name is required' });
  }
  if (!categoryCode || !String(categoryCode).trim()) {
    return res.status(400).json({ message: 'Category code is required' });
  }
  next();
}

function validateSubCategory(req, res, next) {
  const { categoryId, subCategoryName } = req.body;
  if (!categoryId) {
    return res.status(400).json({ message: 'Category is required' });
  }
  if (!subCategoryName || !String(subCategoryName).trim()) {
    return res.status(400).json({ message: 'Sub category name is required' });
  }
  next();
}

function validateBrand(req, res, next) {
  const { brandName } = req.body;
  if (!brandName || !String(brandName).trim()) {
    return res.status(400).json({ message: 'Brand name is required' });
  }
  next();
}

function validateStorageLocation(req, res, next) {
  const { godownName } = req.body;
  if (!godownName || !String(godownName).trim()) {
    return res.status(400).json({ message: 'Godown / warehouse name is required' });
  }
  next();
}

function validateCustomer(req, res, next) {
  const { customerName, mobile } = req.body;
  if (!customerName || !String(customerName).trim()) {
    return res.status(400).json({ message: 'Customer name is required' });
  }
  if (!mobile || !String(mobile).trim()) {
    return res.status(400).json({ message: 'Mobile number is required' });
  }
  next();
}

function validateBranch(req, res, next) {
  const { branchName, branchCode, phone } = req.body;
  if (!branchName || !String(branchName).trim()) {
    return res.status(400).json({ message: 'Branch name is required' });
  }
  if (!branchCode || !String(branchCode).trim()) {
    return res.status(400).json({ message: 'Branch code is required' });
  }
  if (!phone || !String(phone).trim()) {
    return res.status(400).json({ message: 'Phone number is required' });
  }
  next();
}

function validatePurchase(req, res, next) {
  const { purchaseDate, supplierId, items } = req.body;
  if (!purchaseDate) {
    return res.status(400).json({ message: 'Purchase date is required' });
  }
  if (!supplierId) {
    return res.status(400).json({ message: 'Supplier is required' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'At least one item is required' });
  }
  next();
}

function validateSale(req, res, next) {
  const { saleDate, items } = req.body;
  if (!saleDate) {
    return res.status(400).json({ message: 'Sale date is required' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'At least one item is required' });
  }
  next();
}

function validateStockAdjustment(req, res, next) {
  const quantity = Number(req.body.quantity);
  if (!Number.isFinite(quantity) || quantity === 0) {
    return res.status(400).json({ message: 'Adjustment quantity must be a non-zero number' });
  }
  next();
}
function validateProduct(req, res, next) {
  const num = (v) => Number(v);

  // Size / Capacity is optional. If provided, it must be a string ≤ 100 chars.
  if (req.body.sizeCapacity !== undefined && req.body.sizeCapacity !== null && req.body.sizeCapacity !== '') {
    if (typeof req.body.sizeCapacity !== 'string' || req.body.sizeCapacity.trim().length > 100) {
      return res.status(400).json({ message: 'Size / Capacity must be 100 characters or less' });
    }
  }

  if (req.body.sellingPrice !== undefined && req.body.sellingPrice !== '' && (isNaN(num(req.body.sellingPrice)) || num(req.body.sellingPrice) < 0)) {
    return res.status(400).json({ message: 'Selling price must be a valid non-negative number' });
  }
  if (req.body.purchasePrice !== undefined && req.body.purchasePrice !== '' && (isNaN(num(req.body.purchasePrice)) || num(req.body.purchasePrice) < 0)) {
    return res.status(400).json({ message: 'Purchase price must be a valid non-negative number' });
  }
  if (req.body.openingStock !== undefined && req.body.openingStock !== '' && (isNaN(num(req.body.openingStock)) || num(req.body.openingStock) < 0)) {
    return res.status(400).json({ message: 'Opening stock must be a valid non-negative number' });
  }
  if (req.body.mrp !== undefined && req.body.mrp !== '' && (isNaN(num(req.body.mrp)) || num(req.body.mrp) < 0)) {
    return res.status(400).json({ message: 'MRP must be a valid non-negative number' });
  }
  if (req.body.wholesalePrice !== undefined && req.body.wholesalePrice !== '' && (isNaN(num(req.body.wholesalePrice)) || num(req.body.wholesalePrice) < 0)) {
    return res.status(400).json({ message: 'Wholesale price must be a valid non-negative number' });
  }
  if (req.body.gstPercent !== undefined && req.body.gstPercent !== '' && (isNaN(num(req.body.gstPercent)) || num(req.body.gstPercent) < 0 || num(req.body.gstPercent) > 100)) {
    return res.status(400).json({ message: 'GST % must be between 0 and 100' });
  }
  if (req.body.discountPercent !== undefined && req.body.discountPercent !== '' && (isNaN(num(req.body.discountPercent)) || num(req.body.discountPercent) < 0 || num(req.body.discountPercent) > 100)) {
    return res.status(400).json({ message: 'Discount % must be between 0 and 100' });
  }
  if (req.body.minStockLevel !== undefined && req.body.minStockLevel !== '' && (isNaN(num(req.body.minStockLevel)) || num(req.body.minStockLevel) < 0)) {
    return res.status(400).json({ message: 'Minimum stock level must be a valid non-negative number' });
  }
  if (req.body.reorderLevel !== undefined && req.body.reorderLevel !== '' && (isNaN(num(req.body.reorderLevel)) || num(req.body.reorderLevel) < 0)) {
    return res.status(400).json({ message: 'Reorder level must be a valid non-negative number' });
  }
  if (req.body.maxStockLevel !== undefined && req.body.maxStockLevel !== '' && (isNaN(num(req.body.maxStockLevel)) || num(req.body.maxStockLevel) < 0)) {
    return res.status(400).json({ message: 'Maximum stock level must be a valid non-negative number' });
  }

  next();
}

function validatePurchaseOrder(req, res, next) {
  const { poDate, supplierId, items } = req.body;
  if (!poDate) return res.status(400).json({ message: 'PO date is required' });
  if (!supplierId) return res.status(400).json({ message: 'Supplier is required' });
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'At least one item is required' });
  }
  next();
}

function validatePurchaseReceive(req, res, next) {
  const { poId, receiveDate, items } = req.body;
  if (!poId) return res.status(400).json({ message: 'Purchase Order is required' });
  if (!receiveDate) return res.status(400).json({ message: 'Receive date is required' });
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'At least one item is required' });
  }
  next();
}

function validatePurchaseInvoice(req, res, next) {
  const { invoiceNumber, invoiceDate, supplierId, items } = req.body;
  if (!invoiceNumber) return res.status(400).json({ message: 'Invoice number is required' });
  if (!invoiceDate) return res.status(400).json({ message: 'Invoice date is required' });
  if (!supplierId) return res.status(400).json({ message: 'Supplier is required' });
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'At least one item is required' });
  }
  next();
}

function validateSupplierPayment(req, res, next) {
  const { supplierId, invoiceId, paymentDate, paidAmount, paymentMethod } = req.body;
  if (!supplierId) return res.status(400).json({ message: 'Supplier is required' });
  if (!invoiceId) return res.status(400).json({ message: 'Invoice is required' });
  if (!paymentDate) return res.status(400).json({ message: 'Payment date is required' });
  if (!paidAmount || Number(paidAmount) <= 0) return res.status(400).json({ message: 'Paid amount must be greater than 0' });
  if (!paymentMethod) return res.status(400).json({ message: 'Payment method is required' });
  const VALID_METHODS = ['Cash', 'Bank Transfer', 'UPI', 'Cheque'];
  if (!VALID_METHODS.includes(paymentMethod)) {
    return res.status(400).json({ message: 'Invalid payment method' });
  }
  next();
}

function validatePurchaseReturn(req, res, next) {
  const { returnDate, supplierId, reason, items } = req.body;
  if (!returnDate) return res.status(400).json({ message: 'Return date is required' });
  if (!supplierId) return res.status(400).json({ message: 'Supplier is required' });
  if (!reason) return res.status(400).json({ message: 'Return reason is required' });
  const VALID_REASONS = ['Damaged', 'Wrong Product', 'Defective', 'Excess Quantity', 'Other'];
  if (!VALID_REASONS.includes(reason)) {
    return res.status(400).json({ message: 'Invalid return reason' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'At least one item is required' });
  }
  next();
}

// PUT /users/:id — username is required, password is OPTIONAL.
// A missing / blank password means "keep the current password".
function validateUserUpdate(req, res, next) {
  const { username, name, password, role } = req.body;
  if (!String(username ?? name ?? '').trim()) {
    return res.status(400).json({ message: 'Username is required' });
  }
  if (password !== undefined && password !== null && String(password).trim().length > 0) {
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
  }
  if (role) {
    const VALID_ROLES = ['OWNER', 'ADMIN', 'SALESMAN', 'PURCHASE'];
    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }
  }
  next();
}

module.exports = {
  validateLogin,
  validateUser,
  validateUserUpdate,
  validateSupplier,
  validateUnit,
  validateB2bCustomer,
  validateB2cCustomer,
  validateCustomer,
  validateProduct,
  validateCategory,
  validateSubCategory,
  validateBrand,
  validateStorageLocation,
  validateBranch,
  validatePurchase,
  validateSale,
  validateStockAdjustment,
  validatePurchaseOrder,
  validatePurchaseReceive,
  validatePurchaseInvoice,
  validateSupplierPayment,
  validatePurchaseReturn
};
