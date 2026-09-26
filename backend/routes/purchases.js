const express = require('express');
const router = express.Router();
const {
  getAllPurchases,
  getPurchaseById,
  createPurchase,
  deletePurchase
} = require('../controllers/purchaseController');
const { validatePurchase } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/purchases', authenticate, getAllPurchases);
router.get('/purchases/:id', authenticate, getPurchaseById);
router.post('/purchases', authenticate, validatePurchase, createPurchase);
router.delete('/purchases/:id', authenticate, deletePurchase);

module.exports = router;