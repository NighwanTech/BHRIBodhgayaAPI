const { getStorage } = require('../middleware/s3Upload');
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const controller = require('../controllers/galleryPhotoController');
const { protect } = require('../middleware/authMiddleware');

const uploadDir = path.join(__dirname, '..', 'uploads', 'gallery');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = getStorage('gallery', 'gallery');

const upload = multer({
    storage,
    limits: { fileSize: 20 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (/jpeg|jpg|png|webp|gif/i.test(path.extname(file.originalname))) return cb(null, true);
        cb(new Error('Only image files are allowed'));
    },
});

const handleUpload = (req, res, next) => {
    upload.fields([
        { name: 'images', maxCount: 50 },
        { name: 'image', maxCount: 20 },
        { name: 'images[]', maxCount: 50 },
        { name: 'file', maxCount: 20 },
        { name: 'files', maxCount: 50 },
    ])(req, res, (err) => {
        if (err) return res.status(400).json({ success: false, message: err.message });
        next();
    });
};

// PUBLIC
router.get('/', controller.getAll);

// ADMIN
router.get('/admin/all', protect, controller.getAdminAll);
router.post('/', protect, handleUpload, controller.create);
router.put('/:id', protect, handleUpload, controller.update);
router.patch('/:id/toggle-status', protect, controller.toggleStatus);
router.delete('/:id', protect, controller.remove);

module.exports = router;
