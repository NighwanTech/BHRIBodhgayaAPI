const Joi = require('joi');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const slotValidation = {
    create: Joi.object({
        doctorId: Joi.number().integer().positive().optional().allow(null),
        departmentId: Joi.number().integer().positive().optional().allow(null),
        date: Joi.string().pattern(DATE_RE).required(),
        startTime: Joi.string().pattern(TIME_RE).required(),
        endTime: Joi.string().pattern(TIME_RE).required(),
        capacity: Joi.number().integer().min(1).max(500).default(1),
    }).or('doctorId', 'departmentId'),

    createCustomBulk: Joi.object({
        doctorId: Joi.number().integer().positive().optional().allow(null),
        departmentId: Joi.number().integer().positive().optional().allow(null),
        date: Joi.string().pattern(DATE_RE).required(),
        times: Joi.array().items(Joi.string().pattern(TIME_RE)).min(1).max(200).required(),
        duration: Joi.number().integer().min(5).max(240).default(15),
        capacity: Joi.number().integer().min(1).max(500).default(1),
    }).or('doctorId', 'departmentId'),

    generate: Joi.object({
        doctorId: Joi.number().integer().positive().optional().allow(null),
        departmentId: Joi.number().integer().positive().optional().allow(null),
        date: Joi.string().pattern(DATE_RE).required(),
        capacity: Joi.number().integer().min(1).max(500).optional(),
        duration: Joi.number().integer().min(5).max(240).optional(),
    }).or('doctorId', 'departmentId'),

    generateBulk: Joi.object({
        doctorId: Joi.number().integer().positive().optional().allow(null),
        departmentId: Joi.number().integer().positive().optional().allow(null),
        startDate: Joi.string().pattern(DATE_RE).required(),
        days: Joi.number().integer().min(1).max(90).default(7),
        capacity: Joi.number().integer().min(1).max(500).optional(),
        duration: Joi.number().integer().min(5).max(240).optional(),
    }).or('doctorId', 'departmentId'),

    generateRange: Joi.object({
        doctorId: Joi.number().integer().positive().optional().allow(null),
        departmentId: Joi.number().integer().positive().optional().allow(null),
        startDate: Joi.string().pattern(DATE_RE).required(),
        days: Joi.number().integer().min(1).max(90).default(1),
        duration: Joi.number().integer().min(5).max(240).default(30),
        capacity: Joi.number().integer().min(1).max(500).default(1),
        useOpdTiming: Joi.boolean().default(false),
        morningEnabled: Joi.boolean().default(true),
        morningStart: Joi.string().pattern(TIME_RE).optional().allow('', null),
        morningEnd: Joi.string().pattern(TIME_RE).optional().allow('', null),
        eveningEnabled: Joi.boolean().default(false),
        eveningStart: Joi.string().pattern(TIME_RE).optional().allow('', null),
        eveningEnd: Joi.string().pattern(TIME_RE).optional().allow('', null),
        skipSundays: Joi.boolean().default(true),
        skipHolidays: Joi.boolean().default(true),
        overwriteUnbooked: Joi.boolean().default(false),
    }).or('doctorId', 'departmentId'),

    regenerate: Joi.object({
        doctorId: Joi.number().integer().positive().optional().allow(null),
        departmentId: Joi.number().integer().positive().optional().allow(null),
        date: Joi.string().pattern(DATE_RE).required(),
        capacity: Joi.number().integer().min(1).max(500).optional(),
        duration: Joi.number().integer().min(5).max(240).optional(),
    }).or('doctorId', 'departmentId'),

    deleteByDate: Joi.object({
        doctorId: Joi.number().integer().positive().optional().allow(null),
        departmentId: Joi.number().integer().positive().optional().allow(null),
        date: Joi.string().pattern(DATE_RE).required(),
    }).or('doctorId', 'departmentId'),

    update: Joi.object({
        startTime: Joi.string().pattern(TIME_RE).optional(),
        endTime: Joi.string().pattern(TIME_RE).optional(),
        capacity: Joi.number().integer().min(1).max(500).optional(),
        isBlocked: Joi.boolean().optional(),
        blockedReason: Joi.string().max(255).optional().allow('', null),
    }).min(1),

    block: Joi.object({
        reason: Joi.string().max(255).optional().allow('', null),
    }),

    saveSchedule: Joi.object({
        departmentId: Joi.number().integer().positive().required(),
        enabled: Joi.boolean().default(true),
        autoGenerate: Joi.boolean().default(false),
        useGlobalOpdTiming: Joi.boolean().default(true),
        morningEnabled: Joi.boolean().default(true),
        morningStart: Joi.string().pattern(TIME_RE).default('09:00'),
        morningEnd: Joi.string().pattern(TIME_RE).default('14:00'),
        eveningEnabled: Joi.boolean().default(false),
        eveningStart: Joi.string().pattern(TIME_RE).default('16:00'),
        eveningEnd: Joi.string().pattern(TIME_RE).default('19:00'),
        slotDuration: Joi.number().integer().min(5).max(240).default(30),
        capacityPerSlot: Joi.number().integer().min(1).max(500).default(1),
        availableDays: Joi.string().max(150).default('Mon,Tue,Wed,Thu,Fri,Sat'),
        advanceBookingDays: Joi.number().integer().min(1).max(90).default(14),
        cutoffMinutes: Joi.number().integer().min(0).max(240).default(0),
    }),

    saveHolidays: Joi.object({
        holidays: Joi.array().items(
            Joi.object({
                date: Joi.string().pattern(DATE_RE).required(),
                reason: Joi.string().max(150).required(),
            })
        ).max(365).required(),
    }),
};

module.exports = { slotValidation };
