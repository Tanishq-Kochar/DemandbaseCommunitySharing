const express = require('express');
const {
  createRequest,
  getIncomingRequests,
  getOutgoingRequests,
  updateRequestStatus,
} = require('../controllers/requestController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

router.post('/', createRequest);
router.get('/incoming', getIncomingRequests);
router.get('/outgoing', getOutgoingRequests);
router.patch('/:id/status', updateRequestStatus);

module.exports = router;
