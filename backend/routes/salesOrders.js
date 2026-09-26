const express = require('express');
const router = express.Router();
const controller = require('../controllers/salesOrderController');
const { authenticate } = require('../middleware/auth');

router.get('/sales-orders/next-number', authenticate, controller.getNextSalesOrderNumber);
router.get('/sales-orders', authenticate, controller.getAllSalesOrders);
router.get('/sales-orders/:id', authenticate, controller.getSalesOrderById);
router.post('/sales-orders', authenticate, controller.createSalesOrder);
router.put('/sales-orders/:id', authenticate, controller.updateSalesOrder);
router.put('/sales-orders/:id/status', authenticate, controller.updateSalesOrderStatus);
router.delete('/sales-orders/:id', authenticate, controller.deleteSalesOrder);

module.exports = router;
