// lib/orpc/procedures/patient-procedures.ts
import { ORPCError } from "@orpc/client";
import { z } from "zod";

import type { AppDb } from "@/db";
import type { Patient, Prisma } from "@/prisma/client";
import { AddGuardianSchema, CreatePatientSchema, ListPatientsSchema, UpdatePatientSchema } from "@/schemas/patient";

import { calculateAge } from "../../utils";
import { adminProcedure, authProcedure, resilientAuthProcedure } from "../init";

// Base patient procedure (requires auth)
export const patientProcedure = authProcedure;

// Admin patient procedure
export const adminPatientProcedure = adminProcedure;

// Resilient procedure for critical operations
export const resilientPatientProcedure = resilientAuthProcedure;

// ============================================
// Helper Functions
// ============================================

// ============================================
// Core Patient Operations
// ============================================
export const createPatient = patientProcedure.input(CreatePatientSchema).handler(async ({ context, input }) => {
  const { db, logger, user } = context;
  const clinicId = context.clinic?.id;

  if (!clinicId) {
    throw new Error("Clinic context is missing");
  }

  if (!user) {
    throw new ORPCError("UNAUTHORIZED", { message: "User context is missing" });
  }

  logger.info("Creating new patient", {
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email
  });

  // Check for existing patient with same email
  if (input.email) {
    const existingPatient = await db.patient.findFirst({
      where: { clinicId, email: input.email, isDeleted: false }
    });

    if (existingPatient) {
      throw new ORPCError("CONFLICT", {
        message: "Patient with this email already exists"
      });
    }
  }

  // Check for existing patient with same phone
  if (input.phone) {
    const existingPatient = await db.patient.findFirst({
      where: { clinicId, phone: input.phone, isDeleted: false }
    });

    if (existingPatient) {
      throw new ORPCError("CONFLICT", {
        message: "Patient with this phone number already exists"
      });
    }
  }

  // Verify doctor exists if provided
  if (input.doctorId) {
    const doctor = await db.doctor.findFirst({
      where: { id: input.doctorId, clinicId, isDeleted: false }
    });

    if (!doctor) {
      throw new ORPCError("NOT_FOUND", { message: "Doctor not found" });
    }
  }

  // Calculate age metrics
  // Calculate age metrics
  const { ageDays, ageMonths } = calculateAge(input.dateOfBirth);

  const patient = await db.patient.create({
    data: {
      // Explicitly pick the fields you want to save
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone,
      dateOfBirth: input.dateOfBirth,
      gender: input.gender,
      address: input.address,
      doctorId: input.doctorId,

      // System fields
      clinicId,
      ageDays,
      ageMonths,
      status: "ACTIVE",
      isActive: true,
      createdById: user.id
    },
    include: {
      doctor: {
        include: { user: { select: { name: true, email: true } } }
      },
      createdBy: { select: { id: true, name: true, email: true } }
    }
  });

  // Create welcome notification & audit log (consider wrapping in a transaction)
  await db.$transaction([
    db.notification.create({
      data: {
        clinicId,
        userId: user.id,
        title: "New Patient Registered",
        message: `${patient.firstName} ${patient.lastName} has been registered.`,
        type: "success",
        metadata: { patientId: patient.id }
      }
    }),
    db.auditLog.create({
      data: {
        clinicId,
        userId: user.id,
        action: "CREATE",
        model: "Patient",
        recordId: patient.id,
        details: `Created patient ${patient.firstName} ${patient.lastName}`,
        level: "INFO"
      }
    })
  ]);

  logger.info("Patient created successfully", { patientId: patient.id });

  // Note: If you have JSON serialization issues with Dates, consider using a transformer
  return patient;
});
export const listPatients = patientProcedure.input(ListPatientsSchema).handler(async ({ context, input }) => {
  const { db, logger, user } = context;
  const clinicId = context.clinic?.id;
  const { page, pageSize, search, status, doctorId, fromDate, toDate, includeInactive } = input;

  logger.debug("Listing patients", { page, pageSize, filters: { status, doctorId, search } });

  const where: Prisma.PatientWhereInput = {
    clinicId,
    isDeleted: false
  };

  if (!includeInactive) {
    where.status = "ACTIVE";
  } else if (status) {
    where.status = status;
  }

  if (doctorId) where.doctorId = doctorId;

  if (search) {
    where.OR = [
      { firstName: { contains: search, mode: "insensitive" } },
      { lastName: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { phone: { contains: search } }
    ];
  }

  if (fromDate && toDate) {
    where.createdAt = { gte: fromDate, lte: toDate };
  }

  // Filter by user role
  if (user?.role === "doctor") {
    const doctor = await db.doctor.findFirst({ where: { userId: user.id } });
    if (doctor) {
      where.doctorId = doctor.id;
    }
  }

  const [patients, total] = await Promise.all([
    db.patient.findMany({
      where,
      include: {
        doctor: {
          include: { user: { select: { name: true, email: true } } }
        },
        guardians: {
          include: { user: { select: { id: true, name: true, email: true, phone: true } } }
        },
        _count: {
          select: {
            appointments: true,
            medicalRecords: true,
            prescriptions: true
          }
        }
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { createdAt: "desc" }
    }),
    db.patient.count({ where })
  ]);

  return {
    patients: JSON.parse(JSON.stringify(patients)),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    }
  };
});

export const getPatientById = patientProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { id } = input;
    const clinicId = context.clinic?.id;

    logger.debug("Getting patient details", { patientId: id });

    const patient = await db.patient.findFirst({
      where: { id, clinicId, isDeleted: false },
      include: {
        doctor: {
          include: { user: { select: { name: true, email: true, phone: true, image: true } } }
        },
        guardians: {
          include: { user: { select: { id: true, name: true, email: true, phone: true, image: true } } }
        },
        createdBy: { select: { id: true, name: true, email: true } },
        updatedBy: { select: { id: true, name: true, email: true } },
        appointments: {
          include: {
            doctor: { include: { user: { select: { name: true } } } },
            service: true
          },
          orderBy: { appointmentDate: "desc" },
          take: 10
        },
        medicalRecords: {
          include: {
            doctor: { include: { user: { select: { name: true } } } },
            vitalSigns: true
          },
          orderBy: { createdAt: "desc" },
          take: 5
        },
        immunizations: {
          where: { status: "COMPLETED" },
          orderBy: { date: "desc" },
          take: 10
        },
        prescriptions: {
          where: { status: "active" },
          include: {
            prescribedItems: { include: { drug: true } }
          },
          orderBy: { issuedDate: "desc" },
          take: 5
        },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 5
        },
        vitalSigns: {
          orderBy: { recordedAt: "desc" },
          take: 10
        },
        growthRecords: {
          orderBy: { date: "desc" },
          take: 10
        },
        developmentalMilestones: {
          orderBy: { dateRecorded: "desc" }
        },
        feedingLogs: {
          orderBy: { date: "desc" },
          take: 10
        }
      }
    });

    if (!patient) {
      throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
    }

    // Check access permissions
    const hasAccess = await checkPatientAccess(db, user!.id, patient.id);
    if (!hasAccess && user?.role !== "admin" && user?.role !== "staff") {
      throw new ORPCError("FORBIDDEN", { message: "You don't have access to this patient's records" });
    }

    // Record access for audit
    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "VIEW",
        model: "Patient",
        recordId: id,
        details: `Viewed patient ${patient.firstName} ${patient.lastName}`,
        level: "INFO"
      }
    });

    return JSON.parse(JSON.stringify(patient));
  });

