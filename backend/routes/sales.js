const express = require('express');
const router = express.Router();
const { getAllSales, getSaleById, getNextInvoiceNumber, createSale, recordPayment, deleteSale } = require('../controllers/salesController');
const { validateSale } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/sales/next-number', authenticate, getNextInvoiceNumber);
router.get('/sales', authenticate, getAllSales);
router.get('/sales/:id', authenticate, getSaleById);
router.post('/sales', authenticate, validateSale, createSale);
router.post('/sales/:id/payments', authenticate, recordPayment);
router.delete('/sales/:id', authenticate, deleteSale);

module.exports = router;
