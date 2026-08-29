const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const GalleryCategory = sequelize.define('GalleryCategory', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING, allowNull: false },
    slug: { type: DataTypes.STRING, allowNull: false, unique: true },
    type: { type: DataTypes.ENUM('photo', 'video'), defaultValue: 'photo' },
    sortOrder: { type: DataTypes.INTEGER, defaultValue: 0 },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'gallery_categories', timestamps: true });

module.exports = GalleryCategory;
