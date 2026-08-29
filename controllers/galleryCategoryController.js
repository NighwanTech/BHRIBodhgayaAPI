const { GalleryCategory, GalleryPhoto } = require('../models');

// GET /api/gallery-categories  (Public - active only)
exports.getAll = async (req, res) => {
    try {
        const data = await GalleryCategory.findAll({
            where: { isActive: true },
            order: [['sortOrder', 'ASC'], ['name', 'ASC']],
        });
        res.json({ success: true, data });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// GET /api/gallery-categories/admin/all  (Admin - all with photo count)
exports.getAdminAll = async (req, res) => {
    try {
        const { limit = 0 } = req.query;
        const queryOptions = {
            order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
        };
        if (parseInt(limit) > 0) {
            queryOptions.limit = parseInt(limit);
        }

        const data = await GalleryCategory.findAll(queryOptions);

        // Attach item count for each category
        const withCount = await Promise.all(data.map(async (cat) => {
            const itemCount = await GalleryPhoto.count({ where: { categoryId: cat.id } });
            return { ...cat.toJSON(), itemCount };
        }));

        res.json({ success: true, data: withCount, total: withCount.length });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// GET /api/gallery-categories/:slug  (Public - get category by slug with its photos)
exports.getBySlug = async (req, res) => {
    try {
        const cat = await GalleryCategory.findOne({ where: { slug: req.params.slug, isActive: true } });
        if (!cat) return res.status(404).json({ success: false, message: 'Category not found' });

        const photos = await GalleryPhoto.findAll({
            where: { categoryId: cat.id, isActive: true },
            order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
        });

        res.json({ success: true, data: { ...cat.toJSON(), photos } });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// POST /api/gallery-categories  (Admin)
exports.create = async (req, res) => {
    try {
        const { name, slug, type, sortOrder, isActive } = req.body;
        if (!name || !slug) {
            return res.status(400).json({ success: false, message: 'name and slug are required' });
        }

        const existing = await GalleryCategory.findOne({ where: { slug } });
        if (existing) return res.status(409).json({ success: false, message: `Slug "${slug}" already exists` });

        const item = await GalleryCategory.create({
            name, slug,
            type: type || 'photo',
            sortOrder: sortOrder !== undefined ? parseInt(sortOrder) : 0,
            isActive: isActive !== undefined ? (isActive === 'true' || isActive === true) : true,
        });
        res.status(201).json({ success: true, data: item, message: 'Category created' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PUT /api/gallery-categories/:id  (Admin)
exports.update = async (req, res) => {
    try {
        const item = await GalleryCategory.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });

        const { type, sortOrder, isActive } = req.body;
        const updateData = {};
        if (type !== undefined) updateData.type = type;
        if (sortOrder !== undefined) updateData.sortOrder = parseInt(sortOrder);
        if (isActive !== undefined) updateData.isActive = isActive === 'true' || isActive === true;

        await item.update(updateData);
        res.json({ success: true, data: item, message: 'Category updated' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PATCH /api/gallery-categories/:id/toggle-status  (Admin)
exports.toggleStatus = async (req, res) => {
    try {
        const item = await GalleryCategory.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });
        await item.update({ isActive: !item.isActive });
        res.json({ success: true, data: item });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// DELETE /api/gallery-categories/:id  (Admin)
exports.remove = async (req, res) => {
    try {
        const item = await GalleryCategory.findByPk(req.params.id);
        if (!item) return res.status(404).json({ success: false, message: 'Not found' });
        await item.destroy();
        res.json({ success: true, message: 'Category deleted' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};
