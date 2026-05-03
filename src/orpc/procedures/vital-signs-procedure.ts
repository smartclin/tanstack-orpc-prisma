// lib/orpc/vital-signs-procedures.ts
import { ORPCError } from "@orpc/client";
import { startOfDay, subDays } from "date-fns";
import { z } from "zod";

import type { AppDb } from "@/db";
import type { Prisma } from "@/prisma/client";

import { UpdateVitalSignsSchema } from "../../schemas/medicalRecords";
import { CreateVitalSignsSchema, ListVitalSignsSchema, VitalSignsTrendSchema } from "../../schemas/vital-signs";
import { adminProcedure, authProcedure, resilientAuthProcedure } from "../init";

// ============================================
// Schemas
// ============================================

// ============================================
// Vital Signs Procedures
// ============================================

export const vitalSignsProcedure = authProcedure;

export const createVitalSigns = vitalSignsProcedure
  .input(CreateVitalSignsSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const clinicId = clinic?.id;

    if (!clinicId) {
      throw new ORPCError("BAD_REQUEST", { message: "Clinic context missing" });
    }

    logger.info("Recording vital signs", {
      patientId: input.patientId,
      medicalId: input.medicalId
    });

    // Verify medical record exists
    const medicalRecord = await db.medicalRecords.findFirst({
      where: {
        id: input.medicalId,
        clinicId,
        isDeleted: false
      }
    });

    if (!medicalRecord) {
      throw new ORPCError("NOT_FOUND", { message: "Medical record not found" });
    }

    // Verify patient exists
    const patient = await db.patient.findFirst({
      where: {
        id: input.patientId,
        clinicId,
        isDeleted: false
      }
    });

    if (!patient) {
      throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
    }

    // Check if vital signs already exist for this medical record
    const existing = await db.vitalSigns.findFirst({
      where: { medicalId: input.medicalId, clinicId }
    });

    if (existing) {
      throw new ORPCError("CONFLICT", {
        message: "Vital signs already recorded for this medical record"
      });
    }

    // Calculate age if not provided
    const today = new Date();
    const ageDays = Math.floor((today.getTime() - patient.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24));
    const ageMonths = Math.floor(ageDays / 30.44);

    const vitalSigns = await db.vitalSigns.create({
      data: {
        ...input,
        clinicId,
        ageDays,
        ageMonths,
        recordedAt: input.recordedAt
      },
      include: {
        patient: {
          include: { user: { select: { name: true, email: true } } }
        },
        medical: true,
        encounter: true
      }
    });

    // Update medical record with vital signs reference
    await db.medicalRecords.update({
      where: { id: input.medicalId },
      data: { vitalSigns: { connect: { id: vitalSigns.id } } }
    });

    // Create audit log
    await db.auditLog.create({
      data: {
        clinicId,
        userId: user!.id,
        action: "CREATE",
        model: "VitalSigns",
        recordId: vitalSigns.id,
        details: `Recorded vital signs for patient ${patient.firstName} ${patient.lastName}`,
        level: "INFO"
      }
    });

    logger.info("Vital signs recorded successfully", { vitalSignsId: vitalSigns.id });
    return JSON.parse(JSON.stringify(vitalSigns));
  });

export const getPatientHistory = vitalSignsProcedure
  .input(z.object({ patientId: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db } = context;
    const { patientId } = input;
    const clinicId = clinic?.id;

    const [history, chartData] = await Promise.all([
      db.vitalSigns.findMany({
        where: { patientId, clinicId },
        include: {
          medical: { select: { id: true, createdAt: true } },
          encounter: { select: { id: true, diagnosis: true } }
        },
        orderBy: { recordedAt: "desc" }
      }),
      db.vitalSigns.findMany({
        where: { patientId, clinicId },
        orderBy: { recordedAt: "asc" },
        take: 50
      })
    ]);

    return { history: JSON.parse(JSON.stringify(history)), chartData: JSON.parse(JSON.stringify(chartData)) };
  });

