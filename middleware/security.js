const securityHeaders = (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
};

const createRateLimiter = ({ windowMs, max, message, keyPrefix = 'rl' }) => {
    const store = new Map();

    // Periodic cleanup to prevent unbounded memory growth
    const timer = setInterval(() => {
        const now = Date.now();
        for (const [k, entry] of store.entries()) {
            if (entry.resetAt <= now) store.delete(k);
        }
    }, Math.max(windowMs, 60 * 1000));
    if (typeof timer.unref === 'function') timer.unref();

    return (req, res, next) => {
        const forwarded = req.headers['x-forwarded-for'];
        const ip = (typeof forwarded === 'string' && forwarded.split(',')[0].trim())
            || req.ip
            || req.socket?.remoteAddress
            || 'unknown';
        const key = `${keyPrefix}:${ip}`;
        const now = Date.now();

        let entry = store.get(key);
        if (!entry || entry.resetAt <= now) {
            entry = { count: 1, resetAt: now + windowMs };
            store.set(key, entry);
            return next();
        }

        entry.count += 1;
        if (entry.count > max) {
            const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
            res.setHeader('Retry-After', String(retryAfter));
            return res.status(429).json({
                success: false,
                message: message || 'Too many requests. Please try again later.',
            });
        }

        return next();
    };
};

const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 20,
    keyPrefix: 'auth',
    message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
});

const bookingLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 15,
    keyPrefix: 'book',
    message: 'Too many booking requests from this network. Please wait a few minutes.',
});

const publicLookupLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 60,
    keyPrefix: 'lookup',
    message: 'Too many lookup requests. Please wait a few minutes.',
});

module.exports = {
    securityHeaders,
    createRateLimiter,
    authLimiter,
    bookingLimiter,
    publicLookupLimiter,
};
