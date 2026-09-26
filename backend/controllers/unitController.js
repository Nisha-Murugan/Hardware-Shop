const db = require('../config/db');

async function getAllUnits(req, res) {
  try {
    const [results] = await db.query(
      `SELECT
        id,
        unit_name AS unitName,
        unit_code AS unitCode,
        description,
        status,
        created_at AS createdAt
       FROM units ORDER BY id DESC`
    );
    res.json(results);
  } catch (err) {
    console.error('Get units error:', err);
    res.status(500).json({ message: 'Error fetching units', error: err });
  }
}

async function createUnit(req, res) {
  const { unitName, unitCode, description, status } = req.body;

  try {
    const [result] = await db.query(
      'INSERT INTO units (unit_name, unit_code, description, status) VALUES (?, ?, ?, ?)',
      [unitName, unitCode || '', description || '', status || 'Active']
    );
    res.status(201).json({ message: 'Unit added successfully', unitId: result.insertId });
  } catch (err) {
    console.error('Create unit error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Unit name already exists' });
    }
    res.status(500).json({ message: 'Failed to create unit', error: err });
  }
}

async function updateUnit(req, res) {
  const { id } = req.params;
  const { unitName, unitCode, description, status } = req.body;

  try {
    const [result] = await db.query(
      'UPDATE units SET unit_name = ?, unit_code = ?, description = ?, status = ? WHERE id = ?',
      [unitName, unitCode || '', description || '', status || 'Active', id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Unit not found' });
    }
    res.json({ message: 'Unit updated successfully' });
  } catch (err) {
    console.error('Update unit error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'Unit name already exists' });
    }
    res.status(500).json({ message: 'Failed to update unit', error: err });
  }
}

async function deleteUnit(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM units WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Unit not found' });
    }
    res.json({ message: 'Unit deleted successfully' });
  } catch (err) {
    console.error('Delete unit error:', err);
    res.status(500).json({ message: 'Failed to delete unit', error: err });
  }
}

module.exports = { getAllUnits, createUnit, updateUnit, deleteUnit };