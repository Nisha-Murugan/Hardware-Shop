const express = require('express');
const router = express.Router();
const { getAllBrands, createBrand, updateBrand, deleteBrand } = require('../controllers/brandController');
const { validateBrand } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/brands', authenticate, getAllBrands);
router.post('/brands', authenticate, validateBrand, createBrand);
router.put('/brands/:id', authenticate, validateBrand, updateBrand);
router.delete('/brands/:id', authenticate, deleteBrand);

module.exports = router;