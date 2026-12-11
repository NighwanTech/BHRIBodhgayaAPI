const { DataTypes } = require('sequelize');

let schemaReady = false;
let schemaPromise = null;

const isDuplicateColumnOrKeyError = (err) => {
    const code = err?.original?.code || err?.parent?.code || err?.code;
    const errno = err?.original?.errno || err?.parent?.errno || err?.errno;
    return code === 'ER_DUP_FIELDNAME' || code === 'ER_DUP_KEYNAME' || errno === 1060 || errno === 1061;
};

const safeAddColumn = async (queryInterface, table, column, definition) => {
    try {
        await queryInterface.addColumn(table, column, definition);
        console.log(`Schema sync: added ${table}.${column}`);
    } catch (err) {
        if (!isDuplicateColumnOrKeyError(err)) throw err;
    }
};

const ensureIndex = async (sequelize, tableName, indexName, columnsSql) => {
    const [rows] = await sequelize.query(
        `SHOW INDEX FROM \`${tableName}\` WHERE Key_name = :indexName`,
        { replacements: { indexName } }
    );
    if (!rows || rows.length === 0) {
        try {
            await sequelize.query(`CREATE INDEX \`${indexName}\` ON \`${tableName}\` (${columnsSql})`);
            console.log(`Schema sync: created index ${indexName} on ${tableName}`);
        } catch (err) {
            if (!isDuplicateColumnOrKeyError(err)) throw err;
        }
    }
};

const ensureSlotSchema = async (sequelize) => {
    const queryInterface = sequelize.getQueryInterface();

    let slotCols;
    try {
        slotCols = await queryInterface.describeTable('slots');
    } catch {
        return;
    }

    if (!slotCols.capacity) {
        await safeAddColumn(queryInterface, 'slots', 'capacity', {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 1,
        });
    }

    if (!slotCols.bookedCount) {
        await safeAddColumn(queryInterface, 'slots', 'bookedCount', {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
        });
    }

    if (!slotCols.createdBy) {
        await safeAddColumn(queryInterface, 'slots', 'createdBy', {
            type: DataTypes.INTEGER,
            allowNull: true,
        });
    }

    if (!slotCols.blockedReason) {
        await safeAddColumn(queryInterface, 'slots', 'blockedReason', {
            type: DataTypes.STRING(255),
            allowNull: true,
        });
    }

    // Backfill legacy or null rows safely
    await sequelize.query(
        `UPDATE \`slots\` SET capacity = 1 WHERE capacity IS NULL OR capacity < 1`
    );
    await sequelize.query(
        `UPDATE \`slots\` SET bookedCount = 0 WHERE bookedCount IS NULL OR bookedCount < 0`
    );
    await sequelize.query(
        `UPDATE \`slots\` SET bookedCount = 1 WHERE isBooked = 1 AND bookedCount = 0`
    );

    await ensureIndex(sequelize, 'slots', 'idx_slots_dept_date_time', '`departmentId`, `date`, `startTime`');
    await ensureIndex(sequelize, 'slots', 'idx_slots_doc_date_time', '`doctorId`, `date`, `startTime`');
    await ensureIndex(sequelize, 'slots', 'idx_slots_date_status', '`date`, `isBlocked`, `isBooked`');

    try {
        await ensureIndex(sequelize, 'appointments', 'idx_appt_dept_date_status', '`departmentId`, `date`, `status`');
        await ensureIndex(sequelize, 'appointments', 'idx_appt_slot_status', '`slotId`, `status`');
    } catch (err) {
        console.warn('Appointments index check skipped:', err.message);
    }

    schemaReady = true;
};

const ensureSchemaOnce = async (sequelize) => {
    if (schemaReady) return;
    if (!schemaPromise) {
        schemaPromise = ensureSlotSchema(sequelize).catch((err) => {
            schemaPromise = null;
            throw err;
        });
    }
    return schemaPromise;
};

module.exports = { ensureSlotSchema, ensureSchemaOnce };
