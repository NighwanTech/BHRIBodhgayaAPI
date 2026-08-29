const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const SeatMatrix = sequelize.define('SeatMatrix', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    title: { type: DataTypes.STRING, allowNull: false },
    programme: { type: DataTypes.STRING, allowNull: false },
    pdfFile: { type: DataTypes.STRING(1024), allowNull: true },
    displayOrder: { type: DataTypes.INTEGER, defaultValue: 0 },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'seat_matrices', timestamps: true });

module.exports = SeatMatrix;
