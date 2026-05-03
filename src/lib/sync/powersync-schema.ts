import { column, Schema, Table } from "@powersync/web";

/**
 * PowerSync local SQLite schema.
 *
 * Rules:
 *  - Every column maps 1-to-1 with the Zod schema for that model.
 *  - Dates  → column.text  (ISO-8601 strings)
 *  - Bool   → column.integer  (0 / 1)
 *  - Decimal → column.real
 *  - JSON   → column.text  (serialised with JSON.stringify)
 *  - `id` is auto-provided by PowerSync – never declare it here.
 */
export const POWER_SYNC_SCHEMA = new Schema({
  // ── Patients ──────────────────────────────────────────────────────────────
  patients: new Table(
    {
      clinicId: column.text,
      email: column.text,
      phone: column.text,
      emergencyContactNumber: column.text,
      firstName: column.text,
      lastName: column.text,
      dateOfBirth: column.text,
      ageMonths: column.integer,
      ageDays: column.integer,
      gender: column.text,
      maritalStatus: column.text,
      nutritionalStatus: column.text,
      address: column.text,
      emergencyContactName: column.text,
      relation: column.text,
      allergies: column.text,
      medicalConditions: column.text,
      medicalHistory: column.text,
      image: column.text,
      colorCode: column.text,
      role: column.text,
      status: column.text,
      isActive: column.integer,
      deletedAt: column.text,
      isDeleted: column.integer,
      updatedById: column.text,
      bloodGroup: column.text,
      createdAt: column.text,
      updatedAt: column.text,
      createdById: column.text,
      userId: column.text,
      doctorId: column.text,
      customFields: column.text, // JSON
      metadata: column.text, // JSON
      emergencyContacts: column.text, // JSON
    },
    {
      indexes: {
        clinic: ["clinicId"],
        doctor: ["doctorId"],
        user: ["userId"],
      },
    },
  ),

  // ── Appointments ──────────────────────────────────────────────────────────
  appointments: new Table(
    {
      clinicId: column.text,
      patientId: column.text,
      doctorId: column.text,
      serviceId: column.text,
      doctorSpecialty: column.text,
      appointmentDate: column.text,
      time: column.text,
      appointmentPrice: column.real, // Decimal
      status: column.text,
      type: column.text,
      note: column.text,
      reason: column.text,
      deletedAt: column.text,
      isDeleted: column.integer,
      duration: column.integer,
      notes: column.text,
      createdAt: column.text,
      updatedAt: column.text,
    },
    {
      indexes: {
        patient: ["patientId"],
        clinic: ["clinicId"],
      },
    },
  ),

  // ── Medical Records ───────────────────────────────────────────────────────
  medical_records: new Table(
    {
      clinicId: column.text,
      patientId: column.text,
      doctorId: column.text,
      appointmentId: column.text,
      clinicalNotes: column.text, // JSON
      attachments: column.text, // JSON
      diagnosis: column.text,
      symptoms: column.text,
      treatmentPlan: column.text,
      labRequest: column.text,
      notes: column.text,
      followUpDate: column.text,
      deletedAt: column.text,
      isDeleted: column.integer,
      subjective: column.text,
      objective: column.text,
      assessment: column.text,
      plan: column.text,
      isConfidential: column.integer,
      accessLevel: column.text,
      lastAccessedAt: column.text,
      lastAccessedBy: column.text,
      createdAt: column.text,
      updatedAt: column.text,
    },
    {
      indexes: {
        patient: ["patientId"],
        clinic: ["clinicId"],
      },
    },
  ),

  // ── Vital Signs ───────────────────────────────────────────────────────────
  vital_signs: new Table(
    {
      clinicId: column.text,
      patientId: column.text,
      doctorId: column.text,
      medicalId: column.text,
      reason: column.text,
      encounterId: column.text,
      treatment: column.text,
      diagnosis: column.text,
      followUpDate: column.text,
      recordedAt: column.text,
      bodyTemperature: column.real,
      systolic: column.integer,
      diastolic: column.integer,
      heartRate: column.integer,
      respiratoryRate: column.integer,
      oxygenSaturation: column.integer,
      gender: column.text,
      notes: column.text,
      ageDays: column.integer,
      ageMonths: column.integer,
      createdAt: column.text,
      updatedAt: column.text,
    },
    {
      indexes: {
        patient: ["patientId"],
        clinic: ["clinicId"],
      },
    },
  ),

  // ── Prescriptions ─────────────────────────────────────────────────────────
  prescriptions: new Table(
    {
      clinicId: column.text,
      patientId: column.text,
      medicalRecordId: column.text,
      doctorId: column.text,
      encounterId: column.text,
      medicationName: column.text,
      instructions: column.text,
      issuedDate: column.text,
      endDate: column.text,
      status: column.text,
      createdAt: column.text,
      updatedAt: column.text,
    },
    {
      indexes: {
        patient: ["patientId"],
        clinic: ["clinicId"],
      },
    },
  ),

  // ── Immunizations ─────────────────────────────────────────────────────────
  immunizations: new Table(
    {
      clinicId: column.text,
      patientId: column.text,
      vaccine: column.text,
      date: column.text,
      dose: column.text,
      lotNumber: column.text,
      administeredByStaffId: column.text,
      notes: column.text,
      deletedAt: column.text,
      isDeleted: column.integer,
      status: column.text,
      updatedAt: column.text,
      isOverDue: column.integer,
      daysOverDue: column.integer,
      vaccineScheduleId: column.integer,
      createdAt: column.text,
    },
    {
      indexes: {
        patient: ["patientId"],
        clinic: ["clinicId"],
      },
    },
  ),

  // ── Growth Records ────────────────────────────────────────────────────────
  growth_records: new Table(
    {
      clinicId: column.text,
      patientId: column.text,
      gender: column.text,
      medicalId: column.text,
      vitalSignsId: column.text,
      ageDays: column.integer,
      ageMonths: column.integer,
      ageYears: column.integer,
      percentile: column.real, // Decimal
      zScore: column.real, // Decimal
      headCircumference: column.real, // Decimal
      bmi: column.real, // Decimal
      weightForAgeZ: column.real, // Decimal
      heightForAgeZ: column.real, // Decimal
      bmiForAgeZ: column.real, // Decimal
      hcForAgeZ: column.real, // Decimal
      weight: column.real,
      height: column.real,
      notes: column.text,
      growthStatus: column.text,
      date: column.text,
      recordedAt: column.text,
      classification: column.text,
      deletedAt: column.text,
      measurementType: column.text,
      recordedById: column.text,
      createdAt: column.text,
      updatedAt: column.text,
    },
    {
      indexes: {
        patient: ["patientId"],
        clinic: ["clinicId"],
      },
    },
  ),

  // ── Doctors ───────────────────────────────────────────────────────────────
  doctors: new Table(
    {
      clinicId: column.text,
      email: column.text,
      name: column.text,
      userId: column.text,
      createdById: column.text,
      specialty: column.text,
      licenseNumber: column.text,
      phone: column.text,
      address: column.text,
      department: column.text,
      img: column.text,
      colorCode: column.text,
      availabilityStatus: column.text,
      availableFromWeekDay: column.integer,
      availableToWeekDay: column.integer,
      isActive: column.integer,
      status: column.text,
      availableFromTime: column.text,
      availableToTime: column.text,
      type: column.text,
      appointmentPrice: column.real, // Decimal
      role: column.text,
      deletedAt: column.text,
      isDeleted: column.integer,
      createdAt: column.text,
      updatedAt: column.text,
    },
    {
      indexes: {
        clinic: ["clinicId"],
        user: ["userId"],
      },
    },
  ),

  // ── Services ──────────────────────────────────────────────────────────────
  services: new Table(
    {
      clinicId: column.text,
      serviceName: column.text,
      description: column.text,
      price: column.real, // Decimal
      category: column.text,
      duration: column.integer,
      isAvailable: column.integer,
      status: column.text,
      icon: column.text,
      color: column.text,
      deletedAt: column.text,
      isDeleted: column.integer,
      createdAt: column.text,
      updatedAt: column.text,
    },
    {
      indexes: { clinic: ["clinicId"] },
    },
  ),

  // ── Users ─────────────────────────────────────────────────────────────────
  users: new Table(
    {
      email: column.text,
      name: column.text,
      role: column.text,
      clinicId: column.text,
      banExpires: column.text,
      banned: column.integer,
      banReason: column.text,
      emailVerified: column.integer,
      image: column.text,
      staffId: column.text,
      phone: column.text,
      isAdmin: column.integer,
      createdAt: column.text,
      updatedAt: column.text,
    },
    {
      indexes: { clinic: ["clinicId"] },
    },
  ),

  // ── Audit Logs ────────────────────────────────────────────────────────────
  audit_logs: new Table(
    {
      clinicId: column.text,
      userId: column.text,
      action: column.text,
      details: column.text,
      resource: column.text,
      createdAt: column.text,
    },
    {
      indexes: {
        clinic: ["clinicId"],
        user: ["userId"],
      },
    },
  ),
});

export type PowerSyncTables = typeof POWER_SYNC_SCHEMA.tables;
