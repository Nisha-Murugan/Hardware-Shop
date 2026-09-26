const express = require('express');
const router = express.Router();
const controller = require('../controllers/quotationController');
const { authenticate } = require('../middleware/auth');
const { validateQuotation, validateQuotationQuery, validateQuotationId, validateConversion } = require('../middleware/quotationValidation');

router.get('/quotations/next-number', authenticate, validateQuotationQuery, controller.getNextQuotationNumber);
router.get('/quotations', authenticate, validateQuotationQuery, controller.getAllQuotations);
router.get('/quotations/:id', authenticate, validateQuotationId, controller.getQuotationById);
router.post('/quotations', authenticate, validateQuotation, controller.createQuotation);
router.put('/quotations/:id', authenticate, validateQuotationId, validateQuotation, controller.updateQuotation);
router.put('/quotations/:id/status', authenticate, validateQuotationId, controller.updateQuotationStatus);
router.post('/quotations/:id/convert-to-sale', authenticate, validateQuotationId, validateConversion, controller.convertToSale);
router.delete('/quotations/:id', authenticate, validateQuotationId, controller.deleteQuotation);

module.exports = router;
