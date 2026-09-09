const { getFileUrl, deleteFromStorage } = require('../middleware/s3Upload');
const path = require('path');
const fs = require('fs');
const { GalleryCategory, GalleryPhoto, GalleryVideo } = require('../models');

const PREDEFINED_CATEGORIES = [
    { name: 'Campus', slug: 'campus', type: 'photo', sortOrder: 1 },
    { name: 'Classrooms', slug: 'classrooms', type: 'photo', sortOrder: 2 },
    { name: 'Laboratories', slug: 'laboratories', type: 'photo', sortOrder: 3 },
    { name: 'Library', slug: 'library', type: 'photo', sortOrder: 4 },
    { name: 'Hospital', slug: 'hospital', type: 'photo', sortOrder: 5 },
    { name: 'Sports', slug: 'sports', type: 'photo', sortOrder: 6 },
    { name: 'Convocation', slug: 'convocation', type: 'photo', sortOrder: 7 },
    { name: 'Videos', slug: 'videos', type: 'video', sortOrder: 8 },
];

async function getOrCreateCategory(slug) {
    let cat = await GalleryCategory.findOne({ where: { slug } });
    if (!cat) {
        const found = PREDEFINED_CATEGORIES.find(c => c.slug === slug);
        if (found) {
            cat = await GalleryCategory.create({
                name: found.name,
                slug: found.slug,
                type: found.type,
                sortOrder: found.sortOrder,
                isActive: true,
            });
        } else {
            const formattedName = slug
                .split('-')
                .map(s => s.charAt(0).toUpperCase() + s.slice(1))
                .join(' ');
            cat = await GalleryCategory.create({
                name: formattedName,
                slug,
                type: 'photo',
                sortOrder: 10,
                isActive: true,
            });
        }
    }
    return cat;
}

