const express = require('express');
const router = express.Router();
const { getDashboardStats } = require('../controllers/purchaseDashboardController');
const { authenticate } = require('../middleware/auth');

router.get('/purchase-dashboard', authenticate, getDashboardStats);

module.exports = router;
