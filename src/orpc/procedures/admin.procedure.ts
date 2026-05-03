// lib/orpc/admin-procedures.ts

import { ORPCError } from "@orpc/client";
import { z } from "zod";

import type { AppointmentStatus } from "../../schemas";
import { authProcedure, resilientAuthProcedure } from "../init";

// Base admin procedure - requires authentication
export const adminProcedure = authProcedure;

// Admin with retry for critical operations
export const resilientAdminProcedure = resilientAuthProcedure;

// ============================================
// Bulk Operations
// ============================================

export const bulkDeletePatients = authProcedure
  .input(
    z.object({
      patientIds: z.array(z.string())
    })
  )
  .handler(async ({ context, input }) => {
    const { user, logger, db } = context;
    const clinicId = context.clinic?.id;

    logger.info("Bulk deleting patients", {
      count: input.patientIds.length,
      userId: user?.id
    });

    const result = await db.patient.updateMany({
      where: {
        id: { in: input.patientIds },
        clinicId
      },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        status: "INACTIVE"
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "BULK_DELETE",
        model: "Patient",
        details: `Deleted ${result.count} patients`,
        level: "WARNING"
      }
    });

    logger.info("Bulk delete completed", { deletedCount: result.count });
    return { deletedCount: result.count };
  });

export const bulkUpdatePatientStatus = adminProcedure
  .input(
    z.object({
      patientIds: z.array(z.string()),
      status: z.enum(["ACTIVE", "INACTIVE", "DORMANT"])
    })
  )
  .handler(async ({ context, input }) => {
    const { logger, db } = context;
    const clinicId = context.clinic?.id;

    logger.info("Bulk updating patient status", {
      count: input.patientIds.length,
      status: input.status
    });

    const result = await db.patient.updateMany({
      where: {
        id: { in: input.patientIds },
        clinicId
      },
      data: { status: input.status }
    });

    return { updatedCount: result.count };
  });

// ============================================
// System Maintenance
// ============================================

export const getSystemHealth = adminProcedure.handler(async ({ context }) => {
  const { logger, db } = context;
  const clinicId = context.clinic?.id;

  logger.debug("Checking system health");

  const [patientCount, appointmentCount, userCount, recentErrors, storageUsage] = await Promise.all([
    db.patient.count({ where: { clinicId, isDeleted: false } }),
    db.appointment.count({ where: { clinicId, isDeleted: false } }),
    db.user.count({ where: { clinicId } }),
    db.auditLog.count({
      where: {
        clinicId,
        level: "ERROR",
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
      }
    }),
    db.file.aggregate({
      where: { clinicId },
      _sum: { size: true }
    })
  ]);

  return {
    status: "healthy",
    database: "connected",
    records: {
      patients: patientCount,
      appointments: appointmentCount,
      users: userCount
    },
    errors24h: recentErrors,
    storageUsedBytes: storageUsage._sum.size || 0,
    storageUsedMB: Math.round((storageUsage._sum.size || 0) / 1024 / 1024),
    timestamp: new Date().toISOString()
  };
});

// ============================================
// System Settings Management
// ============================================

