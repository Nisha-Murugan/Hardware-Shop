const express = require('express');
const router = express.Router();
const { getGstinState } = require('../controllers/gstinController');

router.get('/gstin-state', getGstinState);

module.exports = router;