export const updateVitalSigns = vitalSignsProcedure
  .input(UpdateVitalSignsSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id, ...updateData } = input;
    const clinicId = clinic?.id;

    logger.info("Updating vital signs", { vitalSignsId: id });

    const existing = await db.vitalSigns.findFirst({
      where: { id, clinicId }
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
        clinicId: clinicId!,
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

export const getVitalSignsById = vitalSignsProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const { id } = input;
    const clinicId = clinic?.id;

    const vitalSigns = await db.vitalSigns.findFirst({
      where: { id, clinicId },
      include: {
        patient: {
          include: {
            user: { select: { name: true, email: true, phone: true } }
          }
        },
        medical: {
          include: {
            doctor: { include: { user: { select: { name: true } } } },
            prescriptions: { take: 3 }
          }
        },
        encounter: true,
        measurements: true
      }
    });

    if (!vitalSigns) {
      throw new ORPCError("NOT_FOUND", { message: "Vital signs not found" });
    }

    logger.debug("Retrieved vital signs", { vitalSignsId: id });
    return JSON.parse(JSON.stringify(vitalSigns));
  });

export const listVitalSignsByPatient = vitalSignsProcedure
  .input(ListVitalSignsSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { patientId, page, pageSize, fromDate, toDate, encounterId } = input;
    const clinicId = clinic?.id;

    logger.debug("Listing vital signs", { patientId, page, pageSize });

    // Check access permissions
    const hasAccess = await checkVitalSignsAccess(db, user!.id, patientId);
    if (!hasAccess && user?.role !== "admin" && user?.role !== "staff") {
      throw new ORPCError("FORBIDDEN", { message: "You don't have access to this patient's vital signs" });
    }

    const where: Prisma.VitalSignsWhereInput = {
      clinicId,
      patientId
    };

    if (fromDate && toDate) {
      where.recordedAt = { gte: fromDate, lte: toDate };
    }

    if (encounterId) {
      where.encounterId = encounterId;
    }

    const [vitalSigns, total] = await Promise.all([
      db.vitalSigns.findMany({
        where,
        include: {
          medical: { select: { id: true, createdAt: true } },
          encounter: { select: { id: true, diagnosis: true } },
          measurements: true
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { recordedAt: "desc" }
      }),
      db.vitalSigns.count({ where })
    ]);

    return {
      vitalSigns: JSON.parse(JSON.stringify(vitalSigns)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    };
  });

export const getLatestVitalSigns = vitalSignsProcedure
  .input(z.object({ patientId: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db } = context;
    const { patientId } = input;
    const clinicId = clinic?.id;

    const vitalSigns = await db.vitalSigns.findFirst({
      where: { clinicId, patientId },
      include: {
        measurements: true
      },
      orderBy: { recordedAt: "desc" }
    });

    return vitalSigns ? JSON.parse(JSON.stringify(vitalSigns)) : null;
  });

export const getVitalSignsTrend = vitalSignsProcedure
  .input(VitalSignsTrendSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const { patientId, days, metrics } = input;
    const clinicId = clinic?.id;
    const startDate = startOfDay(subDays(new Date(), days));

    logger.debug("Getting vital signs trend", { patientId, days, metrics });

    const vitalSigns = await db.vitalSigns.findMany({
      where: {
        clinicId,
        patientId,
        recordedAt: { gte: startDate }
      },
      orderBy: { recordedAt: "asc" }
    });

    const trend: {
      dates: string[];
      temperature: Array<{ value: number; date: string }>;
      bloodPressure: Array<{ systolic: number; diastolic: number; date: string }>;
      heartRate: Array<{ value: number; date: string }>;
      oxygen: Array<{ value: number; date: string }>;
    } = {
      dates: [],
      temperature: [],
      bloodPressure: [],
      heartRate: [],
      oxygen: []
    };

    vitalSigns.forEach(vs => {
      const date = vs.recordedAt.toISOString();
      trend.dates.push(date);

      if (metrics.includes("temperature") && vs.bodyTemperature) {
        trend.temperature.push({ value: vs.bodyTemperature, date });
      }

      if (metrics.includes("bloodPressure") && vs.systolic && vs.diastolic) {
        trend.bloodPressure.push({ systolic: vs.systolic, diastolic: vs.diastolic, date });
      }

      if (metrics.includes("heartRate") && vs.heartRate) {
        trend.heartRate.push({ value: vs.heartRate, date });
      }

      if (metrics.includes("oxygen") && vs.oxygenSaturation) {
        trend.oxygen.push({ value: vs.oxygenSaturation, date });
      }
    });

    // Calculate summary statistics
    const summary = {
      temperature: calculateSummary(trend.temperature.map(t => t.value)),
      heartRate: calculateSummary(trend.heartRate.map(h => h.value)),
      oxygenSaturation: calculateSummary(trend.oxygen.map(o => o.value))
    };

    return {
      patientId,
      period: { days, startDate, endDate: new Date() },
      trend,
      summary,
      totalReadings: vitalSigns.length
    };
  });