export const updateSystemSettings = adminProcedure
  .input(
    z.object({
      theme: z.string().optional(),
      maintenanceMode: z.boolean().optional(),
      maintenanceMessage: z.string().optional(),
      maintenanceEndTime: z.coerce.date().optional(),
      features: z.record(z.string(), z.boolean()).optional(),
      notifications: z
        .object({
          email: z.boolean().optional(),
          push: z.boolean().optional(),
          sms: z.boolean().optional()
        })
        .optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { user, logger, db } = context;
    const clinicId = context.clinic?.id;

    logger.info("Updating system settings", {
      maintenanceMode: input.maintenanceMode,
      theme: input.theme
    });

    const settings = await db.systemSettings.upsert({
      where: { id: clinicId! },
      update: {
        ...input,
        updatedBy: user!.id,
        updatedAt: new Date(),
        ...(input.maintenanceMode && { maintenanceStartedAt: new Date() })
      },
      create: {
        id: clinicId!,
        clinicId: clinicId!,
        ...input,
        updatedBy: user!.id,
        ...(input.maintenanceMode && { maintenanceStartedAt: new Date() })
      }
    });

    return settings;
  });

export const getSystemSettings = adminProcedure.handler(async ({ context }) => {
  const { db } = context;
  const clinicId = context.clinic?.id;

  const settings = await db.systemSettings.findUnique({
    where: { id: clinicId! }
  });

  return settings || null;
});

// ============================================
// Backup and Export Operations
// ============================================

export const exportClinicData = adminProcedure
  .input(
    z.object({
      startDate: z.coerce.date().optional(),
      endDate: z.coerce.date().optional(),
      includeModels: z
        .array(
          z.enum(["patient", "appointment", "medicalRecords", "prescription", "payment", "doctor", "staff", "service"])
        )
        .optional(),
      format: z.enum(["json", "csv"]).default("json")
    })
  )
  .handler(async ({ context, input }) => {
    const { user, logger, db } = context;
    const clinicId = context.clinic?.id;
    const { startDate, endDate, includeModels } = input;

    logger.info("Starting clinic data export", {
      models: includeModels,
      dateRange: { startDate, endDate }
    });

    const dateFilter =
      startDate && endDate
        ? {
            createdAt: { gte: startDate, lte: endDate }
          }
        : {};

    const exportData: Record<string, unknown[]> = {};
    const modelsToExport = includeModels || [
      "patient",
      "appointment",
      "medicalRecords",
      "prescription",
      "payment",
      "doctor",
      "staff",
      "service"
    ];

    const exportPromises = [];

    if (modelsToExport.includes("patient")) {
      exportPromises.push(
        db.patient
          .findMany({
            where: { clinicId, ...dateFilter },
            include: { doctor: true, guardians: true }
          })
          .then(data => {
            exportData.patients = data;
          })
      );
    }

    if (modelsToExport.includes("appointment")) {
      exportPromises.push(
        db.appointment
          .findMany({
            where: { clinicId, ...dateFilter },
            include: { patient: true, doctor: true, service: true }
          })
          .then(data => {
            exportData.appointments = data;
          })
      );
    }

    if (modelsToExport.includes("medicalRecords")) {
      exportPromises.push(
        db.medicalRecords
          .findMany({
            where: { clinicId, ...dateFilter },
            include: { vitalSigns: true, prescriptions: true }
          })
          .then(data => {
            exportData.medicalRecords = data;
          })
      );
    }

    if (modelsToExport.includes("prescription")) {
      exportPromises.push(
        db.prescription
          .findMany({
            where: { clinicId, ...dateFilter },
            include: { prescribedItems: true }
          })
          .then(data => {
            exportData.prescriptions = data;
          })
      );
    }

    if (modelsToExport.includes("payment")) {
      exportPromises.push(
        db.payment
          .findMany({
            where: { clinicId, ...dateFilter },
            include: { appointment: true }
          })
          .then(data => {
            exportData.payments = data;
          })
      );
    }

    if (modelsToExport.includes("doctor")) {
      exportPromises.push(
        db.doctor
          .findMany({
            where: { clinicId, isDeleted: false },
            include: { workingDays: true }
          })
          .then(data => {
            exportData.doctors = data;
          })
      );
    }

    if (modelsToExport.includes("staff")) {
      exportPromises.push(
        db.staff
          .findMany({
            where: { clinicId, deletedAt: null }
          })
          .then(data => {
            exportData.staff = data;
          })
      );
    }

    if (modelsToExport.includes("service")) {
      exportPromises.push(
        db.service
          .findMany({
            where: { clinicId, isDeleted: false }
          })
          .then(data => {
            exportData.services = data;
          })
      );
    }

    await Promise.all(exportPromises);

    // Create audit log
    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "EXPORT",
        model: "ClinicData",
        details: `Exported ${Object.keys(exportData).length} model types in ${input.format} format`,
        level: "INFO"
      }
    });

    logger.info("Export completed", {
      modelCount: Object.keys(exportData).length,
      format: input.format
    });

    return exportData;
  });

// ============================================
// User Management - Admin
// ============================================

export const listAllUsersWithRoles = adminProcedure
  .input(
    z.object({
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(20),
      role: z.enum(["admin", "staff", "doctor", "patient"]).optional(),
      search: z.string().optional(),
      sortBy: z.enum(["name", "email", "createdAt", "role"]).default("createdAt"),
      sortOrder: z.enum(["asc", "desc"]).default("desc")
    })
  )
  .handler(async ({ context, input }) => {
    const { db } = context;
    const clinicId = context.clinic?.id;
    const { page, pageSize, role, search, sortBy, sortOrder } = input;

    const where = {
      clinicId: clinicId!,
      ...(role && { role }),
      ...(search && {
        OR: [
          { name: { contains: search, mode: "insensitive" as const } },
          { email: { contains: search, mode: "insensitive" as const } }
        ]
      })
    };

    const [users, total] = await Promise.all([
      db.user.findMany({
        where,
        include: {
          clinicMembers: true,
          patient: true,
          doctor: true,
          staff: true,
          userQuotas: true
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { [sortBy]: sortOrder }
      }),
      db.user.count({ where })
    ]);

    return {
      users: JSON.parse(JSON.stringify(users)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    };
  });

export const updateUserRoleAdmin = adminProcedure
  .input(
    z.object({
      userId: z.string(),
      role: z.enum(["admin", "staff", "doctor", "patient"])
    })
  )
  .handler(async ({ context, input }) => {
    const { user, logger, db } = context;
    const clinicId = context.clinic?.id;

    // Don't allow removing your own admin role
    if (input.userId === user!.id && input.role !== "admin") {
      throw new ORPCError("FORBIDDEN", {
        message: "You cannot remove your own admin role"
      });
    }

    logger.warn("Updating user role", {
      targetUserId: input.userId,
      newRole: input.role,
      performedBy: user!.id
    });

    // Update user role
    const updatedUser = await db.user.update({
      where: { id: input.userId },
      data: { role: input.role }
    });

    // Update clinic member role
    if (input.role === "admin") {
      await db.clinicMember.upsert({
        where: {
          userId_clinicId: { userId: input.userId, clinicId: clinicId! }
        },
        update: { role: input.role },
        create: {
          userId: input.userId,
          clinicId: clinicId!,
          role: input.role
        }
      });
    }

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "UPDATE_ROLE",
        model: "User",
        recordId: input.userId,
        details: `Updated role to ${input.role}`,
        level: "WARNING"
      }
    });

    return { user: JSON.parse(JSON.stringify(updatedUser)) };
  });

