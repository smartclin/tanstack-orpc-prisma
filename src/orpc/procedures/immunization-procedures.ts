// lib/orpc/immunization-procedures.ts
import { ORPCError } from "@orpc/client";
import { addDays, format, subDays } from "date-fns";
import { z } from "zod";

import type { prisma } from "@/db";
import type { User } from "@/lib/auth";
import type { Prisma } from "@/prisma/client";
import {
  BulkRecordImmunizationSchema,
  CreateVaccineScheduleSchema,
  GetClinicImmunizationCoverageSchema,
  GetImmunizationDueReportSchema,
  GetImmunizationScheduleSchema,
  GetImmunizationStatisticsSchema,
  ListPatientImmunizationsSchema,
  type RecordImmunizationInput,
  RecordImmunizationSchema,
  UpdateImmunizationSchema,
  UpdateVaccineScheduleSchema
} from "@/schemas/immunization";
import { ImmunizationStatusSchema } from "@/schemas/zod";
import type { Logger } from "@/types";

import { adminProcedure, authProcedure, resilientAuthProcedure } from "../init";

type AppDb = typeof prisma;
// Base immunization procedure (requires auth)
export const immunizationProcedure = authProcedure;

// Admin immunization procedure
export const adminImmunizationProcedure = adminProcedure;

// Resilient procedure for critical operations
export const resilientImmunizationProcedure = resilientAuthProcedure;

// ============================================
// Helper Functions
// ============================================

async function checkAndUpdateOverdueStatus(db: AppDb, clinicId: string, patientId: string, logger?: Logger) {
  const patient = await db.patient.findUniqueOrThrow({ where: { id: patientId } });
  const ageInDays = Math.floor((Date.now() - patient.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24));

  const schedules = await db.vaccineSchedule.findMany({
    where: {
      clinicId,
      ageInDaysMax: { lt: ageInDays }
    }
  });

  const completedImmunizations = await db.immunization.findMany({
    where: { clinicId, patientId, status: "COMPLETED" },
    select: { vaccine: true }
  });

  const completedVaccines = new Set(completedImmunizations.map(i => i.vaccine));
  const overdueVaccines = schedules.filter(s => !completedVaccines.has(s.vaccineName));

  if (overdueVaccines.length > 0) {
    const result = await db.immunization.updateMany({
      where: {
        clinicId,
        patientId,
        vaccine: { in: overdueVaccines.map(v => v.vaccineName) },
        status: "PENDING"
      },
      data: { status: "OVERDUE", isOverDue: true, daysOverDue: ageInDays }
    });

    logger?.debug("Updated overdue immunizations", { patientId, count: result.count });
  }
}

function calculateAgeGroup(ageInDays: number): string {
  if (ageInDays < 365) return "infant";
  if (ageInDays < 1095) return "toddler";
  if (ageInDays < 4380) return "child";
  if (ageInDays < 7300) return "adolescent";
  return "adult";
}

// ============================================
// Core Immunization Operations
// ============================================

