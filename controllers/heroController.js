const { getFileUrl, deleteFromStorage } = require('../middleware/s3Upload');
﻿const path = require('path');
const fs = require('fs');
const { HeroSlide } = require('../models');

// GET /api/hero  (Public - active slides only)
exports.getAll = async (req, res) => {
    try {
        const slides = await HeroSlide.findAll({
            where: { isActive: true },
            order: [['sortOrder', 'ASC'], ['createdAt', 'ASC']],
        });
        res.json({ success: true, data: slides });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// GET /api/hero/admin/all  (Admin)
exports.getAdminAll = async (req, res) => {
    try {
        const slides = await HeroSlide.findAll({
            order: [['sortOrder', 'ASC'], ['createdAt', 'ASC']],
        });
        res.json({ success: true, data: slides });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// POST /api/hero  (Admin)
exports.create = async (req, res) => {
    try {
        const { title, subtitle, sortOrder } = req.body;
        if (!title) return res.status(400).json({ success: false, message: 'title is required' });

        const files = req.files || {};
        if (!files.image || !files.image[0]) {
            return res.status(400).json({ success: false, message: 'Image file is required' });
        }
        const imageUrl = getFileUrl(files.image[0], 'hero');

        const slide = await HeroSlide.create({
            title,
            subtitle: subtitle || null,
            imageUrl,
            sortOrder: sortOrder !== undefined ? parseInt(sortOrder) : 0,
            isActive: true,
        });
        res.status(201).json({ success: true, data: slide, message: 'Slide created' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PUT /api/hero/:id  (Admin)
exports.update = async (req, res) => {
    try {
        const slide = await HeroSlide.findByPk(req.params.id);
        if (!slide) return res.status(404).json({ success: false, message: 'Slide not found' });

        const { title, subtitle, sortOrder } = req.body;
        const files = req.files || {};

        const updateData = {};
        if (title !== undefined) updateData.title = title;
        if (subtitle !== undefined) updateData.subtitle = subtitle;
        if (sortOrder !== undefined) updateData.sortOrder = parseInt(sortOrder);
        if (files.image && files.image[0]) {
            if (slide.imageUrl) await deleteFromStorage(slide.imageUrl); updateData.imageUrl = getFileUrl(files.image[0], 'hero');
        }

        await slide.update(updateData);
        res.json({ success: true, data: slide, message: 'Slide updated' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PATCH /api/hero/:id/toggle-status  (Admin)
exports.toggleStatus = async (req, res) => {
    try {
        const slide = await HeroSlide.findByPk(req.params.id);
        if (!slide) return res.status(404).json({ success: false, message: 'Slide not found' });
        await slide.update({ isActive: !slide.isActive });
        res.json({ success: true, data: slide });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// DELETE /api/hero/:id  (Admin)
exports.remove = async (req, res) => {
    try {
        const slide = await HeroSlide.findByPk(req.params.id);
        if (!slide) return res.status(404).json({ success: false, message: 'Slide not found' });

        // Remove image file from disk
        if (slide.imageUrl) { await deleteFromStorage(slide.imageUrl); }
        await slide.destroy();
        res.json({ success: true, message: 'Slide deleted' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};