// GET /api/gallery/:slug (Public - used by frontend /gallery/[slug] page)
exports.getBySlug = async (req, res) => {
    try {
        const { slug } = req.params;

        if (slug === 'videos') {
            const videos = await GalleryVideo.findAll({
                where: { isActive: true },
                order: [['createdAt', 'DESC']],
            });
            return res.json({
                success: true,
                category: { id: 0, name: 'Videos', slug: 'videos', type: 'video' },
                data: videos.map(v => ({
                    id: v.id,
                    title: v.title,
                    videoId: v.videoId,
                    image: 'https://img.youtube.com/vi/' + v.videoId + '/hqdefault.jpg',
                    thumbnail: 'https://img.youtube.com/vi/' + v.videoId + '/hqdefault.jpg',
                })),
            });
        }

        const category = await getOrCreateCategory(slug);

        if (category.type === 'video') {
            const videos = await GalleryVideo.findAll({
                where: { isActive: true },
                order: [['createdAt', 'DESC']],
            });
            return res.json({
                success: true,
                category: category.toJSON(),
                data: videos.map(v => ({
                    id: v.id,
                    title: v.title,
                    videoId: v.videoId,
                    image: 'https://img.youtube.com/vi/' + v.videoId + '/hqdefault.jpg',
                    thumbnail: 'https://img.youtube.com/vi/' + v.videoId + '/hqdefault.jpg',
                })),
            });
        }

        const photos = await GalleryPhoto.findAll({
            where: { categoryId: category.id, isActive: true },
            order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
        });

        const formattedPhotos = photos.map(p => ({
            id: p.id,
            title: p.caption || category.name,
            caption: p.caption || category.name,
            description: null,
            image: p.imageUrl,
            imageUrl: p.imageUrl,
            thumbnail: p.imageUrl,
            eventDate: null,
            eventTime: null,
            featured: false,
            sortOrder: p.sortOrder || 0,
            isActive: p.isActive,
        }));

        res.json({
            success: true,
            category: category.toJSON(),
            data: formattedPhotos,
        });
    } catch (err) {
        console.error('Error in gallery getBySlug:', err);
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// GET /api/gallery/:slug/admin (Protected - used by admin /gallery/[slug] page)
exports.getAdminItems = async (req, res) => {
    try {
        const { slug } = req.params;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;

        const category = await getOrCreateCategory(slug);

        if (category.type === 'video') {
            const { count, rows } = await GalleryVideo.findAndCountAll({
                limit,
                offset,
                order: [['createdAt', 'DESC']],
            });
            return res.json({
                success: true,
                category: category.toJSON(),
                data: rows.map(v => ({
                    id: v.id,
                    title: v.title,
                    slug: v.title ? v.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') : '',
                    videoId: v.videoId,
                    image: 'https://img.youtube.com/vi/' + v.videoId + '/hqdefault.jpg',
                    thumbnail: 'https://img.youtube.com/vi/' + v.videoId + '/hqdefault.jpg',
                    sortOrder: 0,
                    featured: false,
                    eventDate: null,
                    isActive: v.isActive,
                    createdAt: v.createdAt,
                })),
                total: count,
                currentPage: page,
                totalPages: Math.ceil(count / limit) || 1,
            });
        }

        const { count, rows } = await GalleryPhoto.findAndCountAll({
            where: { categoryId: category.id },
            limit,
            offset,
            order: [['sortOrder', 'ASC'], ['createdAt', 'DESC']],
        });

        const formatted = rows.map(p => ({
            id: p.id,
            title: p.caption || category.name,
            caption: p.caption || category.name,
            slug: (p.caption || '').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            description: '',
            image: p.imageUrl,
            imageUrl: p.imageUrl,
            thumbnail: p.imageUrl,
            sortOrder: p.sortOrder || 0,
            featured: false,
            eventDate: '',
            isActive: p.isActive,
            createdAt: p.createdAt,
        }));

        res.json({
            success: true,
            category: category.toJSON(),
            data: formatted,
            total: count,
            currentPage: page,
            totalPages: Math.ceil(count / limit) || 1,
        });
    } catch (err) {
        console.error('Error in gallery getAdminItems:', err);
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// POST /api/gallery/:slug (Protected - Admin creates photo or video in this category)
exports.createItem = async (req, res) => {
    try {
        const { slug } = req.params;
        const category = await getOrCreateCategory(slug);

        if (category.type === 'video') {
            const { title, videoId, isActive } = req.body;
            if (!videoId && !title) {
                return res.status(400).json({ success: false, message: 'Video ID or title is required' });
            }
            const video = await GalleryVideo.create({
                title: title || 'BHRI Video',
                videoId: videoId || '',
                isActive: isActive !== undefined ? (isActive === 'true' || isActive === true) : true,
            });
            return res.status(201).json({ success: true, data: video, message: 'Video created successfully' });
        }

        // Photo Category - extract uploaded files
        let uploadedFiles = [];
        if (req.files) {
            if (Array.isArray(req.files.images) && req.files.images.length > 0) {
                uploadedFiles = req.files.images;
            } else if (Array.isArray(req.files.image) && req.files.image.length > 0) {
                uploadedFiles = req.files.image;
            } else if (Array.isArray(req.files['images[]']) && req.files['images[]'].length > 0) {
                uploadedFiles = req.files['images[]'];
            }
        }
        if (req.file) {
            uploadedFiles = [req.file];
        }

        if (uploadedFiles.length === 0) {
            return res.status(400).json({ success: false, message: 'At least one image file is required' });
        }

        const { title, caption, sortOrder, isActive } = req.body;
        const photoCaption = title || caption || category.name;
        const baseSortOrder = sortOrder !== undefined ? parseInt(sortOrder) : 0;
        const activeFlag = isActive !== undefined ? (isActive === 'true' || isActive === true) : true;

        if (uploadedFiles.length > 1) {
            const createdPhotos = await Promise.all(uploadedFiles.map((file, idx) =>
                GalleryPhoto.create({
                    categoryId: category.id,
                    caption: photoCaption,
                    imageUrl: getFileUrl(file, 'gallery'),
                    sortOrder: baseSortOrder + idx,
                    isActive: activeFlag,
                })
            ));
            return res.status(201).json({
                success: true,
                data: createdPhotos,
                message: createdPhotos.length + ' photos uploaded successfully',
            });
        }

        // Single file
        const file = uploadedFiles[0];
        const photo = await GalleryPhoto.create({
            categoryId: category.id,
            caption: photoCaption,
            imageUrl: getFileUrl(file, 'gallery'),
            sortOrder: baseSortOrder,
            isActive: activeFlag,
        });

        res.status(201).json({
            success: true,
            data: {
                id: photo.id,
                title: photo.caption,
                caption: photo.caption,
                image: photo.imageUrl,
                imageUrl: photo.imageUrl,
                sortOrder: photo.sortOrder,
                isActive: photo.isActive,
            },
            message: 'Photo uploaded successfully',
        });
    } catch (err) {
        console.error('Error in gallery createItem:', err);
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PUT /api/gallery/:slug/:id (Protected - Admin updates item)
exports.updateItem = async (req, res) => {
    try {
        const { slug, id } = req.params;
        const category = await getOrCreateCategory(slug);

        if (category.type === 'video') {
            const item = await GalleryVideo.findByPk(id);
            if (!item) return res.status(404).json({ success: false, message: 'Video not found' });

            const { title, videoId, isActive } = req.body;
            const updateData = {};
            if (title !== undefined) updateData.title = title;
            if (videoId !== undefined) updateData.videoId = videoId;
            if (isActive !== undefined) updateData.isActive = isActive === 'true' || isActive === true;

            await item.update(updateData);
            return res.json({ success: true, data: item, message: 'Video updated successfully' });
        }

        // Photo update
        const item = await GalleryPhoto.findByPk(id);
        if (!item) return res.status(404).json({ success: false, message: 'Photo not found' });

        const { title, caption, sortOrder, isActive } = req.body;
        const updateData = {};
        if (title !== undefined) updateData.caption = title;
        if (caption !== undefined) updateData.caption = caption;
        if (sortOrder !== undefined) updateData.sortOrder = parseInt(sortOrder);
        if (isActive !== undefined) updateData.isActive = isActive === 'true' || isActive === true;

        let newFile = null;
        if (req.file) newFile = req.file;
        else if (req.files && req.files.image && req.files.image[0]) newFile = req.files.image[0];
        else if (req.files && req.files.images && req.files.images[0]) newFile = req.files.images[0];

        if (newFile) {
            updateData.imageUrl = getFileUrl(newFile, 'gallery');
            if (item.imageUrl) {
                const oldPath = path.join(__dirname, '..', item.imageUrl);
                if (fs.existsSync(oldPath)) {
                    await deleteFromStorage(item.imageUrl);
                }
            }
        }

        await item.update(updateData);
        res.json({
            success: true,
            data: {
                id: item.id,
                title: item.caption,
                caption: item.caption,
                image: item.imageUrl,
                imageUrl: item.imageUrl,
                sortOrder: item.sortOrder,
                isActive: item.isActive,
            },
            message: 'Photo updated successfully',
        });
    } catch (err) {
        console.error('Error in gallery updateItem:', err);
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// PATCH /api/gallery/:slug/:id/toggle-status (Protected)
exports.toggleStatus = async (req, res) => {
    try {
        const { slug, id } = req.params;
        const category = await getOrCreateCategory(slug);

        if (category.type === 'video') {
            const item = await GalleryVideo.findByPk(id);
            if (!item) return res.status(404).json({ success: false, message: 'Video not found' });
            await item.update({ isActive: !item.isActive });
            return res.json({ success: true, data: item });
        }

        const item = await GalleryPhoto.findByPk(id);
        if (!item) return res.status(404).json({ success: false, message: 'Photo not found' });
        await item.update({ isActive: !item.isActive });
        res.json({ success: true, data: item });
    } catch (err) {
        console.error('Error in gallery toggleStatus:', err);
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};

// DELETE /api/gallery/:slug/:id (Protected)
exports.removeItem = async (req, res) => {
    try {
        const { slug, id } = req.params;
        const category = await getOrCreateCategory(slug);

        if (category.type === 'video') {
            const item = await GalleryVideo.findByPk(id);
            if (!item) return res.status(404).json({ success: false, message: 'Video not found' });
            await item.destroy();
            return res.json({ success: true, message: 'Video deleted successfully' });
        }

        const item = await GalleryPhoto.findByPk(id);
        if (!item) return res.status(404).json({ success: false, message: 'Photo not found' });

        if (item.imageUrl) {
            const filePath = path.join(__dirname, '..', item.imageUrl);
            if (fs.existsSync(filePath)) {
                await deleteFromStorage(item.imageUrl);
            }
        }

        await item.destroy();
        res.json({ success: true, message: 'Photo deleted successfully' });
    } catch (err) {
        console.error('Error in gallery removeItem:', err);
        res.status(500).json({ success: false, message: 'Server error', error: err.message });
    }
};
