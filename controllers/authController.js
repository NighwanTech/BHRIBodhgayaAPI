const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const isProd = process.env.NODE_ENV === 'production';

const login = async (req, res) => {
    try {
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({ success: false, message: 'Server auth configuration missing' });
        }

        const email = String(req.body.email || '').trim().toLowerCase();
        const { password } = req.body;
        const user = await User.findOne({ where: { email } });

        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
        );

        return res.json({
            success: true,
            message: 'Login successful',
            data: {
                token,
                user: { id: user.id, name: user.name, email: user.email, role: user.role },
            },
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server error',
            ...(isProd ? {} : { error: error.message }),
        });
    }
};

const getProfile = async (req, res) => {
    try {
        const user = await User.findByPk(req.user.id, {
            attributes: { exclude: ['password'] },
        });
        return res.json({ success: true, data: user });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server error',
            ...(isProd ? {} : { error: error.message }),
        });
    }
};

const register = async (req, res) => {
    try {
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({ success: false, message: 'Server auth configuration missing' });
        }

        const name = String(req.body.name || '').trim();
        const email = String(req.body.email || '').trim().toLowerCase();
        const { password } = req.body;
        const role = req.body.role === 'user' ? 'user' : 'admin';

        const existingUser = await User.findOne({ where: { email } });
        if (existingUser) {
            return res.status(409).json({ success: false, message: 'Email already registered' });
        }

        const hashedPassword = await bcrypt.hash(password, 12);
        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            role,
        });

        const token = jwt.sign(
            { id: user.id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
        );

        return res.status(201).json({
            success: true,
            message: 'Account created successfully',
            data: {
                token,
                user: { id: user.id, name: user.name, email: user.email, role: user.role },
            },
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: 'Server error',
            ...(isProd ? {} : { error: error.message }),
        });
    }
};

module.exports = { login, getProfile, register };
