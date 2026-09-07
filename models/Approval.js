const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Approval = sequelize.define('Approval', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    title: { type: DataTypes.STRING, allowNull: false },
    type: { type: DataTypes.STRING, allowNull: false, defaultValue: 'nmc' },
    pdfUrl: { type: DataTypes.STRING(1024), allowNull: true },
    sortOrder: { type: DataTypes.INTEGER, defaultValue: 0 },
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
}, { tableName: 'approvals', timestamps: true });

module.exports = Approval;
