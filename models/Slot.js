const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/db');

const Slot = sequelize.define('Slot', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },
    doctorId: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    departmentId: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
    date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
    },
    startTime: {
        type: DataTypes.STRING(10),
        allowNull: false,
    },
    endTime: {
        type: DataTypes.STRING(10),
        allowNull: false,
    },
    capacity: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
    },
    bookedCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
    },
    isBooked: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
    },
    isBlocked: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
    },
    blockedReason: {
        type: DataTypes.STRING(255),
        allowNull: true,
    },
    createdBy: {
        type: DataTypes.INTEGER,
        allowNull: true,
    },
}, {
    timestamps: true,
    tableName: 'slots',
    indexes: [
        { name: 'idx_slots_dept_date_time', fields: ['departmentId', 'date', 'startTime'] },
        { name: 'idx_slots_doc_date_time', fields: ['doctorId', 'date', 'startTime'] },
        { name: 'idx_slots_date_status', fields: ['date', 'isBlocked', 'isBooked'] },
    ],
});

module.exports = Slot;
