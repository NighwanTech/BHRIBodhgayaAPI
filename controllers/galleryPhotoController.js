const { getFileUrl, deleteFromStorage } = require('../middleware/s3Upload');
const path = require('path');
const fs = require('fs');
const { GalleryPhoto, GalleryCategory } = require('../models');

// GET /api/gallery-photos?categoryId=X  (Public)
exports.getAll = async (req, res) => {
    try {
        const where = { isActive: true };
        if (req.query.categoryId) where.categoryId = parseInt(req.query.categoryId);
        const data = await GalleryPhoto.findAll({
            where,
            order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
        });
        res.json({ success: true, data });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// GET /api/gallery-photos/admin/all  (Admin)
exports.getAdminAll = async (req, res) => {
    try {
        const where = {};
        if (req.query.categoryId) where.categoryId = parseInt(req.query.categoryId);
        const data = await GalleryPhoto.findAll({
            where,
            order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
        });
        res.json({ success: true, data });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// POST /api/gallery-photos  (Admin) - upload one or multiple images
exports.create = async (req, res) => {
    try {
        const { categoryId, caption, sortOrder } = req.body;

        // Auto fallback to first active photo category if not provided
        let catId = categoryId ? parseInt(categoryId) : null;
        if (!catId || isNaN(catId)) {
            const firstCat = await GalleryCategory.findOne({
                where: { type: 'photo', isActive: true },
                order: [['sortOrder', 'ASC']],
            });
            catId = firstCat ? firstCat.id : 1;
        }

        const files = req.files || {};
        const allUploadedFiles = [
            ...(files.images || []),
            ...(files.image || []),
            ...(files['images[]'] || []),
            ...(files.file || []),
            ...(files.files || []),
            ...(Array.isArray(req.files) ? req.files : []),
        ];

        if (allUploadedFiles.length === 0) {
            return res.status(400).json({ success: false, message: 'At least one image file is required' });
        }

        const created = await Promise.all(allUploadedFiles.map((file, idx) =>
            GalleryPhoto.create({
                categoryId: catId,
                caption: caption || null,
                imageUrl: getFileUrl(file, 'gallery'),
                sortOrder: sortOrder !== undefined ? parseInt(sortOrder) + idx : idx,
                isActive: true,
            })
        ));

        res.status(201).json({ success: true, data: created, message: `${created.length} photo(s) uploaded` });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PUT /api/gallery-photos/:id  (Admin)
exports.update = async (req, res) => {
    try {
        const item = await GalleryPhoto.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });

        const { categoryId, caption, sortOrder, isActive } = req.body;
        const files = req.files || {};
        const updateData = {};
        if (categoryId !== undefined && categoryId !== '') updateData.categoryId = parseInt(categoryId);
        if (caption !== undefined) updateData.caption = caption;
        if (sortOrder !== undefined) updateData.sortOrder = parseInt(sortOrder);
        if (isActive !== undefined) updateData.isActive = isActive === 'true' || isActive === true;

        const uploadedFile =
            (files.images && files.images[0]) ||
            (files.image && files.image[0]) ||
            (files.file && files.file[0]) ||
            (Array.isArray(req.files) && req.files[0]);

        if (uploadedFile) {
            if (item.imageUrl) await deleteFromStorage(item.imageUrl);
            updateData.imageUrl = getFileUrl(uploadedFile, 'gallery');
        }

        await item.update(updateData);
        res.json({ success: true, data: item, message: 'Photo updated' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PATCH /api/gallery-photos/:id/toggle-status  (Admin)
exports.toggleStatus = async (req, res) => {
    try {
        const item = await GalleryPhoto.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });
        await item.update({ isActive: !item.isActive });
        res.json({ success: true, data: item });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// DELETE /api/gallery-photos/:id  (Admin)
exports.remove = async (req, res) => {
    try {
        const item = await GalleryPhoto.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });
        if (item.imageUrl) { await deleteFromStorage(item.imageUrl); }
        await item.destroy();
        res.json({ success: true, message: 'Photo deleted' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};
