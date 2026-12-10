const express = require('express');
const eventController = require('../controllers/eventController');
const asyncHandler = require('../utils/asyncHandler');
const { protect } = require('../middleware/authMiddleware');
const { requireAdmin } = require('../middleware/adminMiddleware');
const {
  validateEventId,
  validateCreateEvent,
  validateUpdateEvent,
} = require('../middleware/validationMiddleware');

const router = express.Router();

router.get('/admin', protect, requireAdmin, asyncHandler(eventController.getAdminEvents));
router.post('/admin', protect, requireAdmin, validateCreateEvent, asyncHandler(eventController.createEvent));
router.patch('/admin/:id', protect, requireAdmin, validateEventId, validateUpdateEvent, asyncHandler(eventController.updateEvent));
router.get('/', asyncHandler(eventController.getAllEvents));
router.get('/:id', validateEventId, asyncHandler(eventController.getEventById));

module.exports = router;
