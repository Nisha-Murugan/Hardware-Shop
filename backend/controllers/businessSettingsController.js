const db = require('../config/db');

async function getBusinessSettings(req, res) {
  try {
    const [results] = await db.query(
      'SELECT * FROM business_settings ORDER BY id DESC LIMIT 1'
    );
    if (!results.length) {
      return res.json({
        shopName: '',
        shopAddress: '',
        shopCity: '',
        shopState: 'Tamil Nadu',
        shopPincode: '',
        shopGstin: '',
        phone: '',
        email: '',
      });
    }
    const s = results[0];
    res.json({
      shopName: s.shop_name || '',
      shopAddress: s.shop_address || '',
      shopCity: s.shop_city || '',
      shopState: s.shop_state || 'Tamil Nadu',
      shopPincode: s.shop_pincode || '',
      shopGstin: s.shop_gstin || '',
      phone: s.phone || '',
      email: s.email || '',
    });
  } catch (err) {
    console.error('Get business settings error:', err);
    res.status(500).json({ message: 'Failed to fetch business settings', error: err.message });
  }
}

async function updateBusinessSettings(req, res) {
  try {
    const {
      shopName, shopAddress, shopCity, shopState, shopPincode, shopGstin, phone, email
    } = req.body;

    const [existing] = await db.query('SELECT id FROM business_settings ORDER BY id DESC LIMIT 1');

    const data = {
      shop_name: shopName || '',
      shop_address: shopAddress || '',
      shop_city: shopCity || '',
      shop_state: shopState || 'Tamil Nadu',
      shop_pincode: shopPincode || '',
      shop_gstin: shopGstin || '',
      phone: phone || '',
      email: email || '',
    };

    if (existing.length) {
      await db.query('UPDATE business_settings SET ? WHERE id = ?', [data, existing[0].id]);
      res.json({ message: 'Business settings updated successfully' });
    } else {
      await db.query('INSERT INTO business_settings SET ?', data);
      res.status(201).json({ message: 'Business settings created successfully' });
    }
  } catch (err) {
    console.error('Update business settings error:', err);
    res.status(500).json({ message: 'Failed to update business settings', error: err.message });
  }
}

module.exports = { getBusinessSettings, updateBusinessSettings };