// ============================================
// Clinic Analytics
// ============================================

export const getClinicAnalytics = adminProcedure
  .input(
    z.object({
      period: z.enum(["day", "week", "month", "year", "custom"]).default("month"),
      startDate: z.coerce.date().optional(),
      endDate: z.coerce.date().optional(),
      metrics: z
        .array(z.enum(["revenue", "appointments", "patients", "doctors", "services", "satisfaction"]))
        .default(["revenue", "appointments", "patients"])
    })
  )
  .handler(async ({ context, input }) => {
    const { logger, db } = context;
    const clinicId = context.clinic?.id;

    let startDate = input.startDate;
    let endDate = input.endDate;

    if (!startDate || !endDate || input.period !== "custom") {
      const now = new Date();
      switch (input.period) {
        case "day":
          startDate = new Date(now.setHours(0, 0, 0, 0));
          endDate = new Date(now.setHours(23, 59, 59, 999));
          break;
        case "week":
          startDate = new Date(now.setDate(now.getDate() - 7));
          endDate = new Date();
          break;
        case "month":
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
          break;
        case "year":
          startDate = new Date(now.getFullYear(), 0, 1);
          endDate = new Date(now.getFullYear(), 11, 31);
          break;
      }
    }

    logger.debug("Generating clinic analytics", {
      period: input.period,
      startDate,
      endDate,
      metrics: input.metrics
    });

    const analytics: Record<string, unknown> = {
      period: { startDate, endDate },
      summary: {}
    };

    const promises = [];

    if (input.metrics.includes("revenue")) {
      promises.push(
        db.payment
          .aggregate({
            where: {
              clinicId,
              status: "PAID",
              paymentDate: { gte: startDate, lte: endDate }
            },
            _sum: { amountPaid: true },
            _count: true
          })
          .then(result => {
            analytics.revenue = {
              total: Number(result._sum.amountPaid) || 0,
              transactionCount: result._count || 0
            };
          })
      );
    }

    if (input.metrics.includes("appointments")) {
      promises.push(
        db.appointment
          .groupBy({
            by: ["status"],
            where: {
              clinicId,
              createdAt: { gte: startDate, lte: endDate }
            },
            _count: true
          })
          .then((result: Array<{ status: AppointmentStatus | null; _count: number }>) => {
            analytics.appointments = result;
          })
      );
    }

    if (input.metrics.includes("patients")) {
      promises.push(
        Promise.all([
          db.patient.count({
            where: {
              clinicId,
              createdAt: { gte: startDate, lte: endDate }
            }
          }),
          db.patient.count({
            where: {
              clinicId
            }
          })
        ]).then(([newPatients, activePatients]: [number, number]) => {
          analytics.patients = { new: newPatients, active: activePatients };
        })
      );
    }

    if (input.metrics.includes("doctors")) {
      promises.push(
        db.doctor
          .findMany({
            where: { clinicId, isDeleted: false },
            include: {
              _count: {
                select: { appointments: true }
              }
            },
            orderBy: { appointments: { _count: "desc" } },
            take: 5
          })
          .then(result => {
            analytics.topDoctors = result.map(d => ({
              id: d.id,
              name: d.name,
              appointmentCount: d._count.appointments
            }));
          })
      );
    }

    if (input.metrics.includes("services")) {
      promises.push(
        db.service
          .findMany({
            where: { clinicId, isDeleted: false },
            include: {
              appointments: {
                where: { createdAt: { gte: startDate, lte: endDate } }
              }
            },
            orderBy: { appointments: { _count: "desc" } },
            take: 5
          })
          .then(result => {
            analytics.popularServices = result.map(s => ({
              id: s.id,
              name: s.serviceName,
              count: s.appointments.length,
              revenue: Number(s.price) * s.appointments.length
            }));
          })
      );
    }

    await Promise.all(promises);

    const revenue = analytics.revenue as { total: number } | undefined;
    const appointments = analytics.appointments as Array<{ status: string; _count: number }> | undefined;

    analytics.summary = {
      totalRevenue: revenue?.total || 0,
      totalAppointments: appointments?.reduce((sum, a) => sum + a._count, 0) || 0,
      completionRate: appointments
        ? Math.round(
            ((appointments.find(a => a.status === "COMPLETED")?._count || 0) /
              (appointments.reduce((sum, a) => sum + a._count, 0) || 1)) *
              100
          )
        : 0
    };

    return analytics;
  });

