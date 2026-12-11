const express = require('express');
const router = express.Router();
const controller = require('../controllers/slotController');
const { protect } = require('../middleware/authMiddleware');
const validate = require('../middleware/validate');
const { slotValidation } = require('../validations/slot.validation');

// Public - both /api/slots and /api/slots/available work
router.get('/', controller.getAvailableSlots);
router.get('/available', controller.getAvailableSlots);
router.get('/holidays', controller.getHolidays);

// Admin routes MUST come before /:id
router.get('/admin/all', protect, controller.getAllAdmin);
router.get('/schedule', protect, controller.getDepartmentSlotSchedule);
router.put('/schedule', protect, validate(slotValidation.saveSchedule), controller.upsertDepartmentSlotSchedule);
router.put('/holidays', protect, validate(slotValidation.saveHolidays), controller.updateHolidays);

router.post('/', protect, validate(slotValidation.create), controller.createSlot);
router.post('/add-custom-bulk', protect, validate(slotValidation.createCustomBulk), controller.createCustomSlotsBulk);
router.post('/generate-range', protect, validate(slotValidation.generateRange), controller.generateSlotsByRange);
router.post('/generate', protect, validate(slotValidation.generate), controller.generateSlots);
router.post('/generate-bulk', protect, validate(slotValidation.generateBulk), controller.generateBulkSlots);
router.post('/regenerate', protect, validate(slotValidation.regenerate), controller.regenerateSlots);
router.post('/delete-by-date', protect, validate(slotValidation.deleteByDate), controller.deleteSlotsByDate);

router.get('/:id', protect, controller.getById);
router.put('/:id', protect, validate(slotValidation.update), controller.updateSlot);
router.patch('/:id/block', protect, validate(slotValidation.block), controller.blockSlot);
router.patch('/:id/unblock', protect, controller.unblockSlot);
router.delete('/:id', protect, controller.deleteSlot);

module.exports = router;
