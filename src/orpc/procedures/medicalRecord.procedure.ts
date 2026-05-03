// lib/orpc/medical-record-procedures.ts
import { ORPCError } from "@orpc/client";
import z from "zod";

import type { AppDb } from "@/db";
import type { Prisma } from "@/prisma/client";
import {
  CreateDiagnosisSchema,
  CreateMedicalRecordSchema,
  ListDiagnosesSchema,
  ListMedicalRecordsSchema,
  UpdateDiagnosisSchema,
  UpdateMedicalRecordSchema,
  UpdateVitalSignsSchema,
  VitalSignsSchema
} from "@/schemas";

import { adminProcedure, authProcedure, resilientAuthProcedure } from "../init";

// Base procedures
export const medicalRecordProcedure = authProcedure;
export const diagnosisProcedure = authProcedure;
export const vitalSignsProcedure = authProcedure;

// ============================================
// Medical Record Operations
// ============================================

export const createMedicalRecord = medicalRecordProcedure
  .input(CreateMedicalRecordSchema)
  .handler(async ({ context, input }) => {
    const { db, logger, user, clinic } = context;

    logger.info("Creating medical record", {
      patientId: input.patientId,
      appointmentId: input.appointmentId
    });

    // Verify patient exists
    const patient = await db.patient.findFirst({
      where: { id: input.patientId, clinicId: clinic!.id, isDeleted: false }
    });

    if (!patient) {
      throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
    }

    // Verify appointment exists and belongs to patient
    const appointment = await db.appointment.findFirst({
      where: {
        id: input.appointmentId,
        clinicId: clinic!.id,
        patientId: input.patientId,
        isDeleted: false
      }
    });

    if (!appointment) {
      throw new ORPCError("NOT_FOUND", { message: "Appointment not found" });
    }

    // Check if medical record already exists for this appointment
    const existingRecord = await db.medicalRecords.findFirst({
      where: {
        clinicId: clinic!.id,
        patientId: input.patientId,
        appointmentId: input.appointmentId,
        isDeleted: false
      }
    });

    if (existingRecord) {
      throw new ORPCError("CONFLICT", {
        message: "Medical record already exists for this appointment"
      });
    }

    const medicalRecord = await db.medicalRecords.create({
      data: {
        ...input,
        clinicId: clinic!.id,
        createdBy: user?.id,
        lastAccessedBy: user?.id
      },
      include: {
        patient: {
          include: { user: { select: { name: true, email: true } } }
        },
        doctor: { include: { user: { select: { name: true } } } },
        appointment: true
      }
    });

    // Update appointment status
    await db.appointment.update({
      where: { id: input.appointmentId },
      data: { status: "PENDING" }
    });

    // Create audit log
    await db.auditLog.create({
      data: {
        clinicId: clinic?.id ?? "",
        userId: user!.id,
        action: "CREATE",
        model: "MedicalRecords",
        recordId: medicalRecord.id,
        details: `Created medical record for patient ${patient.firstName} ${patient.lastName} (ID: ${patient.id})`,
        level: "INFO"
      }
    });

    logger.info("Medical record created successfully", { recordId: medicalRecord.id });
    return JSON.parse(JSON.stringify(medicalRecord));
  });

export const listMedicalRecords = medicalRecordProcedure
  .input(ListMedicalRecordsSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { patientId, page, pageSize, fromDate, toDate, accessLevel, search } = input;

    logger.debug("Listing medical records", { patientId, page, pageSize });

    // Check if user has access to patient records
    const hasAccess = await checkPatientAccess(db, user!.id, patientId);
    if (!hasAccess && user?.role !== "admin" && user?.role !== "staff") {
      throw new ORPCError("FORBIDDEN", { message: "You don't have access to these records" });
    }

    const where: Prisma.MedicalRecordsWhereInput = {
      clinicId: clinic?.id,
      patientId,
      isDeleted: false
    };

    if (fromDate && toDate) {
      where.createdAt = { gte: fromDate, lte: toDate };
    }

    if (accessLevel) {
      where.accessLevel = accessLevel;
    }

    if (search) {
      where.OR = [
        { diagnosis: { contains: search, mode: "insensitive" } },
        { symptoms: { contains: search, mode: "insensitive" } },
        { treatmentPlan: { contains: search, mode: "insensitive" } }
      ];
    }

    // Restrict sensitive records for non-staff/doctors
    if (user?.role === "patient") {
      where.accessLevel = { not: "RESTRICTED" };
    }

    const [records, total] = await Promise.all([
      db.medicalRecords.findMany({
        where,
        include: {
          doctor: { include: { user: { select: { name: true } } } },
          appointment: true,
          vitalSigns: true,
          prescriptions: {
            include: { prescribedItems: true },
            take: 3
          },
          immunizations: true,
          labTest: true
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: "desc" }
      }),
      db.medicalRecords.count({ where })
    ]);

    return {
      records: JSON.parse(JSON.stringify(records)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    };
  });

