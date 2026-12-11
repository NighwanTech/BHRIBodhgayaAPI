const crypto = require('crypto');
const { Appointment, Slot, Doctor, Department, Notification } = require('../models');
const { Op } = require('sequelize');
const { sequelize } = require('../config/db');
const { generateQRDataUrl } = require('../services/qrCodeService');
const { generateSlipPDF } = require('../services/pdfSlipService');
const { buildWhatsappLink } = require('../services/whatsappService');
const {
    isValidDateString,
    getTodayIST,
    getNowMinutesIST,
    parseTimeToMinutes,
} = require('../utils/dateTime');
const { findHolidayForDate, getDepartmentSchedule } = require('../utils/slotConfig');

const isProd = process.env.NODE_ENV === 'production';
const errPayload = (message, error) => ({
    success: false,
    message,
    ...(isProd || !error ? {} : { error: error.message }),
});

const generateAppointmentId = (date) => {
    const dateStr = date.replace(/-/g, '');
    const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `BHRI-${dateStr}-${suffix}`;
};

const maskMobile = (mobile) => {
    const str = String(mobile || '');
    if (str.length <= 4) return '****';
    return `${'*'.repeat(str.length - 4)}${str.slice(-4)}`;
};

// BOOK APPOINTMENT - Public (atomic transaction + row lock + multi-capacity support)
const bookAppointment = async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const {
            patientName,
            gender,
            age,
            mobile,
            address,
            symptoms,
            aadhaar,
            email,
            departmentId,
            doctorId,
            slotId,
            date,
        } = req.body;

        if (!isValidDateString(date)) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: 'Invalid appointment date format' });
        }

        const slot = await Slot.findByPk(slotId, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });

        if (!slot) {
            await transaction.rollback();
            return res.status(404).json({ success: false, message: 'Slot not found' });
        }

        // Strict ownership verification (prevents cross-department/cross-doctor slot spoofing)
        if (slot.departmentId && Number(slot.departmentId) !== Number(departmentId)) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: 'Selected slot does not belong to selected department' });
        }
        if (slot.doctorId && Number(slot.doctorId) !== Number(doctorId || 0)) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: 'Selected slot does not belong to selected doctor' });
        }
        if (!slot.departmentId && !slot.doctorId) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: 'Invalid slot configuration' });
        }
        if (slot.date !== date) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: 'Selected slot does not match the selected date' });
        }

        const today = getTodayIST();
        if (slot.date < today) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: 'Cannot book an appointment for a past date' });
        }

        const holiday = await findHolidayForDate(slot.date);
        if (holiday) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: `Hospital closed on ${slot.date} (${holiday.reason})` });
        }

        const department = await Department.findByPk(departmentId, { transaction });
        if (!department || !department.isActive) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: 'Selected department is not active or does not exist' });
        }

        if (doctorId) {
            const doctor = await Doctor.findByPk(doctorId, { transaction });
            if (!doctor || !doctor.isActive) {
                await transaction.rollback();
                return res.status(400).json({ success: false, message: 'Selected doctor is not active or does not exist' });
            }
        }

        let cutoffMinutes = 0;
        if (slot.departmentId) {
            const schedule = await getDepartmentSchedule(slot.departmentId);
            cutoffMinutes = Number(schedule?.cutoffMinutes || 0);
        }

        if (slot.date === today) {
            const slotStartMin = parseTimeToMinutes(slot.startTime);
            const nowMins = getNowMinutesIST();
            if (slotStartMin === null || slotStartMin <= nowMins + cutoffMinutes) {
                await transaction.rollback();
                return res.status(400).json({ success: false, message: 'This time slot has already passed for today' });
            }
        }

        if (slot.isBlocked) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: 'Slot is blocked by hospital administration' });
        }

        const capacity = Math.max(1, Number(slot.capacity || 1));
        const bookedCount = Math.max(0, Number(slot.bookedCount || 0));
        if (slot.isBooked || bookedCount >= capacity) {
            await transaction.rollback();
            return res.status(409).json({ success: false, message: 'This time slot is fully booked. Please select another time.' });
        }

        // Prevent duplicate active bookings for the same mobile + department + date
        const existingPatientBooking = await Appointment.findOne({
            where: {
                mobile: String(mobile).trim(),
                departmentId,
                date: slot.date,
                status: { [Op.ne]: 'cancelled' },
            },
            transaction,
        });
        if (existingPatientBooking) {
            await transaction.rollback();
            return res.status(409).json({
                success: false,
                message: `You already have an active appointment (${existingPatientBooking.appointmentId}) for this department on ${slot.date}.`,
            });
        }

        const tokenWhere = doctorId
            ? { doctorId, date: slot.date, status: { [Op.ne]: 'cancelled' } }
            : { departmentId, date: slot.date, status: { [Op.ne]: 'cancelled' } };
        const maxToken = await Appointment.max('tokenNumber', { where: tokenWhere, transaction });
        const tokenNumber = (Number(maxToken) || 0) + 1;

        let appointmentId = generateAppointmentId(slot.date);
        for (let attempt = 0; attempt < 3; attempt++) {
            const exists = await Appointment.count({ where: { appointmentId }, transaction });
            if (exists === 0) break;
            appointmentId = generateAppointmentId(slot.date);
        }

        const canonicalTime = slot.startTime;
        const appointment = await Appointment.create({
            appointmentId,
            tokenNumber,
            patientName: String(patientName).trim(),
            gender,
            age,
            mobile: String(mobile).trim(),
            address: String(address).trim(),
            symptoms: String(symptoms).trim(),
            aadhaar: aadhaar ? String(aadhaar).trim() : null,
            email: email ? String(email).trim() : null,
            departmentId,
            doctorId: doctorId || null,
            slotId: slot.id,
            date: slot.date,
            time: canonicalTime,
            status: 'confirmed',
        }, { transaction });

        const nextBookedCount = bookedCount + 1;
        await slot.update({
            bookedCount: nextBookedCount,
            isBooked: nextBookedCount >= capacity,
        }, { transaction });

        await Notification.create({
            type: 'appointment',
            title: 'New Appointment Booked',
            message: `${patientName} booked an appointment for ${slot.date} at ${canonicalTime}`,
            isRead: false,
        }, { transaction });

        await transaction.commit();

        const fullAppointment = await Appointment.findByPk(appointment.id, {
            include: [
                { model: Department, as: 'department', attributes: ['id', 'name'] },
                { model: Doctor, as: 'doctor', attributes: ['id', 'name', 'qualification'], required: false },
            ],
        });

        let qrCodeDataUrl = null;
        try {
            qrCodeDataUrl = await generateQRDataUrl(appointment.appointmentId);
        } catch (qrErr) {
            console.error('QR generation warning:', qrErr.message);
        }

        const envBase = (process.env.BASE_URL || '').trim().replace(/\/+$/, '');
        const host = req.get?.('host') || '';
        const forwardedProto = req.get?.('x-forwarded-proto');
        const proto = (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim()) || req.protocol || 'https';
        const requestOrigin = host ? `${proto}://${host}` : '';
        const isEnvLocal = !envBase || envBase.includes('localhost') || envBase.includes('127.0.0.1');
        const isReqLocal = !host || host.includes('localhost') || host.includes('127.0.0.1');
        const BASE_URL = (!isEnvLocal || isReqLocal) ? (envBase || requestOrigin || 'http://localhost:5000') : requestOrigin;
        const slipUrl = `${BASE_URL}/api/appointments/slip/${appointment.appointmentId}`;
        const whatsappLink = buildWhatsappLink(fullAppointment, slipUrl);

        return res.status(201).json({
            success: true,
            message: 'Appointment booked successfully',
            data: {
                appointmentId: appointment.appointmentId,
                tokenNumber: appointment.tokenNumber,
                patientName: appointment.patientName,
                date: appointment.date,
                time: appointment.time,
                status: appointment.status,
                slipUrl,
                whatsappLink,
                qrCodeDataUrl,
            },
        });
    } catch (error) {
        await transaction.rollback();
        console.error('bookAppointment error:', error);
        return res.status(500).json(errPayload('Server error', error));
    }
};