// ============================================
// Database Maintenance
// ============================================

export const cleanupOldData = resilientAdminProcedure
  .input(
    z.object({
      retentionDays: z.number().int().min(30).max(365).default(90),
      softDeleteOnly: z.boolean().default(true),
      models: z
        .array(z.enum(["auditLogs", "notifications", "verifications", "sessions", "files"]))
        .default(["auditLogs", "notifications", "verifications", "sessions"])
    })
  )
  .handler(async ({ context, input }) => {
    const { user, logger, db } = context;
    const clinicId = context.clinic?.id;
    const cutoffDate = new Date(Date.now() - input.retentionDays * 24 * 60 * 60 * 1000);

    logger.warn("Starting data cleanup", {
      retentionDays: input.retentionDays,
      models: input.models,
      cutoffDate
    });

    const results: Record<string, number> = {};

    if (input.models.includes("auditLogs")) {
      const result = await db.auditLog.updateMany({
        where: {
          clinicId,
          createdAt: { lt: cutoffDate },
          level: { not: "ARCHIVED" }
        },
        data: { level: "ARCHIVED" }
      });
      results.auditLogs = result.count;
    }

    if (input.models.includes("notifications")) {
      const result = await db.notification.updateMany({
        where: {
          clinicId,
          createdAt: { lt: cutoffDate },
          read: true
        },
        data: { type: "ARCHIVED" }
      });
      results.notifications = result.count;
    }

    if (input.models.includes("verifications")) {
      const result = await db.verification.deleteMany({
        where: {
          expiresAt: { lt: new Date() }
        }
      });
      results.verifications = result.count;
    }

    if (input.models.includes("sessions")) {
      const result = await db.session.deleteMany({
        where: {
          expiresAt: { lt: new Date() }
        }
      });
      results.sessions = result.count;
    }

    if (input.models.includes("files") && !input.softDeleteOnly) {
      const result = await db.file.deleteMany({
        where: {
          clinicId,
          createdAt: { lt: cutoffDate }
        }
      });
      results.files = result.count;
    }

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "CLEANUP",
        model: "System",
        details: `Cleaned up data older than ${input.retentionDays} days. Removed: ${JSON.stringify(results)}`,
        level: "INFO"
      }
    });

    logger.info("Cleanup completed", results);
    return { results, retentionDays: input.retentionDays };
  });

// ============================================
// Rate Limit Management
// ============================================

export const getRateLimits = adminProcedure
  .input(
    z.object({
      limit: z.number().int().min(1).max(100).default(50),
      offset: z.number().int().min(0).default(0)
    })
  )
  .handler(async ({ context, input }) => {
    const { db } = context;
    const clinicId = context.clinic?.id;

    const [rateLimits, total] = await Promise.all([
      db.rateLimit.findMany({
        where: { clinicId },
        orderBy: { lastRequest: "desc" },
        take: input.limit,
        skip: input.offset
      }),
      db.rateLimit.count({ where: { clinicId } })
    ]);

    return {
      rateLimits: JSON.parse(JSON.stringify(rateLimits)),
      pagination: {
        limit: input.limit,
        offset: input.offset,
        total
      }
    };
  });

export const resetRateLimits = adminProcedure
  .input(
    z.object({
      key: z.string().optional(),
      userId: z.string().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { user, logger, db } = context;
    const clinicId = context.clinic?.id;

    logger.warn("Resetting rate limits", { key: input.key, userId: input.userId });

    if (input.key) {
      await db.rateLimit.deleteMany({
        where: { clinicId, key: input.key }
      });
    } else if (input.userId) {
      await db.rateLimit.deleteMany({
        where: { clinicId, key: { startsWith: `user:${input.userId}` } }
      });
    } else {
      await db.rateLimit.deleteMany({
        where: { clinicId }
      });
    }

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "RESET_RATE_LIMITS",
        model: "System",
        details: `Reset rate limits for ${input.key || input.userId || "all"}`,
        level: "WARNING"
      }
    });

    return { success: true, message: "Rate limits reset successfully" };
  });
