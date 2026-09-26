const statuses = ['Draft', 'Sent', 'Accepted', 'Rejected', 'Expired'];
const validDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const validId = (value) => /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) && Number(value) > 0;
const fail = (res, message) => res.status(400).json({ message });

function validateQuotation(req, res, next) {
  const body = req.body || {};
  if (!validDate(body.quotationDate)) return fail(res, 'A valid quotation date is required');
  if (body.validUntil && (!validDate(body.validUntil) || body.validUntil < body.quotationDate)) {
    return fail(res, 'Validity date must be on or after the quotation date');
  }
  if (body.status && !statuses.includes(body.status)) return fail(res, 'Invalid quotation status');
  for (const field of ['customerId', 'salesmanId']) {
    if (body[field] && !validId(body[field])) return fail(res, `Invalid ${field}`);
  }
  if (!body.customerId && !(typeof body.customerName === 'string' && body.customerName.trim())) {
    return fail(res, 'Please select or specify a customer name');
  }
  const lengths = { quotationNumber: 100, customerName: 200, customerMobile: 20, customerEmail: 150, customerAddress: 255, customerGstNumber: 50, termsConditions: 10000, notes: 10000 };
  for (const [field, max] of Object.entries(lengths)) {
    if (body[field] != null && (typeof body[field] !== 'string' || body[field].length > max)) {
      return fail(res, `${field} must be text with at most ${max} characters`);
    }
  }
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 500) return fail(res, 'Provide between 1 and 500 product items');
  const ids = new Set();
  for (const item of body.items) {
    if (!item || !validId(item.productId) || ids.has(Number(item.productId))) return fail(res, 'Each item must have a distinct valid product');
    if (item.hsnNumber != null && (typeof item.hsnNumber !== 'string' || item.hsnNumber.length > 50)) return fail(res, 'HSN must be at most 50 characters');
    ids.add(Number(item.productId));
    for (const [field, min, max] of [['quantity', 0.01, 99999999], ['unitRate', 0, 99999999], ['discountPercent', 0, 100], ['taxPercent', 0, 100]]) {
      const raw = item[field] ?? (field.endsWith('Percent') ? 0 : undefined);
      const value = Number(raw);
      if (!['number', 'string'].includes(typeof raw) || raw === '' || !Number.isFinite(value) || value < min || value > max) {
        return fail(res, `Invalid ${field} on quotation item`);
      }
    }
    if (Number(item.quantity) * Number(item.unitRate) > 9999999999) return fail(res, 'Item amount is too large');
  }
  next();
}

function validateQuotationQuery(req, res, next) {
  for (const field of ['date', 'dateFrom', 'dateTo']) {
    if (req.query[field] && !validDate(req.query[field])) return fail(res, `Invalid ${field}`);
  }
  for (const field of ['page', 'limit', 'customerId', 'salesmanId']) {
    if (req.query[field] !== undefined && req.query[field] !== '' && !validId(req.query[field])) return fail(res, `Invalid ${field}`);
  }
  if (Number(req.query.limit) > 500) return fail(res, 'Limit cannot exceed 500');
  next();
}

function validateQuotationId(req, res, next) {
  if (!validId(req.params.id)) return fail(res, 'Invalid quotation ID');
  next();
}

function validateConversion(req, res, next) {
  req.body = req.body || {};
  if (req.body.saleDate && !validDate(req.body.saleDate)) return fail(res, 'Invalid sale date');
  next();
}

module.exports = { validateQuotation, validateQuotationQuery, validateQuotationId, validateConversion };