// GET ALL - Admin
const getAll = async (req, res) => {
    try {
        const { page = 1, limit = 0, date, status, doctorId, departmentId, search } = req.query;
        const parsedLimit = parseInt(limit, 10) || 0;
        const parsedPage = Math.max(1, parseInt(page, 10) || 1);
        const where = {};

        if (date) where.date = date;
        if (status) where.status = status;
        if (doctorId) where.doctorId = doctorId;
        if (departmentId) where.departmentId = departmentId;
        if (search) {
            where[Op.or] = [
                { patientName: { [Op.like]: `%${search}%` } },
                { mobile: { [Op.like]: `%${search}%` } },
                { appointmentId: { [Op.like]: `%${search}%` } },
                { aadhaar: { [Op.like]: `%${search}%` } },
            ];
        }

        const queryOptions = {
            where,
            include: [
                { model: Department, as: 'department', attributes: ['id', 'name'] },
                { model: Doctor, as: 'doctor', attributes: ['id', 'name', 'qualification'] },
                { model: Slot, as: 'slot', attributes: ['id', 'startTime', 'endTime', 'capacity', 'bookedCount'] },
            ],
            order: [['date', 'DESC'], ['tokenNumber', 'ASC']],
        };

        if (parsedLimit > 0) {
            queryOptions.limit = parsedLimit;
            queryOptions.offset = (parsedPage - 1) * parsedLimit;
        }

        const { count, rows } = await Appointment.findAndCountAll(queryOptions);

        return res.json({
            success: true,
            data: rows,
            pagination: {
                total: count,
                page: parsedLimit > 0 ? parsedPage : 1,
                limit: parsedLimit > 0 ? parsedLimit : count,
                totalPages: parsedLimit > 0 ? Math.ceil(count / parsedLimit) : 1,
            },
        });
    } catch (error) {
        return res.status(500).json(errPayload('Server error', error));
    }
};

