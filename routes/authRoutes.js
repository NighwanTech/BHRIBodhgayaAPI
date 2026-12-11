const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const validate = require('../middleware/validate');
const authValidation = require('../validations/auth.validation');
const { protect, verifyToken } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/security');

router.post('/login', authLimiter, validate(authValidation.login), authController.login);
// Only existing authenticated admins can create new admin/staff accounts
router.post('/register', protect, validate(authValidation.register), authController.register);
router.get('/profile', verifyToken, authController.getProfile);

module.exports = router;
