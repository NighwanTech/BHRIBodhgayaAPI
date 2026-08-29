const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const GalleryPhoto = sequelize.define('GalleryPhoto', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    categoryId: { type: DataTypes.INTEGER, allowNull: false },
    caption: { type: DataTypes.STRING, allowNull: true },
    imageUrl: { type: DataTypes.STRING(1024), allowNull: false },
    sortOrder: { type: DataTypes.INTEGER, defaultValue: 0 },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'gallery_photos', timestamps: true });

module.exports = GalleryPhoto;
