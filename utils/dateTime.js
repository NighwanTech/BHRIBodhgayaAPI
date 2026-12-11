const TIMEZONE = 'Asia/Kolkata';

const isValidDateString = (dateStr) => {
    if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (
        dt.getUTCFullYear() === y &&
        dt.getUTCMonth() === m - 1 &&
        dt.getUTCDate() === d
    );
};

const getTodayIST = () => {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());

    const map = {};
    for (const p of parts) map[p.type] = p.value;
    return `${map.year}-${map.month}-${map.day}`;
};

const getNowMinutesIST = () => {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: TIMEZONE,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    }).formatToParts(new Date());

    const map = {};
    for (const p of parts) map[p.type] = p.value;
    const h = parseInt(map.hour, 10);
    const m = parseInt(map.minute, 10);
    return (h === 24 ? 0 : h) * 60 + m;
};

const parseTimeToMinutes = (timeStr) => {
    if (typeof timeStr !== 'string' || !/^\d{2}:\d{2}$/.test(timeStr)) return null;
    const [h, m] = timeStr.split(':').map(Number);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
};

const minutesToTime = (totalMinutes) => {
    if (!Number.isInteger(totalMinutes) || totalMinutes < 0 || totalMinutes >= 1440) {
        return null;
    }
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const addDaysToDateStr = (dateStr, offsetDays) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
};

const getDayOfWeekIndex = (dateStr) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sun .. 6 = Sat
};

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const getWeekdayShort = (dateStr) => WEEKDAY_SHORT[getDayOfWeekIndex(dateStr)];
const getWeekdayFull = (dateStr) => WEEKDAY_FULL[getDayOfWeekIndex(dateStr)];

const isDayAllowed = (dateStr, availableDaysStr) => {
    if (!availableDaysStr || !String(availableDaysStr).trim()) return true;
    const shortName = getWeekdayShort(dateStr).toLowerCase();
    const fullName = getWeekdayFull(dateStr).toLowerCase();
    const tokens = String(availableDaysStr)
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
    return tokens.includes(shortName) || tokens.includes(fullName);
};

const doIntervalsOverlap = (startA, endA, startB, endB) => {
    return startA < endB && startB < endA;
};

module.exports = {
    TIMEZONE,
    isValidDateString,
    getTodayIST,
    getNowMinutesIST,
    parseTimeToMinutes,
    minutesToTime,
    addDaysToDateStr,
    getDayOfWeekIndex,
    getWeekdayShort,
    getWeekdayFull,
    isDayAllowed,
    doIntervalsOverlap,
};
