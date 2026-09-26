const db = require('../config/db');

async function getAllGstRates(req, res) {
  try {
    const [results] = await db.query(
      `SELECT
        id,
        gst_percent AS gstPercent,
        status,
        created_at AS createdAt
       FROM gst_rates ORDER BY gst_percent ASC`
    );
    res.json(results);
  } catch (err) {
    console.error('Get GST rates error:', err);
    res.status(500).json({ message: 'Error fetching GST rates', error: err });
  }
}

async function createGstRate(req, res) {
  const { gstPercent, status } = req.body;

  try {
    const [result] = await db.query(
      'INSERT INTO gst_rates (gst_percent, status) VALUES (?, ?)',
      [Number(gstPercent), status || 'Active']
    );
    res.status(201).json({ message: 'GST added successfully', gstId: result.insertId });
  } catch (err) {
    console.error('Create GST rate error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'GST % already exists' });
    }
    res.status(500).json({ message: 'Failed to create GST rate', error: err });
  }
}

async function updateGstRate(req, res) {
  const { id } = req.params;
  const { gstPercent, status } = req.body;

  try {
    const [result] = await db.query(
      'UPDATE gst_rates SET gst_percent = ?, status = ? WHERE id = ?',
      [Number(gstPercent), status || 'Active', id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'GST rate not found' });
    }
    res.json({ message: 'GST updated successfully' });
  } catch (err) {
    console.error('Update GST rate error:', err);
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'GST % already exists' });
    }
    res.status(500).json({ message: 'Failed to update GST rate', error: err });
  }
}

async function deleteGstRate(req, res) {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM gst_rates WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'GST rate not found' });
    }
    res.json({ message: 'GST deleted successfully' });
  } catch (err) {
    console.error('Delete GST rate error:', err);
    res.status(500).json({ message: 'Failed to delete GST rate', error: err });
  }
}

module.exports = { getAllGstRates, createGstRate, updateGstRate, deleteGstRate };