export const updatePatient = patientProcedure.input(UpdatePatientSchema).handler(async ({ context, input }) => {
  const { db, logger, user } = context;
  const { id, ...updateData } = input;
  const clinicId = context.clinic?.id;

  logger.info("Updating patient", { patientId: id });

  const existing = await db.patient.findFirst({
    where: { id, clinicId, isDeleted: false }
  });

  if (!existing) {
    throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
  }

  // Check edit permissions
  const canEdit = await checkPatientEditAccess(db, user!.id, existing);
  if (!canEdit) {
    throw new ORPCError("FORBIDDEN", { message: "You don't have permission to edit this patient" });
  }

  // Check for duplicate email if being updated
  if (updateData.email && updateData.email !== existing.email) {
    const duplicate = await db.patient.findFirst({
      where: {
        clinicId,
        email: updateData.email,
        id: { not: id },
        isDeleted: false
      }
    });

    if (duplicate) {
      throw new ORPCError("CONFLICT", { message: "Patient with this email already exists" });
    }
  }

  // Verify doctor exists if being updated
  if (updateData.doctorId) {
    const doctor = await db.doctor.findFirst({
      where: { id: updateData.doctorId, clinicId, isDeleted: false }
    });

    if (!doctor) {
      throw new ORPCError("NOT_FOUND", { message: "Doctor not found" });
    }
  }

  // Prepare update data with calculated age if DOB changed
  const dataToUpdate: Prisma.PatientUpdateInput = { ...updateData } as Prisma.PatientUpdateInput;

  if (updateData.dateOfBirth) {
    const { ageDays, ageMonths } = calculateAge(updateData.dateOfBirth);
    dataToUpdate.ageDays = ageDays;
    dataToUpdate.ageMonths = ageMonths;
  }

  const updated = await db.patient.update({
    where: { id },
    data: {
      ...dataToUpdate,
      updatedById: user?.id,
      updatedAt: new Date()
    },
    include: {
      doctor: {
        include: { user: { select: { name: true, email: true } } }
      },
      guardians: {
        include: { user: { select: { name: true, email: true } } }
      }
    }
  });

  // Audit log
  await db.auditLog.create({
    data: {
      clinicId: clinicId!,
      userId: user!.id,
      action: "UPDATE",
      model: "Patient",
      recordId: id,
      details: `Updated patient ${updated.firstName} ${updated.lastName}`,
      level: "INFO"
    }
  });

  logger.info("Patient updated successfully", { patientId: id });
  return JSON.parse(JSON.stringify(updated));
});

