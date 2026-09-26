const db = require('../config/db');

async function getAllStorageLocations(req, res) {
  try {
    const [results] = await db.query(
      `SELECT
        id,
        floor_area AS godownName,
        rack,
        shelf,
        location_code AS locationCode,
        status,
        created_at AS createdAt
       FROM storage_locations
       ORDER BY floor_area, rack, shelf`
    );
    res.json(results);
  } catch (err) {
    console.error('Get storage locations error:', err);
    res.status(500).json({ message: 'Error fetching storage locations', error: err });
  }
}

async function createStorageLocation(req, res) {
  const { godownName, rack, shelf, locationCode, status } = req.body;

  try {
    const [result] = await db.query(
      `INSERT INTO storage_locations (floor_area, rack, shelf, location_code, status)
       VALUES (?, ?, ?, ?, ?)`,
      [godownName || '', rack || '', shelf || '', locationCode || '', status || 'Active']
    );
    res.status(201).json({ message: 'Storage location added successfully', locationId: result.insertId });
  } catch (err) {
    console.error('Create storage location error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Storage location already exists' });
    }
    res.status(500).json({ message: 'Failed to create storage location', error: err });
  }
}

async function updateStorageLocation(req, res) {
  const { id } = req.params;
  const { godownName, rack, shelf, locationCode, status } = req.body;

  try {
    const [result] = await db.query(
      `UPDATE storage_locations
       SET floor_area = ?, rack = ?, shelf = ?, location_code = ?, status = ?
       WHERE id = ?`,
      [godownName || '', rack || '', shelf || '', locationCode || '', status || 'Active', id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Storage location not found' });
    }
    res.json({ message: 'Storage location updated successfully' });
  } catch (err) {
    console.error('Update storage location error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: 'Storage location already exists' });
    }
    res.status(500).json({ message: 'Failed to update storage location', error: err });
  }
}

async function deleteStorageLocation(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM storage_locations WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Storage location not found' });
    }
    res.json({ message: 'Storage location deleted successfully' });
  } catch (err) {
    console.error('Delete storage location error:', err);
    res.status(500).json({ message: 'Failed to delete storage location', error: err });
  }
}

module.exports = {
  getAllStorageLocations,
  createStorageLocation,
  updateStorageLocation,
  deleteStorageLocation
};