// GET BY ID - Admin (full record)
const getById = async (req, res) => {
    try {
        const appointment = await Appointment.findOne({
            where: { [Op.or]: [{ appointmentId: req.params.id }, { id: req.params.id }] },
            include: [
                { model: Department, as: 'department' },
                { model: Doctor, as: 'doctor' },
                { model: Slot, as: 'slot' },
            ],
        });

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' });
        }
        return res.json({ success: true, data: appointment });
    } catch (error) {
        return res.status(500).json(errPayload('Server error', error));
    }
};

// PUBLIC TRACK APPOINTMENT (by appointmentId only, PII redacted)
const trackAppointment = async (req, res) => {
    try {
        const { id } = req.params;
        if (!id || !/^BHRI-\d{8}-[A-Z0-9]{3,8}$/i.test(String(id).trim())) {
            return res.status(404).json({ success: false, message: 'Appointment not found' });
        }

        const appointment = await Appointment.findOne({
            where: { appointmentId: String(id).trim() },
            attributes: ['appointmentId', 'tokenNumber', 'patientName', 'gender', 'age', 'mobile', 'date', 'time', 'status', 'symptoms'],
            include: [
                { model: Department, as: 'department', attributes: ['id', 'name'] },
                { model: Doctor, as: 'doctor', attributes: ['id', 'name', 'qualification'], required: false },
            ],
        });

        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' });
        }

        return res.json({
            success: true,
            data: {
                appointmentId: appointment.appointmentId,
                tokenNumber: appointment.tokenNumber,
                patientName: appointment.patientName,
                gender: appointment.gender,
                age: appointment.age,
                mobile: maskMobile(appointment.mobile),
                date: appointment.date,
                time: appointment.time,
                status: appointment.status,
                symptoms: appointment.symptoms,
                department: appointment.department,
                doctor: appointment.doctor,
            },
        });
    } catch (error) {
        return res.status(500).json(errPayload('Server error', error));
    }
};

