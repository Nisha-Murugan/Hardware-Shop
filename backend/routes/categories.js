const express = require('express');
const router = express.Router();
const {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getSubCategories,
  createSubCategory,
  updateSubCategory,
  deleteSubCategory,
  getCategorySuggestedSpecs
} = require('../controllers/categoryController');
const {
  validateCategory,
  validateSubCategory
} = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/categories', authenticate, getAllCategories);
router.post('/categories', authenticate, validateCategory, createCategory);
router.put('/categories/:id', authenticate, validateCategory, updateCategory);
router.delete('/categories/:id', authenticate, deleteCategory);

router.get('/sub-categories', authenticate, getSubCategories);
router.post('/sub-categories', authenticate, validateSubCategory, createSubCategory);
router.put('/sub-categories/:id', authenticate, validateSubCategory, updateSubCategory);
router.delete('/sub-categories/:id', authenticate, validateSubCategory, deleteSubCategory);

router.get('/categories/:id/suggested-specs', authenticate, getCategorySuggestedSpecs);

module.exports = router;