export const deleteVitalSigns = resilientAuthProcedure
  .input(z.object({ id: z.string(), reason: z.string().optional() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id, reason } = input;
    const clinicId = clinic?.id;

    logger.warn("Deleting vital signs", { vitalSignsId: id, reason });

    const existing = await db.vitalSigns.findFirst({
      where: { id, clinicId },
      include: { patient: { include: { user: true } } }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Vital signs not found" });
    }

    await db.vitalSigns.delete({ where: { id } });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "DELETE",
        model: "VitalSigns",
        recordId: id,
        details: `Deleted vital signs record${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    return { success: true, message: "Vital signs deleted successfully" };
  });

// ============================================
// Diagnosis Procedures (Enhanced)
// ============================================

const CreateDiagnosisFullSchema = z.object({
  patientId: z.string(),
  doctorId: z.string(),
  appointmentId: z.string().optional(),
  medicalId: z.string(),
  date: z.coerce.date().default(() => new Date()),
  type: z.string().optional(),
  diagnosis: z.string(),
  treatment: z.string().optional(),
  notes: z.string().optional(),
  symptoms: z.string().optional(),
  prescribedMedications: z.string().optional(),
  followUpPlan: z.string().optional(),
  status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]).default("PENDING"),
  typeOfEncounter: z
    .enum(["CONSULTATION", "VACCINATION", "SCREENING", "FOLLOW_UP", "NUTRITION", "NEWBORN", "LACTATION", "OTHER"])
    .default("CONSULTATION")
});

const UpdateDiagnosisFullSchema = CreateDiagnosisFullSchema.partial().extend({
  id: z.string()
});

const ListDiagnosesFullSchema = z.object({
  patientId: z.string().optional(),
  doctorId: z.string().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]).optional(),
  typeOfEncounter: z
    .enum(["CONSULTATION", "VACCINATION", "SCREENING", "FOLLOW_UP", "NUTRITION", "NEWBORN", "LACTATION", "OTHER"])
    .optional(),
  search: z.string().optional()
});

export const diagnosisProcedure = authProcedure;

export const createDiagnosis = diagnosisProcedure
  .input(CreateDiagnosisFullSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const clinicId = clinic?.id;

    if (!clinicId) {
      throw new ORPCError("BAD_REQUEST", { message: "Clinic context missing" });
    }

    logger.info("Creating diagnosis", {
      patientId: input.patientId,
      doctorId: input.doctorId,
      diagnosis: input.diagnosis
    });

    // Verify medical record exists
    const medicalRecord = await db.medicalRecords.findFirst({
      where: { id: input.medicalId, clinicId, isDeleted: false }
    });

    if (!medicalRecord) {
      throw new ORPCError("NOT_FOUND", { message: "Medical record not found" });
    }

    // Verify patient exists
    const patient = await db.patient.findFirst({
      where: { id: input.patientId, clinicId, isDeleted: false }
    });

    if (!patient) {
      throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
    }

    // Verify doctor exists
    const doctor = await db.doctor.findFirst({
      where: { id: input.doctorId, clinicId, isDeleted: false }
    });

    if (!doctor) {
      throw new ORPCError("NOT_FOUND", { message: "Doctor not found" });
    }

    // Check if diagnosis already exists for this medical record
    const existing = await db.diagnosis.findFirst({
      where: { medicalId: input.medicalId, clinicId, isDeleted: false }
    });

    if (existing) {
      throw new ORPCError("CONFLICT", {
        message: "Diagnosis already exists for this medical record"
      });
    }

    const diagnosis = await db.diagnosis.create({
      data: {
        ...input,
        clinicId
      },
      include: {
        patient: {
          include: { user: { select: { name: true, email: true } } }
        },
        doctor: {
          include: { user: { select: { name: true, email: true } } }
        },
        appointment: true,
        medical: true,
        vitalSigns: true
      }
    });

    // Update medical record with diagnosis reference
    await db.medicalRecords.update({
      where: { id: input.medicalId },
      data: { encounter: { connect: { id: diagnosis.id } } }
    });

    // Update appointment status if appointment exists
    if (input.appointmentId) {
      await db.appointment.update({
        where: { id: input.appointmentId },
        data: { status: "COMPLETED" }
      });
    }

    // Create audit log
    await db.auditLog.create({
      data: {
        clinicId,
        userId: user!.id,
        action: "CREATE",
        model: "Diagnosis",
        recordId: diagnosis.id,
        details: `Created diagnosis: ${input.diagnosis} for patient ${patient.firstName} ${patient.lastName}`,
        level: "INFO"
      }
    });

    logger.info("Diagnosis created successfully", { diagnosisId: diagnosis.id });
    return JSON.parse(JSON.stringify(diagnosis));
  });

export const updateDiagnosis = diagnosisProcedure
  .input(UpdateDiagnosisFullSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id, ...updateData } = input;
    const clinicId = clinic?.id;

    logger.info("Updating diagnosis", { diagnosisId: id });

    const existing = await db.diagnosis.findFirst({
      where: { id, clinicId, isDeleted: false }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Diagnosis not found" });
    }

    const updated = await db.diagnosis.update({
      where: { id },
      data: {
        ...updateData,
        updatedAt: new Date()
      },
      include: {
        patient: { include: { user: { select: { name: true } } } },
        doctor: { include: { user: { select: { name: true } } } },
        medical: true
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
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

export const getDiagnosisById = diagnosisProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const { id } = input;
    const clinicId = clinic?.id;

    const diagnosis = await db.diagnosis.findFirst({
      where: { id, clinicId, isDeleted: false },
      include: {
        patient: {
          include: {
            user: { select: { name: true, email: true, phone: true } }
          }
        },
        doctor: {
          include: { user: { select: { name: true, email: true } } }
        },
        appointment: true,
        medical: {
          include: {
            vitalSigns: true,
            prescriptions: {
              include: { prescribedItems: true },
              take: 5
            },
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

    logger.debug("Retrieved diagnosis", { diagnosisId: id });
    return JSON.parse(JSON.stringify(diagnosis));
  });

export const listDiagnoses = diagnosisProcedure.input(ListDiagnosesFullSchema).handler(async ({ context, input }) => {
  const { clinic, db, logger, user } = context;
  const { patientId, doctorId, page, pageSize, fromDate, toDate, status, typeOfEncounter, search } = input;
  const clinicId = clinic?.id;

  logger.debug("Listing diagnoses", { patientId, doctorId, page, pageSize });

  const where: Prisma.DiagnosisWhereInput = {
    clinicId,
    isDeleted: false
  };

  if (patientId) where.patientId = patientId;
  if (doctorId) where.doctorId = doctorId;
  if (fromDate && toDate) where.date = { gte: fromDate, lte: toDate };
  if (status) where.status = status;
  if (typeOfEncounter) where.typeOfEncounter = typeOfEncounter;

  if (search) {
    where.OR = [
      { diagnosis: { contains: search, mode: "insensitive" } },
      { treatment: { contains: search, mode: "insensitive" } },
      { symptoms: { contains: search, mode: "insensitive" } }
    ];
  }

  // Role-based filtering
  if (user?.role === "patient") {
    const patient = await db.patient.findFirst({ where: { userId: user.id } });
    if (patient) {
      where.patientId = patient.id;
    }
  } else if (user?.role === "doctor") {
    const doctor = await db.doctor.findFirst({ where: { userId: user.id } });
    if (doctor) {
      where.doctorId = doctor.id;
    }
  }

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

export const deleteDiagnosis = resilientAuthProcedure
  .input(z.object({ id: z.string(), reason: z.string().optional() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id, reason } = input;
    const clinicId = clinic?.id;

    logger.warn("Soft deleting diagnosis", { diagnosisId: id, reason });

    const existing = await db.diagnosis.findFirst({
      where: { id, clinicId, isDeleted: false }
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
        clinicId: clinicId!,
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

export const getDiagnosisStatistics = adminProcedure
  .input(
    z.object({
      startDate: z.coerce.date(),
      endDate: z.coerce.date(),
      groupBy: z.enum(["doctor", "type", "status"]).default("doctor")
    })
  )
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const { startDate, endDate, groupBy } = input;
    const clinicId = clinic?.id;

    logger.info("Generating diagnosis statistics", { startDate, endDate, groupBy });

    const where = {
      clinicId,
      isDeleted: false,
      date: { gte: startDate, lte: endDate }
    };

    const [totalDiagnoses, byType, byStatus, byDoctor] = await Promise.all([
      db.diagnosis.count({ where }),
      db.diagnosis.groupBy({
        by: ["typeOfEncounter"],
        where,
        _count: true
      }),
      db.diagnosis.groupBy({
        by: ["status"],
        where,
        _count: true
      }),
      db.diagnosis.groupBy({
        by: ["doctorId"],
        where,
        _count: true,
        orderBy: { _count: { doctorId: "desc" } },
        take: 10
      })
    ]);

    // Get doctor names for the top doctors
    const doctorIds = byDoctor.map(d => d.doctorId);
    const doctors = await db.doctor.findMany({
      where: { id: { in: doctorIds } },
      include: { user: { select: { name: true } } }
    });
    const doctorMap = new Map(doctors.map(d => [d.id, d.user?.name || d.name]));

    const statistics = {
      period: { startDate, endDate },
      total: totalDiagnoses,
      distribution: {
        byType: byType.map(t => ({ type: t.typeOfEncounter, count: t._count })),
        byStatus: byStatus.map(s => ({ status: s.status, count: s._count }))
      },
      topDoctors: byDoctor.map(d => ({
        doctorId: d.doctorId,
        doctorName: doctorMap.get(d.doctorId) || "Unknown",
        count: d._count
      }))
    };

    logger.info("Diagnosis statistics generated", statistics);
    return statistics;
  });

// ============================================
// Measurement Procedures
// ============================================

const CreateMeasurementSchema = z.object({
  patientId: z.string(),
  visitId: z.string(),
  date: z.coerce.date().default(() => new Date()),
  weight: z.number().positive(),
  height: z.number().positive(),
  headCirc: z.number().positive().optional(),
  notes: z.string().optional()
});

const UpdateMeasurementSchema = CreateMeasurementSchema.partial().extend({
  id: z.string()
});

const ListMeasurementsSchema = z.object({
  patientId: z.string(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional()
});

export const measurementProcedure = authProcedure;

export const createMeasurement = measurementProcedure
  .input(CreateMeasurementSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const clinicId = clinic?.id;

    if (!clinicId) {
      throw new ORPCError("BAD_REQUEST", { message: "Clinic context missing" });
    }

    logger.info("Creating measurement", {
      patientId: input.patientId,
      weight: input.weight,
      height: input.height
    });

    // Verify patient exists
    const patient = await db.patient.findFirst({
      where: { id: input.patientId, clinicId, isDeleted: false }
    });

    if (!patient) {
      throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
    }

    // Verify visit (vital signs) exists
    const visit = await db.vitalSigns.findFirst({
      where: { id: input.visitId, clinicId }
    });

    if (!visit) {
      throw new ORPCError("NOT_FOUND", { message: "Visit not found" });
    }

    const measurement = await db.measurement.create({
      data: input,
      include: {
        patient: {
          include: { user: { select: { name: true } } }
        },
        visit: true,
        assessments: true
      }
    });

    // Calculate BMI and create growth assessment
    const heightInMeters = input.height / 100;
    const bmi = input.weight / (heightInMeters * heightInMeters);
    const ageInMonths =
      patient.ageMonths || Math.floor((Date.now() - patient.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24 * 30.44));

    let status = "normal";
    if (bmi < 18.5) status = "underweight";
    else if (bmi >= 25 && bmi < 30) status = "overweight";
    else if (bmi >= 30) status = "obese";

    await db.growthAssessment.create({
      data: {
        patientId: input.patientId,
        measurementId: measurement.id,
        date: input.date,
        ageInMonths,
        gender: patient.gender,
        weightZScore: calculateZScore(input.weight, ageInMonths, patient.gender, "weight"),
        heightZScore: calculateZScore(input.height, ageInMonths, patient.gender, "height"),
        status,
        egyptianChart: "WHO_2024",
        notes: input.notes
      }
    });

    await db.auditLog.create({
      data: {
        clinicId,
        userId: user!.id,
        action: "CREATE",
        model: "Measurement",
        recordId: measurement.id,
        details: `Created measurement for patient ${patient.firstName} ${patient.lastName}`,
        level: "INFO"
      }
    });

    logger.info("Measurement created successfully", { measurementId: measurement.id });
    return JSON.parse(JSON.stringify(measurement));
  });

export const updateMeasurement = measurementProcedure
  .input(UpdateMeasurementSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id, ...updateData } = input;
    const clinicId = clinic?.id;

    logger.info("Updating measurement", { measurementId: id });

    const existing = await db.measurement.findFirst({
      where: { id, clinicId },
      include: { patient: true }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Measurement not found" });
    }

    const updated = await db.measurement.update({
      where: { id },
      data: updateData,
      include: {
        patient: true,
        visit: true,
        assessments: true
      }
    });

    // Update growth assessment if weight or height changed
    if (updateData.weight !== undefined || updateData.height !== undefined) {
      const weight = updateData.weight ?? existing.weight;
      const height = updateData.height ?? existing.height;
      const heightInMeters = height / 100;
      const bmi = weight / (heightInMeters * heightInMeters);
      const ageInMonths =
        existing.patient.ageMonths ||
        Math.floor((Date.now() - existing.patient.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24 * 30.44));

      let status = "normal";
      if (bmi < 18.5) status = "underweight";
      else if (bmi >= 25 && bmi < 30) status = "overweight";
      else if (bmi >= 30) status = "obese";

      await db.growthAssessment.updateMany({
        where: { measurementId: id },
        data: {
          weightZScore: calculateZScore(weight, ageInMonths, existing.patient.gender, "weight"),
          heightZScore: calculateZScore(height, ageInMonths, existing.patient.gender, "height"),
          status
        }
      });
    }

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "UPDATE",
        model: "Measurement",
        recordId: id,
        details: "Updated measurement",
        level: "INFO"
      }
    });

    logger.info("Measurement updated", { measurementId: id });
    return JSON.parse(JSON.stringify(updated));
  });

export const getMeasurementById = measurementProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db } = context;
    const { id } = input;
    const clinicId = clinic?.id;

    const measurement = await db.measurement.findFirst({
      where: { id, clinicId },
      include: {
        patient: {
          include: { user: { select: { name: true, email: true } } }
        },
        visit: true,
        assessments: true
      }
    });

    if (!measurement) {
      throw new ORPCError("NOT_FOUND", { message: "Measurement not found" });
    }

    return JSON.parse(JSON.stringify(measurement));
  });

export const listMeasurementsByPatient = measurementProcedure
  .input(ListMeasurementsSchema)
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { patientId, page, pageSize, fromDate, toDate } = input;

    logger.debug("Listing measurements", { patientId, page, pageSize });

    const where: Prisma.MeasurementWhereInput = {
      patientId,
      ...(fromDate && toDate && { date: { gte: fromDate, lte: toDate } })
    };

    const [measurements, total] = await Promise.all([
      db.measurement.findMany({
        where,
        include: {
          visit: true,
          assessments: true
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { date: "desc" }
      }),
      db.measurement.count({ where })
    ]);

    return {
      measurements: JSON.parse(JSON.stringify(measurements)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    };
  });

export const getGrowthChartData = measurementProcedure
  .input(
    z.object({
      patientId: z.string(),
      fromDate: z.coerce.date().optional(),
      toDate: z.coerce.date().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { clinic, db } = context;
    const { patientId, fromDate, toDate } = input;
    const clinicId = clinic?.id;

    const where: Prisma.MeasurementWhereInput = {
      patientId,
      ...(fromDate && toDate && { date: { gte: fromDate, lte: toDate } })
    };

    const measurements = await db.measurement.findMany({
      where,
      include: {
        assessments: true
      },
      orderBy: { date: "asc" }
    });

    const patient = await db.patient.findFirst({
      where: { id: patientId, clinicId }
    });

    const chartData = measurements.map(m => ({
      date: m.date,
      weight: m.weight,
      height: m.height,
      headCirc: m.headCirc,
      bmi: m.weight / (m.height / 100) ** 2,
      ageMonths:
        patient?.ageMonths ||
        Math.floor(
          (m.date.getTime() - (patient?.dateOfBirth?.getTime() || Date.now())) / (1000 * 60 * 60 * 24 * 30.44)
        ),
      weightZScore: m.assessments[0]?.weightZScore,
      heightZScore: m.assessments[0]?.heightZScore,
      status: m.assessments[0]?.status
    }));

    return {
      patient: {
        id: patient?.id,
        name: patient ? `${patient.firstName} ${patient.lastName}` : null,
        gender: patient?.gender,
        dateOfBirth: patient?.dateOfBirth
      },
      measurements: chartData
    };
  });

export const deleteMeasurement = resilientAuthProcedure
  .input(z.object({ id: z.string(), reason: z.string().optional() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id, reason } = input;
    const clinicId = clinic?.id;

    logger.warn("Deleting measurement", { measurementId: id, reason });

    const existing = await db.measurement.findFirst({
      where: { id, clinicId },
      include: { patient: { include: { user: true } } }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Measurement not found" });
    }

    // Delete associated growth assessments first
    await db.growthAssessment.deleteMany({
      where: { measurementId: id }
    });

    await db.measurement.delete({ where: { id } });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "DELETE",
        model: "Measurement",
        recordId: id,
        details: `Deleted measurement${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    return { success: true, message: "Measurement deleted successfully" };
  });

// ============================================
// Helper Functions
// ============================================

function calculateSummary(values: number[]): {
  min: number | null;
  max: number | null;
  avg: number | null;
  latest: number | null;
} {
  if (values.length === 0) {
    return { min: null, max: null, avg: null, latest: null };
  }
  return {
    min: Math.min(...values),
    max: Math.max(...values),
    avg: values.reduce((a, b) => a + b, 0) / values.length,
    latest: values[values.length - 1]
  };
}

function calculateZScore(
  value: number,
  ageMonths: number,
  gender: "MALE" | "FEMALE",
  type: "weight" | "height"
): number | null {
  // This is a simplified placeholder. In production, you would use actual WHO growth standard data
  // The actual implementation would query the WHOGrowthStandard table
  // and calculate using the LMS method: Z = ((value/M)^L - 1) / (L*S)

  // Placeholder logic - returns a mock Z-score between -3 and 3
  if (value <= 0 || ageMonths <= 0) return null;

  // Mock calculation - replace with actual WHO standards
  const mockMean = type === "weight" ? (gender === "MALE" ? 10 : 9) : gender === "MALE" ? 80 : 78;
  const mockSD = type === "weight" ? 2 : 5;

  return (value - mockMean) / mockSD;
}

async function checkVitalSignsAccess(db: AppDb, userId: string, patientId: string): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { patient: true, doctor: true }
  });

  if (!user) return false;

  if (user.role === "admin" || user.role === "staff") return true;
  if (user.role === "doctor" && user.doctor) return true;
  if (user.role === "patient" && user.patient) {
    return user.patient.id === patientId;
  }

  const guardian = await db.guardian.findFirst({
    where: { userId, patientId }
  });

  return !!guardian;
}
