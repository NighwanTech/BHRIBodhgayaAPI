const jwt = require('jsonwebtoken');
const User = require('../models/User');

const verifyToken = async (req, res, next) => {
    try {
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({ success: false, message: 'Server authentication configuration error' });
        }

        let token;
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
            token = req.headers.authorization.split(' ')[1]?.trim();
        }

        if (!token || token === 'null' || token === 'undefined') {
            return res.status(401).json({ success: false, message: 'Not authorized, no token provided' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (!decoded || !decoded.id) {
            return res.status(401).json({ success: false, message: 'Not authorized, invalid token' });
        }

        const user = await User.findByPk(decoded.id, {
            attributes: { exclude: ['password'] },
        });

        if (!user) {
            return res.status(401).json({ success: false, message: 'Not authorized, user no longer exists' });
        }

        req.user = user;
        return next();
    } catch (error) {
        const isExpired = error.name === 'TokenExpiredError';
        return res.status(401).json({
            success: false,
            message: isExpired ? 'Session expired. Please log in again.' : 'Not authorized, token failed',
        });
    }
};

const requireAdmin = (req, res, next) => {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Forbidden: admin access required' });
    }
    return next();
};

// Default admin protection used across all admin routes
const protect = async (req, res, next) => {
    await verifyToken(req, res, () => requireAdmin(req, res, next));
};

module.exports = { protect, verifyToken, requireAdmin };
