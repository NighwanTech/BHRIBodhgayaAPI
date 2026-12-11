const User = require('./User');
const Department = require('./Department');
const Doctor = require('./Doctor');
const Faculty = require('./Faculty');
const Slot = require('./Slot');
const Appointment = require('./Appointment');
const AppSetting = require('./AppSetting');
const Contact = require('./Contact');
const Notification = require('./Notification');
const Notice = require('./Notice');
const Announcement = require('./Announcement');
const Event = require('./Event');
const NewsTicker = require('./NewsTicker');
const TimeTable = require('./TimeTable');
const FeeStructure = require('./FeeStructure');
const Committee = require('./Committee');
const GalleryVideo = require('./GalleryVideo');
// NEW MODELS
const HeroSlide = require('./HeroSlide');
const SeatMatrix = require('./SeatMatrix');
const GalleryCategory = require('./GalleryCategory');
const GalleryPhoto = require('./GalleryPhoto');
const Approval = require('./Approval');

// Department <-> Doctor
Department.hasMany(Doctor, { foreignKey: 'departmentId', as: 'doctors' });
Doctor.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });

// Doctor <-> Slot
Doctor.hasMany(Slot, { foreignKey: 'doctorId', as: 'slots', constraints: false });
Slot.belongsTo(Doctor, { foreignKey: 'doctorId', as: 'doctor', constraints: false });

// Department <-> Slot
Department.hasMany(Slot, { foreignKey: 'departmentId', as: 'slots', constraints: false });
Slot.belongsTo(Department, { foreignKey: 'departmentId', as: 'department', constraints: false });

// Appointment relations
Department.hasMany(Appointment, { foreignKey: 'departmentId', as: 'appointments' });
Appointment.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });

Doctor.hasMany(Appointment, { foreignKey: 'doctorId', as: 'appointments' });
Appointment.belongsTo(Doctor, { foreignKey: 'doctorId', as: 'doctor' });

Slot.hasMany(Appointment, { foreignKey: 'slotId', as: 'appointments' });
Appointment.belongsTo(Slot, { foreignKey: 'slotId', as: 'slot' });

// GalleryCategory <-> GalleryPhoto
GalleryCategory.hasMany(GalleryPhoto, { foreignKey: 'categoryId', as: 'photos', constraints: false });
GalleryPhoto.belongsTo(GalleryCategory, { foreignKey: 'categoryId', as: 'category', constraints: false });

module.exports = {
    User, Department, Doctor, Faculty, Slot, Appointment, AppSetting,
    Contact, Notification, Notice, Announcement, Event, NewsTicker,
    TimeTable, FeeStructure, Committee, GalleryVideo,
    // New
    HeroSlide, SeatMatrix, GalleryCategory, GalleryPhoto, Approval,
};
