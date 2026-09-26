const express = require('express');
const router = express.Router();
const { getPaymentsByInvoice, getPaymentsBySupplier, createPayment } = require('../controllers/supplierPaymentController');
const { authenticate } = require('../middleware/auth');

router.get('/supplier-payments', authenticate, getPaymentsByInvoice);
router.get('/supplier-payments/supplier', authenticate, getPaymentsBySupplier);
router.post('/supplier-payments', authenticate, createPayment);

module.exports = router;
