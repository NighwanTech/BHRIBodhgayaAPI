const { GalleryPhoto } = require('../models');

// GET /api/gallery-items  (Public - used by frontend gallery/photos page)
// Maps GalleryPhoto data to { id, title, image } format expected by frontend
exports.getAll = async (req, res) => {
    try {
        const { limit, categoryId } = req.query;
        const where = { isActive: true };
        if (categoryId) where.categoryId = parseInt(categoryId);

        const queryOptions = {
            where,
            order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
        };
        if (limit && parseInt(limit) > 0) {
            queryOptions.limit = parseInt(limit);
        }

        const photos = await GalleryPhoto.findAll(queryOptions);

        // Map to frontend-expected format: { id, title, image }
        const data = photos.map(p => ({
            id: p.id,
            title: p.caption || 'BHRI Campus',
            image: p.imageUrl,         // frontend uses `image` field
            imageUrl: p.imageUrl,      // also include imageUrl for compatibility
            categoryId: p.categoryId,
            sortOrder: p.sortOrder,
        }));

        res.json({ success: true, data });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};
