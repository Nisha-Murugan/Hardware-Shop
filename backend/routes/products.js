const express = require('express');
const router = express.Router();
const {
  getAllProducts,
  getProductById,
  getLatestPurchaseOrderForProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  getProductSpecifications,
  addProductSpecification,
  updateProductSpecification,
  deleteProductSpecification,
  getProductWarranty,
  setProductWarranty,
  deleteProductWarranty
} = require('../controllers/productController');
const { authenticate } = require('../middleware/auth');
const { validateProduct } = require('../middleware/validation');

router.use(authenticate);

router.get('/products', getAllProducts);
router.get('/products/:id/purchase-history', getLatestPurchaseOrderForProduct);
router.get('/products/:id', getProductById);
router.post('/products', validateProduct, createProduct);
router.put('/products/:id', validateProduct, updateProduct);
router.delete('/products/:id', deleteProduct);

router.get('/products/:id/specifications', getProductSpecifications);
router.post('/products/:id/specifications', addProductSpecification);
router.put('/products/:id/specifications/:specId', updateProductSpecification);
router.delete('/products/:id/specifications/:specId', deleteProductSpecification);

router.get('/products/:id/warranty', getProductWarranty);
router.put('/products/:id/warranty', setProductWarranty);
router.delete('/products/:id/warranty', deleteProductWarranty);

module.exports = router;