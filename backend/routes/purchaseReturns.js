const express = require('express');
const router = express.Router();
const { getAllReturns, getReturnById, createReturn, confirmReturn, cancelReturn } = require('../controllers/purchaseReturnController');
const { authenticate } = require('../middleware/auth');

router.get('/purchase-returns', authenticate, getAllReturns);
router.get('/purchase-returns/:id', authenticate, getReturnById);
router.post('/purchase-returns', authenticate, createReturn);
router.put('/purchase-returns/:id/confirm', authenticate, confirmReturn);
router.put('/purchase-returns/:id/cancel', authenticate, cancelReturn);

module.exports = router;