export const deletePatient = resilientPatientProcedure
  .input(z.object({ id: z.string(), reason: z.string().optional() }))
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { id, reason } = input;
    const clinicId = context.clinic?.id;

    logger.warn("Soft deleting patient", { patientId: id, reason });

    const existing = await db.patient.findFirst({
      where: { id, clinicId, isDeleted: false },
      include: {
        appointments: {
          where: { status: { notIn: ["CANCELLED", "COMPLETED"] } },
          select: { id: true }
        }
      }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
    }

    // Check if patient has active appointments
    if (existing.appointments.length > 0) {
      throw new ORPCError("CONFLICT", {
        message: `Cannot delete patient with ${existing.appointments.length} active appointment(s). Please cancel or reschedule them first.`
      });
    }

    await db.patient.update({
      where: { id },
      data: {
        isDeleted: true,
        status: "INACTIVE",
        deletedAt: new Date(),
        deletedById: user?.id,
        deletionReason: reason
      }
    });

    // Cancel all future appointments
    await db.appointment.updateMany({
      where: {
        patientId: id,
        clinicId,
        status: { notIn: ["CANCELLED", "COMPLETED", "NO_SHOW"] },
        appointmentDate: { gte: new Date() }
      },
      data: {
        status: "CANCELLED",
        cancellationReason: reason || "Patient deleted"
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "DELETE",
        model: "Patient",
        recordId: id,
        details: `Deleted patient ${existing.firstName} ${existing.lastName}${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    return { success: true, message: "Patient deleted successfully" };
  });

// ============================================
// Patient Statistics & Analytics
// ============================================

export const getPatientStatistics = patientProcedure
  .input(
    z.object({
      startDate: z.coerce.date().optional(),
      endDate: z.coerce.date().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { startDate, endDate } = input;
    const clinicId = context.clinic?.id;

    logger.debug("Getting patient statistics", { startDate, endDate });

    const dateFilter = startDate && endDate ? { gte: startDate, lte: endDate } : undefined;

    const [
      totalPatients,
      activePatients,
      inactivePatients,
      newPatientsThisMonth,
      newPatientsThisYear,
      patientsByGender,
      patientsByAgeGroup,
      patientsByStatus,
      recentActivity
    ] = await Promise.all([
      db.patient.count({ where: { clinicId, isDeleted: false } }),
      db.patient.count({ where: { clinicId, isDeleted: false, status: "ACTIVE" } }),
      db.patient.count({ where: { clinicId, isDeleted: false, status: "INACTIVE" } }),
      db.patient.count({
        where: {
          clinicId,
          isDeleted: false,
          createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) }
        }
      }),
      db.patient.count({
        where: {
          clinicId,
          isDeleted: false,
          createdAt: { gte: new Date(new Date().getFullYear(), 0, 1) }
        }
      }),
      db.patient.groupBy({
        by: ["gender"],
        where: { clinicId, isDeleted: false, ...(dateFilter && { createdAt: dateFilter }) },
        _count: true
      }),
      db.patient.groupBy({
        by: ["ageGroup"],
        where: { clinicId, isDeleted: false, ...(dateFilter && { createdAt: dateFilter }) },
        _count: true
      }),
      db.patient.groupBy({
        by: ["status"],
        where: { clinicId, isDeleted: false, ...(dateFilter && { createdAt: dateFilter }) },
        _count: true
      }),
      db.patient.findMany({
        where: { clinicId, isDeleted: false },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          doctor: { include: { user: { select: { name: true } } } }
        }
      })
    ]);

    const stats = {
      summary: {
        totalPatients,
        activePatients,
        inactivePatients,
        newPatientsThisMonth,
        newPatientsThisYear,
        patientRetentionRate: totalPatients > 0 ? ((activePatients + inactivePatients) / totalPatients) * 100 : 0
      },
      distribution: {
        byGender: patientsByGender.map(g => ({ gender: g.gender, count: g._count })),
        byAgeGroup: patientsByAgeGroup.map(g => ({ ageGroup: g.ageGroup, count: g._count })),
        byStatus: patientsByStatus.map(s => ({ status: s.status, count: s._count }))
      },
      recentPatients: JSON.parse(JSON.stringify(recentActivity))
    };

    logger.info("Patient statistics generated", stats);
    return stats;
  });

export const getPatientGrowthTrends = patientProcedure
  .input(
    z.object({
      months: z.number().int().min(1).max(24).default(12)
    })
  )
  .handler(async ({ context, input }) => {
    const { db } = context;
    const { months } = input;
    const clinicId = context.clinic?.id;

    const monthlyData = [];
    const now = new Date();

    for (let i = months - 1; i >= 0; i--) {
      const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);

      const count = await db.patient.count({
        where: {
          clinicId,
          isDeleted: false,
          createdAt: { gte: monthStart, lte: monthEnd }
        }
      });

      monthlyData.push({
        month: monthStart.toLocaleString("default", { month: "short", year: "numeric" }),
        year: monthStart.getFullYear(),
        monthIndex: monthStart.getMonth(),
        count
      });
    }

    return {
      period: `${months} months`,
      data: monthlyData,
      totalGrowth: monthlyData.reduce((sum, d) => sum + d.count, 0),
      averageMonthlyGrowth: monthlyData.reduce((sum, d) => sum + d.count, 0) / months
    };
  });

// ============================================
// Guardian Operations
// ============================================

export const addGuardian = patientProcedure.input(AddGuardianSchema).handler(async ({ context, input }) => {
  const { db, logger, user } = context;
  const clinicId = context.clinic?.id;

  logger.info("Adding guardian to patient", {
    patientId: input.patientId,
    userId: input.userId
  });

  // Verify patient exists
  const patient = await db.patient.findFirst({
    where: { id: input.patientId, clinicId, isDeleted: false }
  });

  if (!patient) {
    throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
  }

  // Verify user exists
  const guardianUser = await db.user.findFirst({
    where: { id: input.userId, clinicId }
  });

  if (!guardianUser) {
    throw new ORPCError("NOT_FOUND", { message: "User not found" });
  }

  // Check if guardian relationship already exists
  const existing = await db.guardian.findUnique({
    where: {
      patientId_userId: {
        patientId: input.patientId,
        userId: input.userId
      }
    }
  });

  if (existing) {
    throw new ORPCError("CONFLICT", { message: "Guardian relationship already exists" });
  }

  // If setting as primary, unset other primary guardians
  if (input.isPrimary) {
    await db.guardian.updateMany({
      where: { patientId: input.patientId, isPrimary: true },
      data: { isPrimary: false }
    });
  }

  const guardian = await db.guardian.create({
    data: {
      ...input,
      relation: input.relation || "Unknown",
      clinicId: clinicId!
    },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      patient: true
    }
  });

  await db.auditLog.create({
    data: {
      clinicId: clinicId!,
      userId: user!.id,
      action: "CREATE",
      model: "Guardian",
      details: `Added guardian ${guardianUser.name} to patient ${patient.firstName} ${patient.lastName}`,
      level: "INFO"
    }
  });

  logger.info("Guardian added successfully", { guardianId: guardian.patientId });
  return JSON.parse(JSON.stringify(guardian));
});

export const updateGuardian = patientProcedure
  .input(
    z.object({
      patientId: z.string(),
      userId: z.string(),
      relation: z.string().optional(),
      isPrimary: z.boolean().optional(),
      phone: z.string().optional().nullable(),
      email: z.email().optional().nullable()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { patientId, userId, ...updateData } = input;
    const clinicId = context.clinic?.id;

    logger.info("Updating guardian", { patientId, userId });

    const existing = await db.guardian.findUnique({
      where: {
        patientId_userId: { patientId, userId }
      }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Guardian relationship not found" });
    }

    // If setting as primary, unset other primary guardians
    if (updateData.isPrimary) {
      await db.guardian.updateMany({
        where: { patientId, isPrimary: true, userId: { not: userId } },
        data: { isPrimary: false }
      });
    }

    const updated = await db.guardian.update({
      where: {
        patientId_userId: { patientId, userId }
      },
      data: updateData,
      include: {
        user: { select: { id: true, name: true, email: true, phone: true } },
        patient: true
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "UPDATE",
        model: "Guardian",
        details: `Updated guardian relationship for patient ${patientId}`,
        level: "INFO"
      }
    });

    logger.info("Guardian updated successfully");
    return JSON.parse(JSON.stringify(updated));
  });

export const removeGuardian = patientProcedure
  .input(z.object({ patientId: z.string(), userId: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { patientId, userId } = input;
    const clinicId = context.clinic?.id;

    logger.warn("Removing guardian from patient", { patientId, userId });

    const existing = await db.guardian.findUnique({
      where: {
        patientId_userId: { patientId, userId }
      },
      include: {
        patient: true,
        user: true
      }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Guardian relationship not found" });
    }

    await db.guardian.delete({
      where: {
        patientId_userId: { patientId, userId }
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "DELETE",
        model: "Guardian",
        details: `Removed guardian ${existing.user.name} from patient ${existing.patient.firstName} ${existing.patient.lastName}`,
        level: "WARNING"
      }
    });

    logger.info("Guardian removed successfully");
    return { success: true, message: "Guardian removed successfully" };
  });

export const listPatientGuardians = patientProcedure
  .input(z.object({ patientId: z.string() }))
  .handler(async ({ context, input }) => {
    const { db } = context;
    const { patientId } = input;
    const clinicId = context.clinic?.id;

    const guardians = await db.guardian.findMany({
      where: { patientId, clinicId },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, image: true } }
      },
      orderBy: { isPrimary: "desc" }
    });

    return JSON.parse(JSON.stringify(guardians));
  });

// ============================================
// Bulk Operations
// ============================================

export const bulkUpdatePatients = resilientPatientProcedure
  .input(
    z.object({
      patientIds: z.array(z.string()),
      doctorId: z.string().optional(),
      status: z.enum(["ACTIVE", "INACTIVE"]).optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { patientIds, ...updateData } = input;
    const clinicId = context.clinic?.id;

    logger.info("Bulk updating patients", { count: patientIds.length, updateData });

    const result = await db.patient.updateMany({
      where: {
        id: { in: patientIds },
        clinicId,
        isDeleted: false
      },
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
        action: "BULK_UPDATE",
        model: "Patient",
        details: `Bulk updated ${result.count} patients`,
        level: "INFO"
      }
    });

    return {
      success: true,
      updatedCount: result.count,
      message: `Successfully updated ${result.count} patients`
    };
  });

export const exportPatients = patientProcedure
  .input(
    z.object({
      format: z.enum(["json", "csv"]).default("json"),
      status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
      doctorId: z.string().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { format: outputFormat, status, doctorId } = input;
    const clinicId = context.clinic?.id;

    const where: Prisma.PatientWhereInput = {
      clinicId,
      isDeleted: false
    };
    if (status) where.status = status;
    if (doctorId) where.doctorId = doctorId;

    const patients = await db.patient.findMany({
      where,
      include: {
        doctor: { include: { user: { select: { name: true } } } },
        guardians: {
          include: { user: { select: { name: true } } },
          take: 1
        }
      },
      orderBy: { createdAt: "desc" }
    });

    if (outputFormat === "csv") {
      const headers = [
        "ID",
        "First Name",
        "Last Name",
        "Date of Birth",
        "Age (Years)",
        "Gender",
        "Email",
        "Phone",
        "Blood Group",
        "Status",
        "Primary Doctor",
        "Primary Guardian",
        "Created At"
      ];

      const rows = patients.map(p => [
        p.id,
        p.firstName,
        p.lastName,
        p.dateOfBirth.toISOString().split("T")[0],
        p.gender,
        p.email || "",
        p.phone || "",
        p.bloodGroup || "",
        p.status,
        p.doctor?.user?.name || "N/A",
        p.guardians[0]?.user?.name || "N/A",
        p.createdAt.toISOString()
      ]);

      const csv = [headers, ...rows].map(row => row.join(",")).join("\n");
      logger.info("Patients exported as CSV", { count: patients.length });
      return { format: "csv", data: csv };
    }

    logger.info("Patients exported as JSON", { count: patients.length });
    return { format: "json", data: JSON.parse(JSON.stringify(patients)) };
  });

// ============================================
// Helper Functions
// ============================================

async function checkPatientAccess(db: AppDb, userId: string, patientId: string): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      patient: true,
      doctor: true
    }
  });

  if (!user) return false;

  // Admin and staff have full access
  if (user.role === "admin" || user.role === "staff") return true;

  // Doctor has access to assigned patients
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

  // Check guardian access
  const guardian = await db.guardian.findFirst({
    where: { userId, patientId }
  });

  return !!guardian;
}

async function checkPatientEditAccess(db: AppDb, userId: string, patient: Patient): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { doctor: true }
  });

  if (!user) return false;

  // Admin and staff can edit
  if (user.role === "admin" || user.role === "staff") return true;

  // Doctors can edit their assigned patients
  if (user.role === "doctor" && user.doctor) {
    return patient.doctorId === user.doctor.id;
  }

  return false;
}