// SEARCH BY MOBILE - Public (PII minimized)
const searchByMobile = async (req, res) => {
    try {
        const { mobile } = req.query;
        if (!mobile || !/^\d{10,12}$/.test(String(mobile).trim())) {
            return res.status(400).json({ success: false, message: 'Valid 10-12 digit mobile number is required' });
        }

        const appointments = await Appointment.findAll({
            where: { mobile: String(mobile).trim() },
            attributes: ['appointmentId', 'tokenNumber', 'patientName', 'date', 'time', 'status'],
            include: [
                { model: Department, as: 'department', attributes: ['id', 'name'] },
                { model: Doctor, as: 'doctor', attributes: ['id', 'name'], required: false },
            ],
            order: [['date', 'DESC']],
            limit: 25,
        });

        return res.json({ success: true, data: appointments });
    } catch (error) {
        return res.status(500).json(errPayload('Server error', error));
    }
};

// UPDATE STATUS - Admin (transactional slot capacity sync)
const updateStatus = async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const { status } = req.body;
        const allowedStatuses = ['pending', 'confirmed', 'completed', 'cancelled'];
        if (!allowedStatuses.includes(status)) {
            await transaction.rollback();
            return res.status(400).json({ success: false, message: 'Invalid status value' });
        }

        const appointment = await Appointment.findByPk(req.params.id, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });
        if (!appointment) {
            await transaction.rollback();
            return res.status(404).json({ success: false, message: 'Appointment not found' });
        }

        const prevStatus = appointment.status;

        if (appointment.slotId && prevStatus !== status) {
            const slot = await Slot.findByPk(appointment.slotId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (slot) {
                const cap = Math.max(1, Number(slot.capacity || 1));
                const currentBooked = Math.max(0, Number(slot.bookedCount || (slot.isBooked ? 1 : 0)));

                if (prevStatus !== 'cancelled' && status === 'cancelled') {
                    const nextBooked = Math.max(0, currentBooked - 1);
                    await slot.update({
                        bookedCount: nextBooked,
                        isBooked: nextBooked >= cap,
                    }, { transaction });
                } else if (prevStatus === 'cancelled' && status !== 'cancelled') {
                    if (currentBooked >= cap) {
                        await transaction.rollback();
                        return res.status(409).json({
                            success: false,
                            message: 'Cannot reactivate cancelled appointment: this slot is now full',
                        });
                    }
                    const nextBooked = currentBooked + 1;
                    await slot.update({
                        bookedCount: nextBooked,
                        isBooked: nextBooked >= cap,
                    }, { transaction });
                }
            }
        }

        await appointment.update({ status }, { transaction });
        await transaction.commit();

        return res.json({ success: true, message: 'Status updated successfully', data: appointment });
    } catch (error) {
        await transaction.rollback();
        return res.status(500).json(errPayload('Server error', error));
    }
};

// UPDATE APPOINTMENT - Admin (full edit)
const updateAppointment = async (req, res) => {
    try {
        const appointment = await Appointment.findByPk(req.params.id);
        if (!appointment) {
            return res.status(404).json({ success: false, message: 'Appointment not found' });
        }

        const { patientName, gender, age, mobile, address, symptoms, aadhaar, email } = req.body;
        await appointment.update({ patientName, gender, age, mobile, address, symptoms, aadhaar, email });

        return res.json({ success: true, message: 'Appointment updated successfully', data: appointment });
    } catch (error) {
        return res.status(500).json(errPayload('Server error', error));
    }
};

// DELETE APPOINTMENT - Admin (transactional slot capacity release)
const deleteAppointment = async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const appointment = await Appointment.findByPk(req.params.id, {
            transaction,
            lock: transaction.LOCK.UPDATE,
        });
        if (!appointment) {
            await transaction.rollback();
            return res.status(404).json({ success: false, message: 'Appointment not found' });
        }

        if (appointment.slotId && appointment.status !== 'cancelled') {
            const slot = await Slot.findByPk(appointment.slotId, {
                transaction,
                lock: transaction.LOCK.UPDATE,
            });
            if (slot) {
                const cap = Math.max(1, Number(slot.capacity || 1));
                const currentBooked = Math.max(0, Number(slot.bookedCount || (slot.isBooked ? 1 : 0)));
                const nextBooked = Math.max(0, currentBooked - 1);
                await slot.update({
                    bookedCount: nextBooked,
                    isBooked: nextBooked >= cap,
                }, { transaction });
            }
        }

        await appointment.destroy({ transaction });
        await transaction.commit();

        return res.json({ success: true, message: 'Appointment deleted successfully' });
    } catch (error) {
        await transaction.rollback();
        return res.status(500).json(errPayload('Server error', error));
    }
};

