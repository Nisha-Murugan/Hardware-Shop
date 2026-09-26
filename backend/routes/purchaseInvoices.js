const express = require('express');
const router = express.Router();
const { getAllInvoices, getInvoiceById, createInvoice, updateInvoice } = require('../controllers/purchaseInvoiceController');
const { authenticate } = require('../middleware/auth');

router.get('/purchase-invoices', authenticate, getAllInvoices);
router.get('/purchase-invoices/:id', authenticate, getInvoiceById);
router.post('/purchase-invoices', authenticate, createInvoice);
router.put('/purchase-invoices/:id', authenticate, updateInvoice);

module.exports = router;
