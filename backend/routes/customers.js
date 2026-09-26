const express = require('express');
const router = express.Router();
const {
  getAllCustomers,
  createCustomer,
  updateCustomer,
  deleteCustomer
} = require('../controllers/customerController');
const { validateCustomer } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/customers', authenticate, getAllCustomers);
router.post('/customers', authenticate, validateCustomer, createCustomer);
router.put('/customers/:id', authenticate, validateCustomer, updateCustomer);
router.delete('/customers/:id', authenticate, deleteCustomer);

module.exports = router;
