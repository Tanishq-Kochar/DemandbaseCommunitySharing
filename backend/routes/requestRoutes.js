const express = require('express');
const {
  createRequest,
  getIncomingRequests,
  getOutgoingRequests,
  getRequestMessages,
  createRequestMessage,
  updateRequestDates,
  updateRequestStatus,
} = require('../controllers/requestController');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken);

router.post('/', createRequest);
router.get('/incoming', getIncomingRequests);
router.get('/outgoing', getOutgoingRequests);
router.get('/:id/messages', getRequestMessages);
router.post('/:id/messages', createRequestMessage);
router.patch('/:id/dates', updateRequestDates);
router.patch('/:id/status', updateRequestStatus);

module.exports = router;
