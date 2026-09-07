const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const controller = require('../controllers/galleryController');
const { protect } = require('../middleware/authMiddleware');

const uploadDir = path.join(__dirname, '..', 'uploads', 'gallery');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) =>
        cb(null, 'gallery-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + path.extname(file.originalname).toLowerCase()),
});

const upload = multer({
    storage,
    limits: { fileSize: 20 * 1024 * 1024 }, // 20MB limit
    fileFilter: (req, file, cb) => {
        if (/jpeg|jpg|png|webp|gif|mp4|webm|avi|mov/i.test(path.extname(file.originalname))) {
            return cb(null, true);
        }
        cb(new Error('Only image and video files are allowed'));
    },
});

const handleUpload = (req, res, next) => {
    upload.fields([
        { name: 'image', maxCount: 1 },
        { name: 'images', maxCount: 50 },
        { name: 'images[]', maxCount: 50 },
        { name: 'videoFile', maxCount: 1 },
    ])(req, res, (err) => {
        if (err) return res.status(400).json({ success: false, message: err.message });
        next();
    });
};

// ADMIN ROUTES (must be before /:slug if there are subpaths)
router.get('/:slug/admin', protect, controller.getAdminItems);
router.post('/:slug', protect, handleUpload, controller.createItem);
router.put('/:slug/:id', protect, handleUpload, controller.updateItem);
router.patch('/:slug/:id/toggle-status', protect, controller.toggleStatus);
router.delete('/:slug/:id', protect, controller.removeItem);

// PUBLIC ROUTE (slug only)
router.get('/:slug', controller.getBySlug);

module.exports = router;
