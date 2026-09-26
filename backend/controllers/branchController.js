const db = require('../config/db');

async function getAllBranches(req, res) {
  try {
    const [results] = await db.query(
      `SELECT id, branch_name AS branchName, branch_code AS branchCode, branch_type AS branchType,
              address, address_line_2 AS addressLine2, city, district, state, pincode,
              contact_person AS contactPerson, phone, email, status,
              created_at AS createdAt
       FROM branches ORDER BY branch_name`
    );
    res.json(results);
  } catch (err) {
    console.error('Get branches error:', err);
    res.status(500).json({ message: 'Error fetching branches', error: err });
  }
}

async function createBranch(req, res) {
  const {
    branchName, branchCode, branchType, address, addressLine1, addressLine2,
    city, district, state, pincode, contactPerson, phone, email, status
  } = req.body;

  try {
    const [result] = await db.query(
      `INSERT INTO branches (
         branch_name, branch_code, branch_type, address, address_line_2, city, district,
         state, pincode, contact_person, phone, email, status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        branchName, branchCode, branchType || 'Retail Shop', addressLine1 || address || '',
        addressLine2 || '', city || '', district || '', state || '', pincode || '',
        contactPerson || '', phone || '', email || '', status || 'Active'
      ]
    );
    res.status(201).json({ message: 'Branch added successfully', branchId: result.insertId });
  } catch (err) {
    console.error('Create branch error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Branch code or name already exists' });
    }
    res.status(500).json({ message: 'Failed to create branch', error: err });
  }
}

async function updateBranch(req, res) {
  const { id } = req.params;
  const {
    branchName, branchCode, branchType, address, addressLine1, addressLine2,
    city, district, state, pincode, contactPerson, phone, email, status
  } = req.body;

  try {
    const [result] = await db.query(
      `UPDATE branches SET
         branch_name = ?, branch_code = ?, branch_type = ?, address = ?, address_line_2 = ?,
         city = ?, district = ?, state = ?, pincode = ?, contact_person = ?, phone = ?,
         email = ?, status = ?
       WHERE id = ?`,
      [
        branchName, branchCode, branchType || 'Retail Shop', addressLine1 || address || '',
        addressLine2 || '', city || '', district || '', state || '', pincode || '',
        contactPerson || '', phone || '', email || '', status || 'Active', id
      ]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Branch not found' });
    }
    res.json({ message: 'Branch updated successfully' });
  } catch (err) {
    console.error('Update branch error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Branch code or name already exists' });
    }
    res.status(500).json({ message: 'Failed to update branch', error: err });
  }
}

async function deleteBranch(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM branches WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Branch not found' });
    }
    res.json({ message: 'Branch deleted successfully' });
  } catch (err) {
    console.error('Delete branch error:', err);
    res.status(500).json({ message: 'Failed to delete branch', error: err });
  }
}

module.exports = {
  getAllBranches,
  createBranch,
  updateBranch,
  deleteBranch
};
