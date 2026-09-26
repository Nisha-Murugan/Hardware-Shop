const express = require('express');
const router = express.Router();
const { login, getCurrentUser } = require('../controllers/authController');
const { validateLogin } = require('../middleware/validation');
const { authenticate } = require('../middleware/auth');

router.post('/login', validateLogin, login);
router.get('/auth/me', authenticate, getCurrentUser);

module.exports = router;