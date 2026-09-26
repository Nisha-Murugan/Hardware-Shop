const express = require('express');
const router = express.Router();
const { getAllUsers, createUser, updateUser, deleteUser } = require('../controllers/userController');
const { validateUser, validateUserUpdate } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.get('/users', authenticate, getAllUsers);
router.post('/users', authenticate, validateUser, createUser);
router.put('/users/:id', authenticate, validateUserUpdate, updateUser);
router.delete('/users/:id', authenticate, deleteUser);

module.exports = router;