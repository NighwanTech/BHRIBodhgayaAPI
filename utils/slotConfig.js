const { AppSetting } = require('../models');
const { parseTimeToMinutes, minutesToTime } = require('./dateTime');

const OPD_TIMING_KEY = 'opd_timing';
const DEPARTMENT_SCHEDULES_KEY = 'department_slot_schedules';
const SLOT_HOLIDAYS_KEY = 'slot_holidays';

const DEFAULT_OPD_TIMING = {
    morningStart: '09:00',
    morningEnd: '14:00',
    eveningStart: '16:00',
    eveningEnd: '19:00',
};

const DEFAULT_DEPT_SCHEDULE = {
    enabled: true,
    autoGenerate: false,
    useGlobalOpdTiming: true,
    morningEnabled: true,
    morningStart: '09:00',
    morningEnd: '14:00',
    eveningEnabled: false,
    eveningStart: '16:00',
    eveningEnd: '19:00',
    slotDuration: 30,
    capacityPerSlot: 1,
    availableDays: 'Mon,Tue,Wed,Thu,Fri,Sat',
    advanceBookingDays: 14,
    cutoffMinutes: 0,
};

const parseSettingJson = (raw) => {
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    try {
        return JSON.parse(raw);
    } catch {
        return null;
    }
};

const getOpdTimingConfig = async () => {
    const setting = await AppSetting.findOne({ where: { key: OPD_TIMING_KEY } });
    const parsed = parseSettingJson(setting?.value);
    return {
        ...DEFAULT_OPD_TIMING,
        ...(parsed && typeof parsed === 'object' ? parsed : {}),
    };
};

const getAllDepartmentSchedules = async () => {
    const setting = await AppSetting.findOne({ where: { key: DEPARTMENT_SCHEDULES_KEY } });
    const parsed = parseSettingJson(setting?.value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
};

const getDepartmentSchedule = async (departmentId) => {
    const all = await getAllDepartmentSchedules();
    const raw = all[String(departmentId)];
    if (!raw || typeof raw !== 'object') return null;
    return { ...DEFAULT_DEPT_SCHEDULE, ...raw, departmentId: Number(departmentId) };
};

const saveDepartmentSchedule = async (departmentId, payload) => {
    const all = await getAllDepartmentSchedules();
    const updated = {
        ...all,
        [String(departmentId)]: {
            ...DEFAULT_DEPT_SCHEDULE,
            ...payload,
            departmentId: Number(departmentId),
            updatedAt: new Date().toISOString(),
        },
    };

    const existing = await AppSetting.findOne({ where: { key: DEPARTMENT_SCHEDULES_KEY } });
    if (existing) {
        await existing.update({ value: updated });
    } else {
        await AppSetting.create({ key: DEPARTMENT_SCHEDULES_KEY, value: updated });
    }
    return updated[String(departmentId)];
};

const getHolidaysList = async () => {
    const setting = await AppSetting.findOne({ where: { key: SLOT_HOLIDAYS_KEY } });
    const parsed = parseSettingJson(setting?.value);
    return Array.isArray(parsed) ? parsed : [];
};

const findHolidayForDate = async (dateStr) => {
    const list = await getHolidaysList();
    return list.find((h) => h && h.date === dateStr) || null;
};

const saveHolidaysList = async (holidays) => {
    const dedupMap = new Map();
    for (const h of holidays) {
        if (h && h.date) {
            dedupMap.set(h.date, { date: h.date, reason: String(h.reason || 'Hospital Holiday').trim() });
        }
    }
    const sorted = Array.from(dedupMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    const existing = await AppSetting.findOne({ where: { key: SLOT_HOLIDAYS_KEY } });
    if (existing) {
        await existing.update({ value: sorted });
    } else {
        await AppSetting.create({ key: SLOT_HOLIDAYS_KEY, value: sorted });
    }
    return sorted;
};

const buildTimeWindowsFromSessions = ({
    morningEnabled,
    morningStart,
    morningEnd,
    eveningEnabled,
    eveningStart,
    eveningEnd,
    duration,
}) => {
    const slots = [];
    const step = parseInt(duration, 10);
    if (!Number.isInteger(step) || step < 5 || step > 240) return slots;

    const addWindow = (startStr, endStr) => {
        const startMin = parseTimeToMinutes(startStr);
        const endMin = parseTimeToMinutes(endStr);
        if (startMin === null || endMin === null || startMin >= endMin) return;

        let cur = startMin;
        while (cur + step <= endMin) {
            const s = minutesToTime(cur);
            const e = minutesToTime(cur + step);
            if (s && e) {
                slots.push({ startTime: s, endTime: e });
            }
            cur += step;
        }
    };

    if (morningEnabled && morningStart && morningEnd) {
        addWindow(morningStart, morningEnd);
    }
    if (eveningEnabled && eveningStart && eveningEnd) {
        addWindow(eveningStart, eveningEnd);
    }

    // Deduplicate by startTime in case morning & evening windows touched
    const seen = new Set();
    return slots.filter((s) => {
        if (seen.has(s.startTime)) return false;
        seen.add(s.startTime);
        return true;
    });
};

const serializeSlot = (slot) => {
    const raw = typeof slot.toJSON === 'function' ? slot.toJSON() : { ...slot };
    const capacity = Math.max(1, Number(raw.capacity ?? 1));
    const bookedCount = Math.max(0, Number(raw.bookedCount ?? (raw.isBooked ? 1 : 0)));
    const availableCount = raw.isBlocked ? 0 : Math.max(0, capacity - bookedCount);
    const isBooked = Boolean(raw.isBooked || bookedCount >= capacity);

    return {
        ...raw,
        capacity,
        bookedCount,
        availableCount,
        isBooked,
    };
};

module.exports = {
    DEFAULT_OPD_TIMING,
    DEFAULT_DEPT_SCHEDULE,
    getOpdTimingConfig,
    getAllDepartmentSchedules,
    getDepartmentSchedule,
    saveDepartmentSchedule,
    getHolidaysList,
    findHolidayForDate,
    saveHolidaysList,
    buildTimeWindowsFromSessions,
    serializeSlot,
};
