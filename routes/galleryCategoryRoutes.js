const express = require('express');
const router = express.Router();
const controller = require('../controllers/galleryCategoryController');
const { protect } = require('../middleware/authMiddleware');

// IMPORTANT: /admin/all MUST be before /:slug to avoid Express treating "admin" as a slug param

// ADMIN (must be first)
router.get('/admin/all', protect, controller.getAdminAll);
router.post('/', protect, controller.create);
router.put('/:id', protect, controller.update);
router.patch('/:id/toggle-status', protect, controller.toggleStatus);
router.delete('/:id', protect, controller.remove);

// PUBLIC (slug param last)
router.get('/', controller.getAll);
router.get('/:slug', controller.getBySlug);

module.exports = router;
