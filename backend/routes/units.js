const express = require('express');
const router = express.Router();
const {
  getAllUnits,
  createUnit,
  updateUnit,
  deleteUnit
} = require('../controllers/unitController');
const { validateUnit } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/units', authenticate, getAllUnits);
router.post('/units', authenticate, validateUnit, createUnit);
router.put('/units/:id', authenticate, validateUnit, updateUnit);
router.delete('/units/:id', authenticate, deleteUnit);

module.exports = router;