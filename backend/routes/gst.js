const express = require('express');
const router = express.Router();
const {
  getAllGstRates,
  createGstRate,
  updateGstRate,
  deleteGstRate
} = require('../controllers/gstController');
const { authenticate } = require('../middleware/auth');

router.get('/gst', authenticate, getAllGstRates);
router.post('/gst', authenticate, createGstRate);
router.put('/gst/:id', authenticate, updateGstRate);
router.delete('/gst/:id', authenticate, deleteGstRate);

module.exports = router;
