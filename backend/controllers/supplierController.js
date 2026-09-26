const db = require('../config/db');

const numOrNull = (v) => (v === '' || v == null ? null : v);
const numOrZero = (v) => (v === '' || v == null ? 0 : v);

async function getAllSuppliers(req, res) {
  try {
    const query = `SELECT
        id,
        supplier_name AS supplierName,
        contact_person AS contactPerson,
        phone,
        alt_phone AS altPhone,
        email,
        address,
        address_line_2 AS addressLine2,
        city,
        district,
        state,
        pincode,
        gst_number AS gstNumber,
        bank_name AS bankName,
        account_holder_name AS accountHolderName,
        account_number AS accountNumber,
        ifsc_code AS ifscCode,
        branch_name AS branchName,
        opening_balance AS openingBalance,
        balance_type AS balanceType,
        credit_period AS creditPeriod,
        credit_limit AS creditLimit,
        payment_terms AS paymentTerms,
        supplier_type AS supplierType,
        supplier_category AS supplierCategory,
        lead_time AS leadTime,
        moq AS moq,
        supplier_status AS supplierStatus,
        created_at AS createdAt
      FROM suppliers ORDER BY id DESC`;

    const [results] = await db.query(query);
    res.json(results);
  } catch (err) {
    console.error('Get suppliers error:', err);
    res.status(500).json({ message: 'Error fetching suppliers', error: err });
  }
}

async function createSupplier(req, res) {
  const {
    supplierName, contactPerson, phone, altPhone, email,
    address, addressLine1, addressLine2, city, district, state, pincode, gstNumber,
    bankName, accountHolderName, accountNumber, ifscCode, branchName,
    openingBalance, balanceType, creditPeriod, creditLimit, paymentTerms,
    supplierType, supplierCategory, leadTime, moq, supplierStatus
  } = req.body;

  const query = `INSERT INTO suppliers (
      supplier_name, contact_person, phone, alt_phone, email,
      address, address_line_2, city, district, state, pincode, gst_number,
      bank_name, account_holder_name, account_number, ifsc_code, branch_name,
      opening_balance, balance_type, credit_period, credit_limit, payment_terms,
      supplier_type, supplier_category, lead_time, moq, supplier_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

  const values = [
    supplierName, contactPerson || '', phone, altPhone || '', email || '',
    addressLine1 || address || '', addressLine2 || '', city || '', district || '', state || '', pincode || '', gstNumber || '',
    bankName || '', accountHolderName || '', accountNumber || '', ifscCode || '', branchName || '',
    numOrZero(openingBalance), balanceType || 'Payable', numOrNull(creditPeriod), numOrNull(creditLimit), paymentTerms || '',
    supplierType || '', supplierCategory || '', numOrNull(leadTime), numOrNull(moq), supplierStatus || 'Active'
  ];

  try {
    const [result] = await db.query(query, values);
    res.status(201).json({ message: 'Supplier added successfully', supplierId: result.insertId });
  } catch (err) {
    console.error('Create supplier error:', err);
    res.status(500).json({ message: 'Failed to create supplier', error: err });
  }
}

async function updateSupplier(req, res) {
  const { id } = req.params;
  const {
    supplierName, contactPerson, phone, altPhone, email,
    address, addressLine1, addressLine2, city, district, state, pincode, gstNumber,
    bankName, accountHolderName, accountNumber, ifscCode, branchName,
    openingBalance, balanceType, creditPeriod, creditLimit, paymentTerms,
    supplierType, supplierCategory, leadTime, moq, supplierStatus
  } = req.body;

  const query = `UPDATE suppliers SET
      supplier_name = ?, contact_person = ?, phone = ?, alt_phone = ?, email = ?,
      address = ?, address_line_2 = ?, city = ?, district = ?, state = ?, pincode = ?, gst_number = ?,
      bank_name = ?, account_holder_name = ?, account_number = ?, ifsc_code = ?, branch_name = ?,
      opening_balance = ?, balance_type = ?, credit_period = ?, credit_limit = ?, payment_terms = ?,
      supplier_type = ?, supplier_category = ?, lead_time = ?, moq = ?, supplier_status = ?
    WHERE id = ?`;

  const values = [
    supplierName, contactPerson || '', phone, altPhone || '', email || '',
    addressLine1 || address || '', addressLine2 || '', city || '', district || '', state || '', pincode || '', gstNumber || '',
    bankName || '', accountHolderName || '', accountNumber || '', ifscCode || '', branchName || '',
    numOrZero(openingBalance), balanceType || 'Payable', numOrNull(creditPeriod), numOrNull(creditLimit), paymentTerms || '',
    supplierType || '', supplierCategory || '', numOrNull(leadTime), numOrNull(moq), supplierStatus || 'Active',
    id
  ];

  try {
    const [result] = await db.query(query, values);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Supplier not found' });
    }
    res.json({ message: 'Supplier updated successfully' });
  } catch (err) {
    console.error('Update supplier error:', err);
    res.status(500).json({ message: 'Failed to update supplier', error: err });
  }
}

async function deleteSupplier(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM suppliers WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Supplier not found' });
    }
    res.json({ message: 'Supplier deleted successfully' });
  } catch (err) {
    console.error('Delete supplier error:', err);
    res.status(500).json({ message: 'Failed to delete supplier', error: err });
  }
}

module.exports = { getAllSuppliers, createSupplier, updateSupplier, deleteSupplier };