export const getMedicalRecordById = medicalRecordProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger, user, userAgent, clinic } = context;
    const { id } = input;

    const record = await db.medicalRecords.findFirst({
      where: { id, clinicId: clinic!.id, isDeleted: false },
      include: {
        patient: {
          include: {
            user: { select: { name: true, email: true, phone: true } },
            guardians: { include: { user: true } }
          }
        },
        doctor: { include: { user: { select: { name: true, email: true } } } },
        appointment: true,
        vitalSigns: true,
        prescriptions: {
          include: {
            prescribedItems: {
              include: { drug: true }
            }
          }
        },
        immunizations: true,
        labTest: { include: { service: true } },
        accessLogs: {
          include: { user: { select: { name: true, email: true } } },
          orderBy: { accessedAt: "desc" },
          take: 10
        },
        encounter: true
      }
    });

    if (!record) {
      throw new ORPCError("NOT_FOUND", { message: "Medical record not found" });
    }

    // Check access permissions
    const hasAccess = await checkRecordAccess(db, user!.id, record);
    if (!hasAccess) {
      throw new ORPCError("FORBIDDEN", { message: "You don't have access to this record" });
    }

    // Record access for audit
    await db.medicalRecordAccess.create({
      data: {
        clinicId: clinic?.id ?? "",
        recordId: record.id,
        userId: user!.id,
        accessType: "VIEW",
        purpose: "Medical record view",
        userAgent: userAgent || "unknown"
      }
    });

    // Update last accessed
    await db.medicalRecords.update({
      where: { id },
      data: {
        lastAccessedAt: new Date(),
        lastAccessedBy: user!.id
      }
    });

    logger.info("Medical record accessed", { recordId: id, userId: user!.id });
    return JSON.parse(JSON.stringify(record));
  });

export const updateMedicalRecord = medicalRecordProcedure
  .input(UpdateMedicalRecordSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id, ...updateData } = input;

    logger.info("Updating medical record", { recordId: id });

    const existing = await db.medicalRecords.findFirst({
      where: { id, clinicId: clinic?.id, isDeleted: false }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Medical record not found" });
    }

    // Check edit permissions
    const canEdit = await checkRecordEditAccess(db, user!.id, existing);
    if (!canEdit) {
      throw new ORPCError("FORBIDDEN", { message: "You don't have permission to edit this record" });
    }

    const updated = await db.medicalRecords.update({
      where: { id },
      data: {
        ...updateData,
        updatedAt: new Date()
      },
      include: {
        patient: { include: { user: { select: { name: true } } } },
        doctor: { include: { user: { select: { name: true } } } }
      }
    });

    // Record edit access
    await db.medicalRecordAccess.create({
      data: {
        clinicId: clinic?.id ?? "",
        recordId: id,
        userId: user!.id,
        accessType: "EDIT",
        purpose: "Medical record update"
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinic?.id ?? "",
        userId: user!.id,
        action: "UPDATE",
        model: "MedicalRecords",
        recordId: id,
        details: "Updated medical record",
        level: "INFO"
      }
    });

    logger.info("Medical record updated", { recordId: id });
    return JSON.parse(JSON.stringify(updated));
  });

