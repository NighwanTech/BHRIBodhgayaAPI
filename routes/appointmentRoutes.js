const express = require('express');
const router = express.Router();
const controller = require('../controllers/appointmentController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const appointmentValidation = require('../validations/appointment.validation');
const { bookingLimiter, publicLookupLimiter } = require('../middleware/security');

// ─── Public Routes (rate-limited, PII-minimized) ──────────────────────────────
router.post('/book', bookingLimiter, validate(appointmentValidation.book), controller.bookAppointment);
router.get('/search', publicLookupLimiter, controller.searchByMobile);
router.get('/track/:id', publicLookupLimiter, controller.trackAppointment);

// PUBLIC: Download PDF confirmation slip — patient uses this link
router.get('/slip/:appointmentId', publicLookupLimiter, controller.downloadSlip);

// ─── Named admin routes (MUST come before /:id wildcard) ─────────────────────
router.get('/stats', protect, controller.getTodayStats);
router.get('/report', protect, controller.getReport);

// ─── Admin CRUD ───────────────────────────────────────────────────────────────
router.get('/', protect, controller.getAll);
router.get('/:id', protect, controller.getById);
router.put('/:id', protect, controller.updateAppointment);
router.patch('/:id/status', protect, controller.updateStatus);
router.delete('/:id', protect, controller.deleteAppointment);

module.exports = router;