async function executeRecordImmunization(
  db: AppDb,
  logger: Logger,
  user: User,
  clinicId: string,
  input: RecordImmunizationInput
) {
  RecordImmunizationSchema;
  logger.info("Recording immunization", {
    patientId: input.patientId,
    vaccine: input.vaccine,
    date: input.date
  });

  // Verify patient exists
  const patient = await db.patient.findFirst({
    where: { id: input.patientId, clinicId, isDeleted: false }
  });

  if (!patient) {
    throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
  }

  // Check if immunization already recorded
  const existingImmunization = await db.immunization.findFirst({
    where: {
      clinicId,
      patientId: input.patientId,
      vaccine: input.vaccine,
      status: "COMPLETED",
      isDeleted: false
    }
  });

  if (existingImmunization) {
    logger.warn("Duplicate immunization detected", {
      patientId: input.patientId,
      vaccine: input.vaccine
    });
    throw new ORPCError("CONFLICT", {
      message: `Patient has already received ${input.vaccine} vaccine`
    });
  }

  const immunization = await db.immunization.create({
    data: {
      ...input,
      clinicId: clinicId,
      status: "COMPLETED",
      administeredByStaffId: input.administeredByStaffId || user?.id,
      recordedById: user?.id
    },
    include: {
      administeredBy: { select: { id: true, name: true } },
      patient: { include: { user: { select: { name: true, email: true } } } },
      vaccineSchedule: true
    }
  });

  // Check for overdue status and update
  await checkAndUpdateOverdueStatus(db, clinicId, input.patientId, logger);

  // Create notification
  await db.notification.create({
    data: {
      clinicId: clinicId,
      userId: patient.userId!,
      title: "Immunization Recorded",
      message: `${input.vaccine} vaccine has been recorded on ${format(input.date, "PPP")}`,
      type: "info",
      metadata: { immunizationId: immunization.id }
    }
  });

  // Audit log
  await db.auditLog.create({
    data: {
      clinicId: clinicId,
      userId: user!.id,
      action: "CREATE",
      model: "Immunization",
      recordId: immunization.id,
      details: `Recorded ${input.vaccine} immunization for patient ${patient?.firstName} ${patient.lastName}`,
      level: "INFO"
    }
  });

  logger.info("Immunization recorded successfully", { immunizationId: immunization.id });
  return JSON.parse(JSON.stringify(immunization));
}

export const recordImmunization = immunizationProcedure
  .input(RecordImmunizationSchema)
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const clinicId = context.clinic?.id;
    return executeRecordImmunization(db, logger, user!, clinicId!, input);
  });

export const updateImmunization = immunizationProcedure
  .input(UpdateImmunizationSchema)
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { id, ...updateData } = input;
    const clinicId = context.clinic?.id;
    logger.info("Updating immunization", { immunizationId: id });

    const existing = await db.immunization.findFirst({
      where: { id, clinicId, isDeleted: false },
      include: { patient: { include: { user: true } } }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Immunization record not found" });
    }

    const updated = await db.immunization.update({
      where: { id },
      data: {
        ...updateData,
        administeredByStaffId: user?.id,
        updatedAt: new Date()
      },
      include: {
        administeredBy: { select: { id: true, name: true } },
        patient: { include: { user: { select: { name: true, email: true } } } }
      }
    });

    // If status changed to COMPLETED, check for other overdue immunizations
    if (updateData.status === "COMPLETED" && existing.status !== "COMPLETED") {
      await checkAndUpdateOverdueStatus(db, clinicId!, existing.patientId, logger);
    }

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "UPDATE",
        model: "Immunization",
        recordId: id,
        details: "Updated immunization record",
        level: "INFO"
      }
    });

    logger.info("Immunization updated successfully", { immunizationId: id });
    return JSON.parse(JSON.stringify(updated));
  });