// TODAY STATS - Admin Dashboard (IST date)
const getTodayStats = async (req, res) => {
    try {
        const today = getTodayIST();

        const [totalToday, pending, confirmed, completed, cancelled] = await Promise.all([
            Appointment.count({ where: { date: today } }),
            Appointment.count({ where: { date: today, status: 'pending' } }),
            Appointment.count({ where: { date: today, status: 'confirmed' } }),
            Appointment.count({ where: { date: today, status: 'completed' } }),
            Appointment.count({ where: { date: today, status: 'cancelled' } }),
        ]);

        const totalDoctors = await Doctor.count({ where: { isActive: true } });
        const totalDepartments = await Department.count({ where: { isActive: true } });

        return res.json({
            success: true,
            data: { today, totalToday, pending, confirmed, completed, cancelled, totalDoctors, totalDepartments },
        });
    } catch (error) {
        return res.status(500).json(errPayload('Server error', error));
    }
};

// DATE RANGE REPORT - Admin
const getReport = async (req, res) => {
    try {
        const { startDate, endDate, doctorId, departmentId } = req.query;
        const where = {};

        if (startDate && endDate) {
            where.date = { [Op.between]: [startDate, endDate] };
        } else if (startDate) {
            where.date = { [Op.gte]: startDate };
        }
        if (doctorId) where.doctorId = doctorId;
        if (departmentId) where.departmentId = departmentId;

        const appointments = await Appointment.findAll({
            where,
            include: [
                { model: Department, as: 'department', attributes: ['id', 'name'] },
                { model: Doctor, as: 'doctor', attributes: ['id', 'name'] },
            ],
            order: [['date', 'ASC'], ['tokenNumber', 'ASC']],
        });

        const summary = {
            total: appointments.length,
            confirmed: appointments.filter((a) => a.status === 'confirmed').length,
            completed: appointments.filter((a) => a.status === 'completed').length,
            cancelled: appointments.filter((a) => a.status === 'cancelled').length,
            pending: appointments.filter((a) => a.status === 'pending').length,
        };

        return res.json({ success: true, data: appointments, summary });
    } catch (error) {
        return res.status(500).json(errPayload('Server error', error));
    }
};

// DOWNLOAD SLIP — Public
const downloadSlip = async (req, res) => {
    try {
        const { appointmentId } = req.params;

        const appointment = await Appointment.findOne({
            where: { appointmentId },
            include: [
                { model: Department, as: 'department', attributes: ['id', 'name'] },
                { model: Doctor, as: 'doctor', attributes: ['id', 'name', 'qualification'] },
            ],
        });

        if (!appointment) {
            return res.status(404).json({
                success: false,
                message: 'Appointment not found. Please check your Appointment ID.',
            });
        }

        const pdfBuffer = await generateSlipPDF(appointment);
        const filename = `BHRI_Slip_${appointment.appointmentId}_Token${appointment.tokenNumber}.pdf`;

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
        res.setHeader('Content-Length', pdfBuffer.length);
        res.setHeader('Cache-Control', 'no-store');

        return res.send(pdfBuffer);
    } catch (error) {
        console.error('Slip generation error:', error);
        if (!res.headersSent) {
            return res.status(500).json(errPayload('Could not generate appointment slip.', error));
        }
    }
};

module.exports = {
    bookAppointment,
    getAll,
    getById,
    trackAppointment,
    searchByMobile,
    updateStatus,
    updateAppointment,
    deleteAppointment,
    getTodayStats,
    getReport,
    downloadSlip,
};
