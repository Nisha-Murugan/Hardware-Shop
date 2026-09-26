const db = require('../config/db');

async function getAllCustomers(req, res) {
  try {
    const [results] = await db.query(
      `SELECT id, customer_code AS customerCode, customer_type AS customerType, customer_name AS customerName,
              contact_name AS contactName, mobile, email, address, city, state, pincode,
              gst_number AS gstNumber, gst_state AS gstState, credit_limit AS creditLimit,
              credit_days AS creditDays, opening_balance AS openingBalance, notes, status,
              created_at AS createdAt
       FROM customers ORDER BY customer_type, customer_name`
    );
    res.json(results);
  } catch (err) {
    console.error('Get customers error:', err);
    res.status(500).json({ message: 'Error fetching customers', error: err });
  }
}

async function createCustomer(req, res) {
  const {
    customerCode, customerType, customerName, contactName, mobile, email,
    address, city, state, pincode, gstNumber, gstState, creditLimit,
    creditDays, openingBalance, notes, status
  } = req.body;

  try {
    const [result] = await db.query(
      `INSERT INTO customers (customer_code, customer_type, customer_name, contact_name, mobile, email,
           address, city, state, pincode, gst_number, gst_state, credit_limit, credit_days,
           opening_balance, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        customerCode || '', customerType || 'B2C', customerName || '', contactName || '',
        mobile || '', email || '', address || '', city || '', state || '', pincode || '',
        gstNumber || '', gstState || '', creditLimit ?? null, creditDays ?? null,
        openingBalance ?? 0, notes || '', status || 'Active'
      ]
    );
    res.status(201).json({ message: 'Customer added successfully', customerId: result.insertId });
  } catch (err) {
    console.error('Create customer error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Customer code already exists' });
    }
    res.status(500).json({ message: 'Failed to create customer', error: err });
  }
}

async function updateCustomer(req, res) {
  const { id } = req.params;
  const {
    customerCode, customerType, customerName, contactName, mobile, email,
    address, city, state, pincode, gstNumber, gstState, creditLimit,
    creditDays, openingBalance, notes, status
  } = req.body;

  try {
    const [result] = await db.query(
      `UPDATE customers SET customer_code = ?, customer_type = ?, customer_name = ?, contact_name = ?, mobile = ?,
           email = ?, address = ?, city = ?, state = ?, pincode = ?, gst_number = ?, gst_state = ?,
           credit_limit = ?, credit_days = ?, opening_balance = ?, notes = ?, status = ?
       WHERE id = ?`,
      [
        customerCode || '', customerType || 'B2C', customerName || '', contactName || '',
        mobile || '', email || '', address || '', city || '', state || '', pincode || '',
        gstNumber || '', gstState || '', creditLimit ?? null, creditDays ?? null,
        openingBalance ?? 0, notes || '', status || 'Active', id
      ]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Customer not found' });
    }
    res.json({ message: 'Customer updated successfully' });
  } catch (err) {
    console.error('Update customer error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Customer code already exists' });
    }
    res.status(500).json({ message: 'Failed to update customer', error: err });
  }
}

async function deleteCustomer(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM customers WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Customer not found' });
    }
    res.json({ message: 'Customer deleted successfully' });
  } catch (err) {
    console.error('Delete customer error:', err);
    res.status(500).json({ message: 'Failed to delete customer', error: err });
  }
}

module.exports = {
  getAllCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer
};
