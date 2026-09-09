const { getFileUrl, deleteFromStorage } = require('../middleware/s3Upload');
const path = require('path');
const fs = require('fs');
const { Approval } = require('../models');

// GET /api/approvals (Public - active)
exports.getAll = async (req, res) => {
    try {
        const where = { isActive: true };
        if (req.query.type) {
            where.type = req.query.type;
        }
        const data = await Approval.findAll({
            where,
            order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
        });
        res.json({ success: true, data });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// GET /api/approvals/admin/all (Admin - all)
exports.getAdminAll = async (req, res) => {
    try {
        const where = {};
        if (req.query.type) {
            where.type = req.query.type;
        }
        const data = await Approval.findAll({
            where,
            order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
        });
        res.json({ success: true, data });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// POST /api/approvals (Admin)
exports.create = async (req, res) => {
    try {
        const { title, type = 'nmc', sortOrder, isActive } = req.body;
        if (!title) {
            return res.status(400).json({ success: false, message: 'title is required' });
        }

        const files = req.files || {};
        let pdfUrl = null;
        if (files.pdfFile && files.pdfFile[0]) {
            pdfUrl = getFileUrl(files.pdfFile[0], 'approvals');
        } else if (req.body.pdfUrl) {
            pdfUrl = req.body.pdfUrl;
        }

        const item = await Approval.create({
            title,
            type,
            pdfUrl,
            sortOrder: sortOrder !== undefined ? parseInt(sortOrder) : 0,
            isActive: isActive !== undefined ? (isActive === 'true' || isActive === true) : true,
        });
        res.status(201).json({ success: true, data: item, message: 'Approval document created' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PUT /api/approvals/:id (Admin)
exports.update = async (req, res) => {
    try {
        const item = await Approval.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });

        const { title, type, sortOrder, isActive } = req.body;
        const files = req.files || {};

        const updateData = {};
        if (title !== undefined) updateData.title = title;
        if (type !== undefined) updateData.type = type;
        if (sortOrder !== undefined) updateData.sortOrder = parseInt(sortOrder);
        if (isActive !== undefined) updateData.isActive = isActive === 'true' || isActive === true;
        if (files.pdfFile && files.pdfFile[0]) {
            if (item.pdfUrl) {
                const oldPath = path.join(__dirname, '..', item.pdfUrl);
                if (fs.existsSync(oldPath)) {
                    await deleteFromStorage(approval.pdfUrl);
                }
            }
            updateData.pdfUrl = getFileUrl(files.pdfFile[0], 'approvals');
        } else if (req.body.pdfUrl !== undefined) {
            updateData.pdfUrl = req.body.pdfUrl;
        }

        await item.update(updateData);
        res.json({ success: true, data: item, message: 'Approval document updated' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PATCH /api/approvals/:id/toggle-status (Admin)
exports.toggleStatus = async (req, res) => {
    try {
        const item = await Approval.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });
        await item.update({ isActive: !item.isActive });
        res.json({ success: true, data: item });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// DELETE /api/approvals/:id (Admin)
exports.remove = async (req, res) => {
    try {
        const item = await Approval.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });
        if (item.pdfUrl) {
            const filePath = path.join(__dirname, '..', item.pdfUrl);
            if (fs.existsSync(filePath)) {
                await deleteFromStorage(approval.pdfUrl);
            }
        }
        await item.destroy();
        res.json({ success: true, message: 'Deleted' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};
