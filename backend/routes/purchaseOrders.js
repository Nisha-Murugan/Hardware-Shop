const express = require('express');
const router = express.Router();
const {
  getAllPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  updatePurchaseOrder,
  updatePOStatus,
  deletePurchaseOrder,
  getLatestOrdersBySupplier,
  poInvoiceUpload,
  uploadPOInvoiceFile,
  listPOInvoiceFiles,
  deletePOInvoiceFile,
  downloadPOInvoiceFile,
  updatePOInvoiceNumber
} = require('../controllers/purchaseOrderController');
const { authenticate } = require('../middleware/auth');

router.get('/purchase-orders', authenticate, getAllPurchaseOrders);
router.get('/purchase-orders/supplier/:supplierId/latest', authenticate, getLatestOrdersBySupplier);
router.get('/purchase-orders/:id', authenticate, getPurchaseOrderById);
router.post('/purchase-orders', authenticate, createPurchaseOrder);
router.put('/purchase-orders/:id', authenticate, updatePurchaseOrder);
router.put('/purchase-orders/:id/status', authenticate, updatePOStatus);
router.delete('/purchase-orders/:id', authenticate, deletePurchaseOrder);
router.put('/purchase-orders/:id/invoice-number', authenticate, updatePOInvoiceNumber);
router.post('/purchase-orders/:id/invoice-file', authenticate, (req, res, next) => {
  poInvoiceUpload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ message: err.message || 'File upload failed' });
    next();
  });
}, uploadPOInvoiceFile);
router.get('/purchase-orders/:id/invoice-files', authenticate, listPOInvoiceFiles);
router.delete('/purchase-orders/:id/invoice-files/:filename', authenticate, deletePOInvoiceFile);
router.get('/purchase-orders/:id/invoice-files/:filename/content', authenticate, downloadPOInvoiceFile);

module.exports = router;
