const express = require('express');
const router = express.Router();
const {
  getAllStorageLocations,
  createStorageLocation,
  updateStorageLocation,
  deleteStorageLocation
} = require('../controllers/godownController');
const { validateStorageLocation } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/storage-locations', authenticate, getAllStorageLocations);
router.post('/storage-locations', authenticate, validateStorageLocation, createStorageLocation);
router.put('/storage-locations/:id', authenticate, validateStorageLocation, updateStorageLocation);
router.delete('/storage-locations/:id', authenticate, deleteStorageLocation);

module.exports = router;