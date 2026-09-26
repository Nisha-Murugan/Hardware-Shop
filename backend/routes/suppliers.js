const express = require('express');
const router = express.Router();
const { getAllSuppliers, createSupplier, updateSupplier, deleteSupplier } = require('../controllers/supplierController');
const { validateSupplier } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/suppliers', authenticate, getAllSuppliers);
router.post('/suppliers', authenticate, validateSupplier, createSupplier);
router.put('/suppliers/:id', authenticate, validateSupplier, updateSupplier);
router.delete('/suppliers/:id', authenticate, deleteSupplier);

module.exports = router;