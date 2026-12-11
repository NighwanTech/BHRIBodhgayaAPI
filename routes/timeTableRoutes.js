const { getStorage } = require('../middleware/s3Upload');
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const controller = require('../controllers/timeTableController');
const { protect } = require('../middleware/authMiddleware');

// Upload dir setup
const uploadDir = path.join(__dirname, '..', 'uploads', 'timetable');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = getStorage('timetable', 'timetable');

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB
    fileFilter: (req, file, cb) => {
        const allowed = /jpeg|jpg|png|webp|pdf/;
        const validExt = allowed.test(path.extname(file.originalname).toLowerCase());
        const validMime = /image|pdf/.test(file.mimetype);
        if (validExt && validMime) return cb(null, true);
        cb(new Error('Only image or PDF files are allowed'));
    },
});

const handleUpload = (req, res, next) => {
    upload.fields([
        { name: 'pdfFile', maxCount: 1 },
        { name: 'imageFile', maxCount: 1 },
    ])(req, res, (err) => {
        if (err) return res.status(400).json({ success: false, message: err.message });
        next();
    });
};

// ADMIN (named routes must come before /:id)
router.get('/admin/all', protect, controller.getAllAdmin);

// PUBLIC
router.get('/', controller.getAll);
router.get('/:id', controller.getById);

// ADMIN MUTATIONS
router.post('/', protect, handleUpload, controller.create);
router.put('/:id', protect, handleUpload, controller.update);
router.patch('/:id/toggle-status', protect, controller.toggleStatus);
router.delete('/:id', protect, controller.remove);

module.exports = router;
