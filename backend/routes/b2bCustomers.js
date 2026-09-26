const express = require('express');
const router = express.Router();
const {
  getAllB2bCustomers,
  createB2bCustomer,
  updateB2bCustomer,
  deleteB2bCustomer
} = require('../controllers/b2bCustomerController');
const { validateB2bCustomer } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/b2b-customers', authenticate, getAllB2bCustomers);
router.post('/b2b-customers', authenticate, validateB2bCustomer, createB2bCustomer);
router.put('/b2b-customers/:id', authenticate, validateB2bCustomer, updateB2bCustomer);
router.delete('/b2b-customers/:id', authenticate, deleteB2bCustomer);

module.exports = router;