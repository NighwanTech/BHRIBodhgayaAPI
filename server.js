const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const { connectDB, sequelize } = require('./config/db');
const { ensureSchemaOnce } = require('./config/ensureSchema');
const { securityHeaders } = require('./middleware/security');
const { protect } = require('./middleware/authMiddleware');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');
const bcrypt = require('bcryptjs');

// Import Models (registers them with Sequelize)
const {
    User, Department, Doctor, Faculty, Slot, Appointment, AppSetting,
    Contact, Notification, Notice, Announcement, Event, NewsTicker,
    TimeTable, FeeStructure, Committee, GalleryVideo,
    HeroSlide, SeatMatrix, GalleryCategory, GalleryPhoto, Approval,
} = require('./models');

// Import Routes
const authRoutes = require('./routes/authRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const slotRoutes = require('./routes/slotRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const settingRoutes = require('./routes/settingRoutes');
const contactRoutes = require('./routes/contactRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const exportRoutes = require('./routes/exportRoutes');
const noticeRoutes = require('./routes/noticeRoutes');
const announcementRoutes = require('./routes/announcementRoutes');
const eventRoutes = require('./routes/eventRoutes');
const facultyRoutes = require('./routes/facultyRoutes');
const newsTickerRoutes = require('./routes/newsTickerRoutes');
const timeTableRoutes = require('./routes/timeTableRoutes');
const feeStructureRoutes = require('./routes/feeStructureRoutes');
const committeeRoutes = require('./routes/committeeRoutes');
const galleryVideoRoutes = require('./routes/galleryVideoRoutes');
// NEW ROUTES
const heroRoutes = require('./routes/heroRoutes');
const seatMatrixRoutes = require('./routes/seatMatrixRoutes');
const galleryCategoryRoutes = require('./routes/galleryCategoryRoutes');
const galleryPhotoRoutes = require('./routes/galleryPhotoRoutes');
const galleryItemRoutes = require('./routes/galleryItemRoutes');
const approvalRoutes = require('./routes/approvalRoutes');
const galleryRoutes = require('./routes/galleryRoutes');

const app = express();
const isProd = process.env.NODE_ENV === 'production';

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeaders);

const extraOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const allowedOrigins = [
    'https://bhrimedicalcollege.com',
    'https://www.bhrimedicalcollege.com',
    'https://admin.bhrimedicalcollege.com',
    'https://www.admin.bhrimedicalcollege.com',
    ...extraOrigins,
    ...(isProd ? [] : [
        'http://localhost:3000',
        'http://localhost:3001',
        'http://localhost:3002',
        'http://localhost:3003',
        /^http:\/\/localhost:\d+$/,
    ]),
];

// Middleware
app.use(cors({
    origin: allowedOrigins,
    credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
// Swagger Documentation (protected in production)
if (isProd) {
    app.use('/api-docs', protect, swaggerUi.serve, swaggerUi.setup(swaggerSpec));
} else {
    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}

// Lazy schema safeguard in case DB was unreachable at boot
const ensureSchemaMiddleware = async (req, res, next) => {
    try {
        await ensureSchemaOnce(sequelize);
    } catch (err) {
        console.warn('Deferred schema check warning:', err.message);
    }
    return next();
};

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/slots', ensureSchemaMiddleware, slotRoutes);
app.use('/api/appointments', ensureSchemaMiddleware, appointmentRoutes);
app.use('/api/settings', settingRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/notices', noticeRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/news-tickers', newsTickerRoutes);
app.use('/api/timetable', timeTableRoutes);
app.use('/api/fee-structure', feeStructureRoutes);
app.use('/api/committees', committeeRoutes);
app.use('/api/gallery-videos', galleryVideoRoutes);
// NEW ROUTES
app.use('/api/hero', heroRoutes);
app.use('/api/seat-matrix', seatMatrixRoutes);
app.use('/api/gallery-categories', galleryCategoryRoutes);
app.use('/api/gallery-photos', galleryPhotoRoutes);
app.use('/api/gallery-items', galleryItemRoutes);
app.use('/api/approvals', approvalRoutes);
app.use('/api/gallery', galleryRoutes);

// Request logger for debugging
app.use('/api', (req, res, next) => {
    console.log(`${req.method} ${req.originalUrl}`);
    next();
});

// Basic Route
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'BHRI Backend Server is Running!',
        endpoints: {
            auth: '/api/auth',
            departments: '/api/departments',
            doctors: '/api/doctors',
            slots: '/api/slots',
            appointments: '/api/appointments',
            settings: '/api/settings',
            contacts: '/api/contacts',
            notifications: '/api/notifications',
            hero: '/api/hero',
            seatMatrix: '/api/seat-matrix',
            galleryCategories: '/api/gallery-categories',
            galleryPhotos: '/api/gallery-photos',
            galleryItems: '/api/gallery-items',
            approvals: '/api/approvals',
            gallery: '/api/gallery',
            docs: '/api-docs',
        },
    });
});

const PORT = process.env.PORT || 5000;

// Seed Admin User
const seedAdmin = async () => {
    try {
        const adminEmail = process.env.ADMIN_EMAIL;
        const adminPassword = process.env.ADMIN_PASSWORD;
        if (!adminEmail || !adminPassword) return;

        const hashedPassword = await bcrypt.hash(adminPassword, 10);
        const [user, created] = await User.findOrCreate({
            where: { email: adminEmail },
            defaults: {
                name: 'Super Admin',
                email: adminEmail,
                password: hashedPassword,
                role: 'admin',
            },
        });

        if (!created) {
            if (process.env.SYNC_ADMIN_PASSWORD === 'true') {
                user.password = hashedPassword;
                await user.save();
                console.log('Admin password synced with .env');
            }
        } else {
            console.log('Admin user created');
        }
        if (isProd && adminPassword === 'admin123') {
            console.warn('SECURITY WARNING: Default ADMIN_PASSWORD is active in production. Change it immediately.');
        }
    } catch (error) {
        console.error('Admin seeding failed:', error.message);
    }
};

// Start Server
const startServer = async () => {
    try {
        await connectDB();

        await sequelize.sync({ force: false, alter: false });
        await ensureSchemaOnce(sequelize);
        console.log('MySQL Models Synced!');

        await seedAdmin();
    } catch (error) {
        console.error('Database connection deferred:', error.message);
    }

    const server = app.listen(PORT, '0.0.0.0', () => {
        console.log(`Server is running on port ${PORT}`);
        console.log(`API Docs: http://localhost:${PORT}/api-docs`);
    });

    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.error(`Port ${PORT} is already in use.`);
            process.exit(1);
        }
    });
};

startServer();



