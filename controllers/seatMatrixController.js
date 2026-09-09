const { getFileUrl, deleteFromStorage } = require('../middleware/s3Upload');
﻿const path = require('path');
const fs = require('fs');
const { SeatMatrix } = require('../models');

// GET /api/seat-matrix  (Public - active)
exports.getAll = async (req, res) => {
    try {
        const data = await SeatMatrix.findAll({
            where: { isActive: true },
            order: [['displayOrder', 'ASC'], ['createdAt', 'DESC']],
        });
        res.json({ success: true, data });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// GET /api/seat-matrix/admin/all  (Admin)
exports.getAdminAll = async (req, res) => {
    try {
        const data = await SeatMatrix.findAll({
            order: [['displayOrder', 'ASC'], ['createdAt', 'DESC']],
        });
        res.json({ success: true, data });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// POST /api/seat-matrix  (Admin)
exports.create = async (req, res) => {
    try {
        const { title, programme, displayOrder, isActive } = req.body;
        if (!title || !programme) {
            return res.status(400).json({ success: false, message: 'title and programme are required' });
        }

        const files = req.files || {};
        const pdfFile = files.pdfFile ? getFileUrl(files.pdfFile[0], 'seat-matrix') : null;

        const item = await SeatMatrix.create({
            title, programme, pdfFile,
            displayOrder: displayOrder ? parseInt(displayOrder) : 0,
            isActive: isActive !== undefined ? (isActive === 'true' || isActive === true) : true,
        });
        res.status(201).json({ success: true, data: item, message: 'Seat matrix entry created' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PUT /api/seat-matrix/:id  (Admin)
exports.update = async (req, res) => {
    try {
        const item = await SeatMatrix.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });

        const { title, programme, displayOrder, isActive } = req.body;
        const files = req.files || {};

        const updateData = {};
        if (title !== undefined) updateData.title = title;
        if (programme !== undefined) updateData.programme = programme;
        if (displayOrder !== undefined) updateData.displayOrder = parseInt(displayOrder);
        if (isActive !== undefined) updateData.isActive = isActive === 'true' || isActive === true;
        if (files.pdfFile) { if (item.pdfFile) await deleteFromStorage(item.pdfFile); updateData.pdfFile = getFileUrl(files.pdfFile[0], 'seat-matrix'); }

        await item.update(updateData);
        res.json({ success: true, data: item, message: 'Seat matrix updated' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PATCH /api/seat-matrix/:id/toggle-status  (Admin)
exports.toggleStatus = async (req, res) => {
    try {
        const item = await SeatMatrix.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });
        await item.update({ isActive: !item.isActive });
        res.json({ success: true, data: item });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// DELETE /api/seat-matrix/:id  (Admin)
exports.remove = async (req, res) => {
    try {
        const item = await SeatMatrix.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });
        if (item.pdfFile) {
            const filePath = path.join(__dirname, '..', item.pdfFile);
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }
        await item.destroy();
        res.json({ success: true, message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};
