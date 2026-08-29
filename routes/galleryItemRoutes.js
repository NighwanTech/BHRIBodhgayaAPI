const express = require('express');
const router = express.Router();
const controller = require('../controllers/galleryItemController');

// GET /api/gallery-items  (Public)
// Optional query params: ?limit=16  ?categoryId=X
router.get('/', controller.getAll);

module.exports = router;
