const express = require('express');
const router = express.Router();
const {
  getAllBranches,
  createBranch,
  updateBranch,
  deleteBranch
} = require('../controllers/branchController');
const { validateBranch } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/branches', authenticate, getAllBranches);
router.post('/branches', authenticate, validateBranch, createBranch);
router.put('/branches/:id', authenticate, validateBranch, updateBranch);
router.delete('/branches/:id', authenticate, deleteBranch);

module.exports = router;
