const express = require('express');
const { getUserStats } = require('../controllers/userController');

const router = express.Router();

router.get('/:id/stats', getUserStats);

module.exports = router;