export const deleteMedicalRecord = resilientAuthProcedure
  .input(z.object({ id: z.string(), reason: z.string().optional() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id, reason } = input;

    logger.warn("Soft deleting medical record", { recordId: id, reason });

    const existing = await db.medicalRecords.findFirst({
      where: { id, clinicId: clinic?.id, isDeleted: false }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Medical record not found" });
    }

    await db.medicalRecords.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date()
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinic?.id ?? "",
        userId: user!.id,
        action: "DELETE",
        model: "MedicalRecords",
        recordId: id,
        details: `Deleted medical record${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    return { success: true, message: "Medical record deleted successfully" };
  });

export const getPatientSummary = medicalRecordProcedure
  .input(z.object({ patientId: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const { patientId } = input;

    logger.debug("Getting patient summary", { patientId });

    const [recentRecords, activePrescriptions, recentVitals, recentDiagnoses, upcomingAppointments] = await Promise.all(
      [
        db.medicalRecords.findMany({
          where: { patientId, clinicId: clinic!.id, isDeleted: false },
          include: { doctor: { include: { user: { select: { name: true } } } } },
          orderBy: { createdAt: "desc" },
          take: 5
        }),
        db.prescription.findMany({
          where: { patientId, clinicId: clinic!.id, status: "active" },
          include: { prescribedItems: { include: { drug: true } } },
          take: 5
        }),
        db.vitalSigns.findMany({
          where: { patientId, clinicId: clinic!.id },
          orderBy: { recordedAt: "desc" },
          take: 1
        }),
        db.diagnosis.findMany({
          where: { patientId, clinicId: clinic!.id, isDeleted: false },
          include: { doctor: { include: { user: { select: { name: true } } } } },
          orderBy: { date: "desc" },
          take: 5
        }),
        db.appointment.findMany({
          where: {
            patientId,
            clinicId: clinic!.id,
            isDeleted: false,
            status: { in: ["SCHEDULED", "PENDING"] },
            appointmentDate: { gte: new Date() }
          },
          include: { doctor: { include: { user: { select: { name: true } } } } },
          orderBy: { appointmentDate: "asc" },
          take: 5
        })
      ]
    );

    return {
      recentRecords: JSON.parse(JSON.stringify(recentRecords)),
      activePrescriptions: JSON.parse(JSON.stringify(activePrescriptions)),
      recentVitals: recentVitals[0] ? JSON.parse(JSON.stringify(recentVitals[0])) : null,
      recentDiagnoses: JSON.parse(JSON.stringify(recentDiagnoses)),
      upcomingAppointments: JSON.parse(JSON.stringify(upcomingAppointments))
    };
  });

export const getMedicalRecordAccessLogs = adminProcedure
  .input(z.object({ recordId: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db } = context;
    const { recordId } = input;

    const accessLogs = await db.medicalRecordAccess.findMany({
      where: { recordId, clinicId: clinic?.id },
      include: { user: { select: { id: true, name: true, email: true, role: true } } },
      orderBy: { accessedAt: "desc" }
    });

    return JSON.parse(JSON.stringify(accessLogs));
  });

// ============================================
// Vital Signs Operations
// ============================================

export const createVitalSigns = vitalSignsProcedure.input(VitalSignsSchema).handler(async ({ context, input }) => {
  const { clinic, db, logger, user } = context;

  logger.info("Recording vital signs", {
    patientId: input.patientId,
    medicalId: input.medicalId
  });

  // Verify medical record exists
  const medicalRecord = await db.medicalRecords.findFirst({
    where: { id: input.medicalId, clinicId: clinic?.id, isDeleted: false }
  });

  if (!medicalRecord) {
    throw new ORPCError("NOT_FOUND", { message: "Medical record not found" });
  }

  // Check if vital signs already exist for this medical record
  const existing = await db.vitalSigns.findFirst({
    where: { medicalId: input.medicalId, clinicId: clinic?.id }
  });

  if (existing) {
    throw new ORPCError("CONFLICT", {
      message: "Vital signs already recorded for this medical record"
    });
  }

  // Calculate age if not provided
  const patient = await db.patient.findFirst({
    where: { id: input.patientId, clinicId: clinic?.id }
  });

  let ageDays = input.ageDays;
  let ageMonths = input.ageMonths;

  if (patient && (!ageDays || !ageMonths)) {
    const today = new Date();
    ageDays = Math.floor((today.getTime() - patient.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24));
    ageMonths = Math.floor(ageDays / 30.44);
  }

  const vitalSigns = await db.vitalSigns.create({
    data: {
      ...input,
      clinicId: clinic?.id ?? "",
      ageDays,
      ageMonths
    },
    include: {
      patient: { include: { user: { select: { name: true } } } },
      medical: true
    }
  });

  // Update medical record with vital signs reference
  await db.medicalRecords.update({
    where: { id: input.medicalId },
    data: { vitalSigns: { connect: { id: vitalSigns.id } } }
  });

  await db.auditLog.create({
    data: {
      clinicId: clinic?.id ?? "",
      userId: user!.id,
      action: "CREATE",
      model: "VitalSigns",
      recordId: vitalSigns.id,
      details: "Recorded vital signs for patient",
      level: "INFO"
    }
  });

  logger.info("Vital signs recorded successfully", { vitalSignsId: vitalSigns.id });
  return JSON.parse(JSON.stringify(vitalSigns));
});

export const updateVitalSigns = vitalSignsProcedure
  .input(UpdateVitalSignsSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id, ...updateData } = input;

    logger.info("Updating vital signs", { vitalSignsId: id });

    const existing = await db.vitalSigns.findFirst({
      where: { id, clinicId: clinic?.id ?? "" }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Vital signs not found" });
    }

    const updated = await db.vitalSigns.update({
      where: { id },
      data: updateData
    });

    await db.auditLog.create({
      data: {
        clinicId: clinic!.id,
        userId: user!.id,
        action: "UPDATE",
        model: "VitalSigns",
        recordId: id,
        details: "Updated vital signs",
        level: "INFO"
      }
    });

    logger.info("Vital signs updated", { vitalSignsId: id });
    return JSON.parse(JSON.stringify(updated));
  });

export const getVitalSignsByPatient = vitalSignsProcedure
  .input(
    z.object({
      patientId: z.string(),
      limit: z.number().int().min(1).max(100).default(20)
    })
  )
  .handler(async ({ context, input }) => {
    const { clinic, db } = context;
    const { patientId, limit } = input;

    const vitalSigns = await db.vitalSigns.findMany({
      where: { patientId, clinicId: clinic!.id },
      include: {
        medical: { select: { id: true, createdAt: true } },
        encounter: true
      },
      orderBy: { recordedAt: "desc" },
      take: limit
    });

    return JSON.parse(JSON.stringify(vitalSigns));
  });

// ============================================
// Diagnosis Operations
// ============================================

export const createDiagnosis = diagnosisProcedure.input(CreateDiagnosisSchema).handler(async ({ context, input }) => {
  const { clinic, db, logger, user } = context;

  logger.info("Creating diagnosis", {
    patientId: input.patientId,
    doctorId: input.doctorId
  });

  // Verify medical record exists
  const medicalRecord = await db.medicalRecords.findFirst({
    where: { id: input.medicalId, clinicId: clinic!.id, isDeleted: false }
  });

  if (!medicalRecord) {
    throw new ORPCError("NOT_FOUND", { message: "Medical record not found" });
  }

  const diagnosis = await db.diagnosis.create({
    data: {
      ...input,
      clinicId: clinic!.id,
      medicalId: input.medicalId
    },
    include: {
      patient: { include: { user: { select: { name: true } } } },
      doctor: { include: { user: { select: { name: true } } } },
      appointment: true,
      medical: true
    }
  });

  // Update medical record with diagnosis reference
  await db.medicalRecords.update({
    where: { id: input.medicalId },
    data: { encounter: { connect: { id: diagnosis.id } } }
  });

  await db.auditLog.create({
    data: {
      clinicId: clinic!.id,
      userId: user!.id,
      action: "CREATE",
      model: "Diagnosis",
      recordId: diagnosis.id,
      details: `Created diagnosis: ${input.diagnosis}`,
      level: "INFO"
    }
  });

  logger.info("Diagnosis created successfully", { diagnosisId: diagnosis.id });
  return JSON.parse(JSON.stringify(diagnosis));
});

export const listDiagnoses = diagnosisProcedure.input(ListDiagnosesSchema).handler(async ({ context, input }) => {
  const { clinic, db, logger } = context;
  const { patientId, doctorId, page, pageSize, fromDate, toDate, status, typeOfEncounter } = input;

  logger.debug("Listing diagnoses", { patientId, doctorId, page, pageSize });

  const where: Prisma.DiagnosisWhereInput = {
    clinicId: clinic!.id,
    isDeleted: false
  };

  if (patientId) where.patientId = patientId;
  if (doctorId) where.doctorId = doctorId;
  if (fromDate && toDate) where.date = { gte: fromDate, lte: toDate };
  if (status) where.status = status;
  if (typeOfEncounter) where.typeOfEncounter = typeOfEncounter;

  const [diagnoses, total] = await Promise.all([
    db.diagnosis.findMany({
      where,
      include: {
        patient: { include: { user: { select: { name: true } } } },
        doctor: { include: { user: { select: { name: true } } } },
        appointment: true,
        medical: true,
        vitalSigns: true,
        prescriptions: {
          include: { prescribedItems: true },
          take: 3
        }
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { date: "desc" }
    }),
    db.diagnosis.count({ where })
  ]);

  return {
    diagnoses: JSON.parse(JSON.stringify(diagnoses)),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    }
  };
});

export const getDiagnosisById = diagnosisProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db } = context;
    const { id } = input;

    const diagnosis = await db.diagnosis.findFirst({
      where: { id, clinicId: clinic!.id, isDeleted: false },
      include: {
        patient: { include: { user: { select: { name: true, email: true } } } },
        doctor: { include: { user: { select: { name: true, email: true } } } },
        appointment: true,
        medical: {
          include: {
            vitalSigns: true,
            prescriptions: true,
            immunizations: true
          }
        },
        vitalSigns: true,
        prescriptions: {
          include: {
            prescribedItems: { include: { drug: true } }
          }
        }
      }
    });

    if (!diagnosis) {
      throw new ORPCError("NOT_FOUND", { message: "Diagnosis not found" });
    }

    return JSON.parse(JSON.stringify(diagnosis));
  });

export const updateDiagnosis = diagnosisProcedure.input(UpdateDiagnosisSchema).handler(async ({ context, input }) => {
  const { clinic, db, logger, user } = context;
  const { id, ...updateData } = input;

  logger.info("Updating diagnosis", { diagnosisId: id });

  const existing = await db.diagnosis.findFirst({
    where: { id, clinicId: clinic!.id, isDeleted: false }
  });

  if (!existing) {
    throw new ORPCError("NOT_FOUND", { message: "Diagnosis not found" });
  }

  const updated = await db.diagnosis.update({
    where: { id },
    data: updateData,
    include: {
      patient: { include: { user: { select: { name: true } } } },
      doctor: { include: { user: { select: { name: true } } } }
    }
  });

  await db.auditLog.create({
    data: {
      clinicId: clinic!.id,
      userId: user!.id,
      action: "UPDATE",
      model: "Diagnosis",
      recordId: id,
      details: "Updated diagnosis",
      level: "INFO"
    }
  });

  logger.info("Diagnosis updated", { diagnosisId: id });
  return JSON.parse(JSON.stringify(updated));
});

export const deleteDiagnosis = resilientAuthProcedure
  .input(z.object({ id: z.string(), reason: z.string().optional() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id, reason } = input;

    logger.warn("Soft deleting diagnosis", { diagnosisId: id, reason });

    const existing = await db.diagnosis.findFirst({
      where: { id, clinicId: clinic!.id, isDeleted: false }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Diagnosis not found" });
    }

    await db.diagnosis.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date()
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinic!.id,
        userId: user!.id,
        action: "DELETE",
        model: "Diagnosis",
        recordId: id,
        details: `Deleted diagnosis${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    return { success: true, message: "Diagnosis deleted successfully" };
  });

// ============================================
// Helper Functions
// ============================================

async function checkPatientAccess(db: AppDb, userId: string, patientId: string): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      patient: true,
      doctor: true,
      clinicMembers: true
    }
  });

  if (!user) return false;

  // Admin and staff have access
  if (user.role === "admin" || user.role === "staff") return true;

  // Doctor has access to their patients
  if (user.role === "doctor" && user.doctor) {
    const patient = await db.patient.findFirst({
      where: { id: patientId, doctorId: user.doctor.id }
    });
    return !!patient;
  }

  // Patient has access to their own records
  if (user.role === "patient" && user.patient) {
    return user.patient.id === patientId;
  }

  // Check patient access grants
  const access = await db.patientAccess.findFirst({
    where: { userId, patientId }
  });

  return !!access;
}

async function checkRecordAccess(
  db: AppDb,
  userId: string,
  record: { doctorId?: string | null; patientId?: string; accessLevel?: string | null }
): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { patient: true, doctor: true }
  });

  if (!user) return false;

  // Admin and staff have full access
  if (user.role === "admin" || user.role === "staff") return true;

  // Doctors have access to their own records
  if (user.role === "doctor" && user.doctor) {
    return record.doctorId === user.doctor.id;
  }

  // Patients have access to their own records (with restrictions)
  if (user.role === "patient" && user.patient) {
    if (record.accessLevel === "RESTRICTED") return false;
    return record.patientId === user.patient.id;
  }

  return false;
}

async function checkRecordEditAccess(
  db: AppDb,
  userId: string,
  record: { doctorId?: string | null; patientId?: string; accessLevel?: string | null }
): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { doctor: true }
  });

  if (!user) return false;

  // Admin and staff can edit
  if (user.role === "admin" || user.role === "staff") return true;

  // Doctors can edit their own records
  if (user.role === "doctor" && user.doctor) {
    return record.doctorId === user.doctor.id;
  }

  return false;
}
