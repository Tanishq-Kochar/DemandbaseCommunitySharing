const express = require('express');
const { register, login, getMe, getDemoUsers } = require('../controllers/authController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authenticateToken, getMe);
router.get('/demo-users', getDemoUsers);

module.exports = router;
