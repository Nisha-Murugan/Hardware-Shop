const db = require('../config/db');

async function getGstinState(req, res) {
  const { gstin_code } = req.query;
  if (!gstin_code || !/^\d{2}$/.test(gstin_code)) {
    return res.status(400).json({ message: 'Invalid GSTIN state code' });
  }

  try {
    const [rows] = await db.query(
      'SELECT state_name AS state FROM gst_state_codes WHERE state_code = ?',
      [gstin_code]
    );
    if (rows.length > 0) {
      return res.json({ success: true, state: rows[0].state });
    }
    return res.status(404).json({ message: 'State not found for given GSTIN code' });
  } catch (err) {
    console.error('GSTIN state lookup error:', err);
    res.status(500).json({ message: 'Error fetching GSTIN state', error: err });
  }
}

module.exports = {
  getGstinState
};