export const deleteImmunization = resilientImmunizationProcedure
  .input(z.object({ id: z.string(), reason: z.string().optional() }))
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { id, reason } = input;
    const clinicId = context.clinic?.id;
    logger.warn("Soft deleting immunization", { immunizationId: id, reason });

    const existing = await db.immunization.findFirst({
      where: { id, clinicId, isDeleted: false },
      include: { patient: { include: { user: true } } }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Immunization record not found" });
    }

    await db.immunization.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        deletedById: user?.id,
        deletionReason: reason
      }
    });

    await db.notification.create({
      data: {
        clinicId: clinicId!,
        userId: existing.patient.userId!,
        title: "Immunization Record Removed",
        message: `The ${existing.vaccine} immunization record has been removed${reason ? `: ${reason}` : ""}`,
        type: "warning",
        metadata: { immunizationId: id }
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "DELETE",
        model: "Immunization",
        recordId: id,
        details: `Deleted immunization record${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    return { success: true, message: "Immunization record deleted successfully" };
  });

export const getImmunizationById = immunizationProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { id } = input;
    const clinicId = context.clinic?.id;
    const immunization = await db.immunization.findFirst({
      where: { id, clinicId, isDeleted: false },
      include: {
        administeredBy: { select: { id: true, name: true, email: true } },
        patient: {
          include: {
            user: { select: { name: true, email: true, phone: true } },
            guardians: { include: { user: true } }
          }
        },
        vaccineSchedule: true
      }
    });

    if (!immunization) {
      throw new ORPCError("NOT_FOUND", { message: "Immunization record not found" });
    }

    logger.debug("Retrieved immunization details", { immunizationId: id });
    return JSON.parse(JSON.stringify(immunization));
  });

// ============================================
// Patient Immunization Management
// ============================================

export const listPatientImmunizations = immunizationProcedure
  .input(ListPatientImmunizationsSchema)
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { patientId, status, fromDate, toDate, includeDeleted, page, pageSize } = input;

    logger.debug("Listing patient immunizations", { patientId, status, page });
    const clinicId = context.clinic?.id;

    const where: Prisma.ImmunizationWhereInput = {
      clinicId,
      patientId,
      ...(status && { status }),
      ...(includeDeleted === false && { isDeleted: false }),
      ...(fromDate && toDate && { date: { gte: fromDate, lte: toDate } })
    };

    const [immunizations, total] = await Promise.all([
      db.immunization.findMany({
        where,
        include: {
          administeredBy: { select: { id: true, name: true } },
          vaccineSchedule: true
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { date: "desc" }
      }),
      db.immunization.count({ where })
    ]);

    return {
      immunizations: JSON.parse(JSON.stringify(immunizations)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    };
  });

export const getImmunizationSchedule = immunizationProcedure
  .input(GetImmunizationScheduleSchema)
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { patientId, includeCompleted, ageInDays, upcomingDays, onlyOverdue, getCompliance } = input;
    const clinicId = context.clinic?.id;
    logger.debug("Getting immunization schedule", { patientId, upcomingDays, onlyOverdue });

    const patient = await db.patient.findUniqueOrThrow({ where: { id: patientId, clinicId } });
    const patientAgeInDays =
      ageInDays || Math.floor((Date.now() - patient.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24));

    // Build schedule query
    const scheduleWhere: Prisma.VaccineScheduleWhereInput = { clinicId };

    if (upcomingDays) {
      scheduleWhere.ageInDaysMin = { lte: patientAgeInDays + upcomingDays };
      scheduleWhere.ageInDaysMax = { gte: patientAgeInDays };
    } else if (onlyOverdue) {
      scheduleWhere.ageInDaysMax = { lt: patientAgeInDays };
    } else {
      scheduleWhere.OR = [{ ageInDaysMin: { lte: patientAgeInDays } }, { ageInDaysMin: null }];
      scheduleWhere.ageInDaysMax = { gte: patientAgeInDays };
    }

    const schedules = await db.vaccineSchedule.findMany({
      where: scheduleWhere,
      orderBy: { ageInDaysMin: "asc" }
    });

    const completedImmunizations = await db.immunization.findMany({
      where: { clinicId, patientId, status: "COMPLETED", isDeleted: false },
      select: { vaccine: true, date: true, dose: true }
    });

    const completedVaccines = new Map(completedImmunizations.map(i => [i.vaccine, { date: i.date, dose: i.dose }]));

    let dueVaccines = schedules
      .filter(s => !completedVaccines.has(s.vaccineName))
      .map(vaccine => ({
        ...vaccine,
        isOverdue: !!(vaccine.ageInDaysMax && vaccine.ageInDaysMax < patientAgeInDays),
        daysOverdue:
          vaccine.ageInDaysMax && vaccine.ageInDaysMax < patientAgeInDays
            ? patientAgeInDays - vaccine.ageInDaysMax
            : undefined,
        dueDate: vaccine.ageInDaysMax ? addDays(patient.dateOfBirth, vaccine.ageInDaysMax) : null
      }));

    const completedVaccinesList = includeCompleted
      ? schedules
          .filter(s => completedVaccines.has(s.vaccineName))
          .map(vaccine => ({
            ...vaccine,
            administeredDate: completedVaccines.get(vaccine.vaccineName)?.date,
            dose: completedVaccines.get(vaccine.vaccineName)?.dose
          }))
      : [];

    if (onlyOverdue) {
      dueVaccines = dueVaccines.filter(v => v.isOverdue);
    }

    if (getCompliance) {
      const complianceData = {
        total: schedules.length,
        completed: completedVaccinesList.length,
        due: dueVaccines.length,
        overdue: dueVaccines.filter(v => v.isOverdue).length,
        rate: schedules.length > 0 ? (completedVaccinesList.length / schedules.length) * 100 : 0
      };

      logger.debug("Compliance data calculated", {
        patientId,
        ...complianceData
      });

      return {
        dueVaccines,
        completedVaccines: completedVaccinesList,
        compliance: complianceData,
        patientInfo: {
          id: patient.id,
          name: `${patient.firstName} ${patient.lastName}`,
          dateOfBirth: patient.dateOfBirth,
          ageInDays: patientAgeInDays,
          ageGroup: calculateAgeGroup(patientAgeInDays)
        }
      };
    }

    return { dueVaccines, completedVaccines: completedVaccinesList };
  });

// ============================================
// Vaccine Schedule Management
// ============================================

export const listVaccineSchedules = immunizationProcedure
  .input(
    z.object({
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(50),
      isMandatory: z.boolean().optional(),
      search: z.string().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { page, pageSize, isMandatory, search } = input;
    const clinicId = context.clinic?.id;
    const where: Prisma.VaccineScheduleWhereInput = { clinicId };
    if (isMandatory !== undefined) where.isMandatory = isMandatory;
    if (search) {
      where.vaccineName = { contains: search, mode: "insensitive" };
    }

    const [schedules, total] = await Promise.all([
      db.vaccineSchedule.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { vaccineName: "asc" }
      }),
      db.vaccineSchedule.count({ where })
    ]);

    logger.debug("Listed vaccine schedules", { total, page });
    return {
      schedules: JSON.parse(JSON.stringify(schedules)),
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) }
    };
  });

export const createVaccineSchedule = adminImmunizationProcedure
  .input(CreateVaccineScheduleSchema)
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const clinicId = context.clinic?.id;
    logger.info("Creating vaccine schedule", { vaccineName: input.vaccineName });

    // Check if schedule already exists
    const existing = await db.vaccineSchedule.findFirst({
      where: {
        clinicId,
        vaccineName: input.vaccineName,
        dosesRequired: input.doseNumber ?? 1
      }
    });

    if (existing) {
      throw new ORPCError("CONFLICT", {
        message: `Vaccine schedule for ${input.vaccineName} dose ${input.doseNumber} already exists`
      });
    }

    const { doseNumber, requiredBoosters, boosterIntervalMonths, notes, ...restInput } = input;
    const schedule = await db.vaccineSchedule.create({
      data: {
        ...restInput,
        dosesRequired: doseNumber ?? 1,
        recommendedAge: JSON.stringify({ min: input.ageInDaysMin, max: input.ageInDaysMax }),
        clinicId: clinicId!
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "CREATE",
        model: "VaccineSchedule",
        recordId: schedule.id.toString(),
        details: `Created vaccine schedule for ${input.vaccineName}`,
        level: "INFO"
      }
    });

    logger.info("Vaccine schedule created", { scheduleId: schedule.id });
    return JSON.parse(JSON.stringify(schedule));
  });

export const updateVaccineSchedule = adminImmunizationProcedure
  .input(UpdateVaccineScheduleSchema)
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { id, ...updateData } = input;

    logger.info("Updating vaccine schedule", { scheduleId: id });
    const clinicId = context.clinic?.id;

    const existing = await db.vaccineSchedule.findFirst({
      where: { id, clinicId }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Vaccine schedule not found" });
    }

    const updated = await db.vaccineSchedule.update({
      where: { id },
      data: {
        ...updateData,
        updatedById: user?.id,
        updatedAt: new Date()
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "UPDATE",
        model: "VaccineSchedule",
        recordId: id.toString(),
        details: `Updated vaccine schedule for ${existing.vaccineName}`,
        level: "INFO"
      }
    });

    logger.info("Vaccine schedule updated", { scheduleId: id });
    return JSON.parse(JSON.stringify(updated));
  });

export const deleteVaccineSchedule = adminImmunizationProcedure
  .input(z.object({ id: z.number().int() }))
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { id } = input;
    const clinicId = context.clinic?.id;

    logger.warn("Deleting vaccine schedule", { scheduleId: id });

    const existing = await db.vaccineSchedule.findFirst({
      where: { id, clinicId }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Vaccine schedule not found" });
    }

    // Check if any immunizations use this schedule
    const immunizationsCount = await db.immunization.count({
      where: { clinicId, vaccineScheduleId: id }
    });

    if (immunizationsCount > 0) {
      throw new ORPCError("CONFLICT", {
        message: `Cannot delete schedule as it is used by ${immunizationsCount} immunization records`
      });
    }

    await db.vaccineSchedule.delete({ where: { id } });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "DELETE",
        model: "VaccineSchedule",
        recordId: id.toString(),
        details: `Deleted vaccine schedule for ${existing.vaccineName}`,
        level: "WARNING"
      }
    });

    return { success: true, message: "Vaccine schedule deleted successfully" };
  });

export const listVaccines = immunizationProcedure.handler(async ({ context }) => {
  const { db } = context;
  const clinicId = context.clinic?.id;

  const vaccines = await db.vaccineSchedule.findMany({
    where: { clinicId },
    select: {
      vaccineName: true,
      ageInDaysMin: true,
      ageInDaysMax: true,
      isMandatory: true,
      description: true,
      dosesRequired: true
    },
    distinct: ["vaccineName"],
    orderBy: { vaccineName: "asc" }
  });

  return vaccines;
});

// ============================================
// Clinic-Wide Immunization Analytics (Admin)
// ============================================

export const getClinicImmunizationCoverage = adminImmunizationProcedure
  .input(GetClinicImmunizationCoverageSchema)
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { clinicId, fromDate, toDate, vaccine, ageGroup } = input;

    logger.info("Getting clinic immunization coverage", { clinicId, vaccine, ageGroup });

    const wherePatient: Prisma.PatientWhereInput = { clinicId, isDeleted: false };

    // Calculate age range for age group
    if (ageGroup) {
      const today = new Date();
      const ageRanges: Record<string, { min: number; max: number | null }> = {
        "0-1": { min: 0, max: 365 },
        "1-5": { min: 365, max: 1825 },
        "5-18": { min: 1825, max: 6570 },
        "18+": { min: 6570, max: null }
      };

      const range = ageRanges[ageGroup as string];
      const minDate = subDays(today, range.max || 100 * 365);
      const maxDate = subDays(today, range.min);
      wherePatient.dateOfBirth = { lte: maxDate, ...(range.max && { gte: minDate }) };
    }

    const totalPatients = await db.patient.count({ where: wherePatient });

    const whereImmunization: Prisma.ImmunizationWhereInput = {
      clinicId,
      status: "COMPLETED",
      isDeleted: false
    };
    if (vaccine) whereImmunization.vaccine = vaccine;
    if (fromDate && toDate) {
      whereImmunization.date = { gte: fromDate, lte: toDate };
    }

    const completedImmunizations = await db.immunization.count({ where: whereImmunization });

    const uniquePatients = await db.immunization.groupBy({
      by: ["patientId"],
      where: whereImmunization,
      _count: { patientId: true }
    });

    // Get coverage by vaccine
    const coverageByVaccine = await db.$queryRaw`
      SELECT
        vaccine,
        COUNT(*) as count,
        COUNT(DISTINCT "patientId") as unique_patients
      FROM "Immunization"
      WHERE "clinicId" = ${clinicId}
        AND "status" = 'COMPLETED'
        AND "isDeleted" = false
        ${fromDate && toDate ? `AND "date" >= ${fromDate} AND "date" <= ${toDate}` : ""}
        ${vaccine ? `AND "vaccine" = ${vaccine}` : ""}
      GROUP BY vaccine
      ORDER BY count DESC
    `;

    const result = {
      clinicId,
      totalPatients,
      completedImmunizations,
      uniquePatientsVaccinated: uniquePatients.length,
      coverageRate: totalPatients > 0 ? (uniquePatients.length / totalPatients) * 100 : 0,
      coverageByVaccine: JSON.parse(JSON.stringify(coverageByVaccine)),
      filters: { fromDate, toDate, vaccine, ageGroup }
    };

    logger.info("Clinic immunization coverage calculated", result);
    return result;
  });

export const getImmunizationDueReport = adminImmunizationProcedure
  .input(GetImmunizationDueReportSchema)
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { clinicId, daysAhead, vaccineFilter, ageGroup } = input;

    logger.info("Generating immunization due report", { clinicId, daysAhead });

    const wherePatient: Prisma.PatientWhereInput = { clinicId, isDeleted: false };

    // Calculate age range for age group
    if (ageGroup) {
      const today = new Date();
      const ageRanges = {
        "0-1": { min: 0, max: 365 },
        "1-5": { min: 365, max: 1825 },
        "5-18": { min: 1825, max: 6570 },
        "18+": { min: 6570, max: null }
      };
      const range = ageRanges[ageGroup];
      const minDate = subDays(today, range.max || 100 * 365);
      const maxDate = subDays(today, range.min);
      wherePatient.dateOfBirth = { lte: maxDate, ...(range.max && { gte: minDate }) };
    }

    const patients = await db.patient.findMany({
      where: wherePatient,
      include: {
        immunizations: {
          where: { status: "COMPLETED", isDeleted: false },
          select: { vaccine: true, date: true }
        },
        user: { select: { name: true, email: true, phone: true } }
      }
    });

    const schedules = await db.vaccineSchedule.findMany({
      where: { clinicId, ...(vaccineFilter && { vaccineName: vaccineFilter }) },
      orderBy: { ageInDaysMin: "asc" }
    });

    const dueReport = [];
    const now = new Date();

    for (const patient of patients) {
      const ageInDays = Math.floor((now.getTime() - patient.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24));
      const completedVaccines = new Set(patient.immunizations.map(i => i.vaccine));

      const dueVaccines = schedules.filter(s => {
        const isDue = !s.ageInDaysMin || s.ageInDaysMin <= ageInDays + daysAhead;
        const isNotCompleted = !completedVaccines.has(s.vaccineName);
        const isNotOverdueMax = !s.ageInDaysMax || s.ageInDaysMax >= ageInDays;
        return isDue && isNotCompleted && isNotOverdueMax;
      });

      if (dueVaccines.length > 0) {
        dueReport.push({
          patientId: patient.id,
          patientName: patient.user?.name || `${patient.firstName} ${patient.lastName}`,
          dateOfBirth: patient.dateOfBirth,
          ageInDays,
          ageGroup: calculateAgeGroup(ageInDays),
          contactInfo: {
            email: patient.user?.email,
            phone: patient.user?.phone
          },
          dueVaccines: dueVaccines.map(v => ({
            vaccineName: v.vaccineName,
            doseNumber: v.dosesRequired,
            dueByDays: v.ageInDaysMax,
            dueDate: v.ageInDaysMax ? addDays(patient.dateOfBirth, v.ageInDaysMax) : null,
            isMandatory: v.isMandatory,
            description: v.description
          }))
        });
      }
    }

    // Sort by urgency (most overdue first)
    dueReport.sort((a, b) => b.ageInDays - a.ageInDays);

    const result = {
      clinicId,
      generatedAt: new Date(),
      daysAhead,
      vaccineFilter: vaccineFilter || "all",
      ageGroup: ageGroup || "all",
      totalPatientsDue: dueReport.length,
      patientsDue: dueReport
    };

    logger.info("Due report generated", { totalPatientsDue: dueReport.length });
    return result;
  });

export const getImmunizationStatistics = adminImmunizationProcedure
  .input(GetImmunizationStatisticsSchema)
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { startDate, endDate, groupBy } = input;
    const clinicId = context.clinic?.id;
    logger.info("Getting immunization statistics", { startDate, endDate, groupBy });

    // Get overall statistics
    const overallStats = await db.$queryRaw<
      Array<{
        totalImmunizations: number;
        completed: number;
        pending: number;
        overdue: number;
        cancelled: number;
        uniquePatients: number;
        uniqueVaccines: number;
      }>
    >`
      SELECT
        COUNT(*) as "totalImmunizations",
        COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END) as completed,
        COUNT(CASE WHEN status = 'PENDING' THEN 1 END) as pending,
        COUNT(CASE WHEN status = 'OVERDUE' THEN 1 END) as overdue,
        COUNT(CASE WHEN status = 'CANCELLED' THEN 1 END) as cancelled,
        COUNT(DISTINCT "patientId") as "uniquePatients",
        COUNT(DISTINCT vaccine) as "uniqueVaccines"
      FROM "Immunization"
      WHERE "clinicId" = ${clinicId}
        AND "isDeleted" = false
        AND "date" >= ${startDate}
        AND "date" <= ${endDate}
    `;

    // Get top vaccines by count
    const topVaccines = await db.$queryRaw<Array<{ vaccine: string; count: number }>>`
      SELECT
        vaccine,
        COUNT(*) as count
      FROM "Immunization"
      WHERE "clinicId" = ${clinicId}
        AND "isDeleted" = false
        AND "date" >= ${startDate}
        AND "date" <= ${endDate}
      GROUP BY vaccine
      ORDER BY count DESC
      LIMIT 10
    `;

    // Get daily/weekly/monthly statistics
    let dateFormat: string;
    switch (groupBy) {
      case "week":
        dateFormat = "DATE_TRUNC('week', date)";
        break;
      case "month":
        dateFormat = "DATE_TRUNC('month', date)";
        break;
      default:
        dateFormat = "DATE(date)";
    }

    const timelineStats = await db.$queryRaw<Array<{ period: Date; count: number; completedCount: number }>>`
      SELECT
        ${dateFormat} as period,
        COUNT(*) as count,
        COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END) as "completedCount"
      FROM "Immunization"
      WHERE "clinicId" = ${clinicId}
        AND "isDeleted" = false
        AND "date" >= ${startDate}
        AND "date" <= ${endDate}
      GROUP BY period
      ORDER BY period ASC
    `;

    // Get age group distribution
    const ageGroupStats = await db.$queryRaw<Array<{ ageGroup: string; count: number }>>`
      SELECT
        CASE
          WHEN p."dateOfBirth" > CURRENT_DATE - INTERVAL '1 year' THEN 'infant'
          WHEN p."dateOfBirth" > CURRENT_DATE - INTERVAL '3 years' THEN 'toddler'
          WHEN p."dateOfBirth" > CURRENT_DATE - INTERVAL '12 years' THEN 'child'
          WHEN p."dateOfBirth" > CURRENT_DATE - INTERVAL '20 years' THEN 'adolescent'
          ELSE 'adult'
        END as "ageGroup",
        COUNT(*) as count
      FROM "Immunization" i
      JOIN "Patient" p ON i."patientId" = p.id
      WHERE i."clinicId" = ${clinicId}
        AND i."isDeleted" = false
        AND i."date" >= ${startDate}
        AND i."date" <= ${endDate}
      GROUP BY "ageGroup"
    `;

    const result = {
      period: { startDate, endDate, groupBy },
      overall: JSON.parse(JSON.stringify(overallStats[0])),
      topVaccines: JSON.parse(JSON.stringify(topVaccines)),
      timeline: JSON.parse(JSON.stringify(timelineStats)),
      ageGroupDistribution: JSON.parse(JSON.stringify(ageGroupStats)),
      completionRate:
        overallStats[0]?.totalImmunizations > 0
          ? (overallStats[0]?.completed / overallStats[0]?.totalImmunizations) * 100
          : 0
    };

    logger.info("Immunization statistics generated", result);
    return result;
  });

// ============================================
// Bulk Operations
// ============================================

export const bulkRecordImmunization = resilientImmunizationProcedure
  .input(BulkRecordImmunizationSchema)
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const clinicId = context.clinic?.id;
    const { records, patientId: defaultPatientId } = input;

    logger.info("Bulk recording immunizations", { count: records.length });

    const results = [];
    const errors = [];

    for (const record of records) {
      const patientId = record.patientId || defaultPatientId;
      if (!patientId) {
        errors.push({ record, error: "Patient ID is required" });
        continue;
      }

      try {
        const immunization = await executeRecordImmunization(db as AppDb, logger, user!, clinicId!, {
          ...record,
          patientId
        });
        results.push(immunization);
      } catch (error) {
        errors.push({ record, error: error instanceof Error ? error.message : String(error) });
      }
    }

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "BULK_CREATE",
        model: "Immunization",
        details: `Bulk recorded ${results.length} immunizations (${errors.length} errors)`,
        level: results.length > 0 ? "INFO" : "WARNING"
      }
    });

    logger.info("Bulk immunization recording completed", {
      successful: results.length,
      failed: errors.length
    });

    return {
      successful: results.length,
      failed: errors.length,
      results: JSON.parse(JSON.stringify(results)),
      errors
    };
  });

export const exportImmunizationData = adminImmunizationProcedure
  .input(
    z.object({
      startDate: z.coerce.date(),
      endDate: z.coerce.date(),
      format: z.enum(["json", "csv"]).default("json"),
      vaccine: z.string().optional(),
      status: ImmunizationStatusSchema
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const clinicId = context.clinic?.id;
    const { startDate, endDate, format: outputFormat, vaccine, status } = input;

    const where: Prisma.ImmunizationWhereInput = {
      clinicId,
      isDeleted: false,
      date: { gte: startDate, lte: endDate }
    };
    if (vaccine) where.vaccine = vaccine;
    if (status) where.status = status;

    const immunizations = await db.immunization.findMany({
      where,
      include: {
        patient: { include: { user: { select: { name: true, email: true, phone: true } } } },
        administeredBy: { select: { name: true } },
        vaccineSchedule: true
      },
      orderBy: { date: "asc" }
    });

    if (outputFormat === "csv") {
      const headers = ["ID", "Patient", "Vaccine", "Date", "Dose", "Lot Number", "Status", "Administered By", "Notes"];
      const rows = immunizations.map(i => [
        i.id,
        i.patient.user?.name || `${i.patient.firstName} ${i.patient.lastName}`,
        i.vaccine,
        format(i.date, "yyyy-MM-dd"),
        i.dose || "",
        i.lotNumber || "",
        i.status,
        i.administeredBy?.name || "",
        i.notes || ""
      ]);

      const csv = [headers, ...rows].map(row => row.join(",")).join("\n");
      logger.info("Immunization data exported as CSV", { count: immunizations.length });
      return { format: "csv", data: csv };
    }

    logger.info("Immunization data exported as JSON", { count: immunizations.length });
    return { format: "json", data: JSON.parse(JSON.stringify(immunizations)) };
  });
