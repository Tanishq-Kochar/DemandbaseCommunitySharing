const express = require('express');
const {
  getItems,
  getItemById,
  createItem,
  updateItem,
  deleteItem,
} = require('../controllers/itemController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.get('/', getItems);
router.get('/:id', getItemById);
router.post('/', authenticateToken, createItem);
router.patch('/:id', authenticateToken, updateItem);
router.delete('/:id', authenticateToken, deleteItem);

module.exports = router;
