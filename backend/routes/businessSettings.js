const express = require('express');
const router = express.Router();
const { getBusinessSettings, updateBusinessSettings } = require('../controllers/businessSettingsController');
const { authenticate } = require('../middleware/auth');

router.get('/business-settings', authenticate, getBusinessSettings);
router.put('/business-settings', authenticate, updateBusinessSettings);

module.exports = router;
