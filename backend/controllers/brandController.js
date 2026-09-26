const db = require('../config/db');

async function getAllBrands(req, res) {
  try {
    const [results] = await db.query(
      `SELECT id, brand_name AS brandName, description, status, created_at AS createdAt
       FROM brands ORDER BY brand_name`
    );
    res.json(results);
  } catch (err) {
    console.error('Get brands error:', err);
    res.status(500).json({ message: 'Error fetching brands', error: err });
  }
}

async function createBrand(req, res) {
  const { brandName, description, status } = req.body;

  try {
    const [result] = await db.query(
      'INSERT INTO brands (brand_name, description, status) VALUES (?, ?, ?)',
      [brandName, description || '', status || 'Active']
    );
    res.status(201).json({ message: 'Brand added successfully', brandId: result.insertId });
  } catch (err) {
    console.error('Create brand error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Brand name already exists' });
    }
    res.status(500).json({ message: 'Failed to create brand', error: err });
  }
}

async function updateBrand(req, res) {
  const { id } = req.params;
  const { brandName, description, status } = req.body;

  try {
    const [result] = await db.query(
      'UPDATE brands SET brand_name = ?, description = ?, status = ? WHERE id = ?',
      [brandName, description || '', status || 'Active', id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Brand not found' });
    }
    res.json({ message: 'Brand updated successfully' });
  } catch (err) {
    console.error('Update brand error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Brand name already exists' });
    }
    res.status(500).json({ message: 'Failed to update brand', error: err });
  }
}

async function deleteBrand(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM brands WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Brand not found' });
    }
    res.json({ message: 'Brand deleted successfully' });
  } catch (err) {
    console.error('Delete brand error:', err);
    res.status(500).json({ message: 'Failed to delete brand', error: err });
  }
}

module.exports = { getAllBrands, createBrand, updateBrand, deleteBrand };