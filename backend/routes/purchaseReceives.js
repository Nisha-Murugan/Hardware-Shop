const express = require('express');
const router = express.Router();
const { getReceivesByPO, getReceiveById, createReceive } = require('../controllers/purchaseReceiveController');
const { authenticate } = require('../middleware/auth');

router.get('/purchase-receives', authenticate, getReceivesByPO);
router.get('/purchase-receives/:id', authenticate, getReceiveById);
router.post('/purchase-receives', authenticate, createReceive);

module.exports = router;
