const express = require('express');
const router = express.Router();
const {
  getAllB2cCustomers,
  createB2cCustomer,
  updateB2cCustomer,
  deleteB2cCustomer
} = require('../controllers/b2cCustomerController');
const { validateB2cCustomer } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/b2c-customers', authenticate, getAllB2cCustomers);
router.post('/b2c-customers', authenticate, validateB2cCustomer, createB2cCustomer);
router.put('/b2c-customers/:id', authenticate, validateB2cCustomer, updateB2cCustomer);
router.delete('/b2c-customers/:id', authenticate, deleteB2cCustomer);

module.exports = router;