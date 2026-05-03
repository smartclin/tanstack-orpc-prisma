// lib/orpc/procedures/user-procedures.ts
import { ORPCError } from "@orpc/client";
import { z } from "zod";

import { auth } from "@/lib/auth";
import type { Prisma } from "@/prisma/client";

import { UserRole } from "../../types/prisma";
import { adminProcedure, authProcedure } from "../init";

// Base user procedure (requires auth)
export const userProcedure = authProcedure;

// Admin user procedure
export const adminUserProcedure = adminProcedure;

// ============================================
// Core User Operations
// ============================================

export const createUser = adminUserProcedure
  .input(
    z.object({
      email: z.email(),
      name: z.string(),
      role: z.enum(["admin", "doctor", "staff", "patient"]).default("staff"),
      password: z.string().min(6).default("password")
    })
  )
  .handler(async ({ context, input }) => {
    const { logger, clinic } = context;
    const { email, name, role, password } = input;
    const clinicId = clinic?.id;

    logger.info("Creating new user", { email, role });

    try {
      const { user } = await auth.api.createUser({
        body: {
          email,
          name,
          password,
          role: role === "admin" ? "admin" : "user",
          data: {
            role,
            clinicId,
            isAdmin: role === "admin"
          }
        },
        headers: context.headers || {}
      });

      logger.info("User created successfully", { userId: user.id });
      return JSON.parse(JSON.stringify(user));
    } catch (error) {
      logger.error("Failed to create user", { error, email });
      throw new ORPCError("INTERNAL_SERVER_ERROR", {
        message: error instanceof Error ? error.message : "Failed to create user"
      });
    }
  });

export const listUsers = adminUserProcedure
  .input(
    z.object({
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(20),
      search: z.string().optional(),
      role: z.enum(["admin", "doctor", "staff", "patient"]).optional(),
      isAdmin: z.boolean().optional(),
      fromDate: z.coerce.date().optional(),
      toDate: z.coerce.date().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { page, pageSize, search, role, isAdmin, fromDate, toDate } = input;
    const clinicId = context.clinic?.id;

    logger.debug("Listing users", { page, pageSize, filters: { role, isAdmin } });

    const where: Prisma.UserWhereInput = {
      clinicId
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } }
      ];
    }

    if (role) {
      where.role = role;
    }

    if (isAdmin !== undefined) {
      where.isAdmin = isAdmin;
    }

    if (fromDate && toDate) {
      where.createdAt = { gte: fromDate, lte: toDate };
    }

    const [users, total] = await Promise.all([
      db.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isAdmin: true,
          emailVerified: true,
          createdAt: true,
          updatedAt: true,
          image: true,
          doctor: {
            select: {
              id: true,
              specialization: true
            }
          },
          patient: {
            select: {
              id: true,
              firstName: true,
              lastName: true
            }
          }
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: "desc" }
      }),
      db.user.count({ where })
    ]);

    logger.debug("Users listed successfully", { total });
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

export const getUserCount = adminUserProcedure.handler(async ({ context }) => {
  const { db } = context;
  const clinicId = context.clinic?.id;

  const [totalUsers, activeUsers, adminCount, doctorCount, staffCount, patientCount] = await Promise.all([
    db.user.count({ where: { clinicId } }),
    db.user.count({ where: { clinicId, isAdmin: true } }),
    db.user.count({ where: { clinicId, role: "admin" } }),
    db.user.count({ where: { clinicId, role: "doctor" } }),
    db.user.count({ where: { clinicId, role: "staff" } }),
    db.user.count({ where: { clinicId, role: "patient" } })
  ]);

  return {
    total: totalUsers,
    active: activeUsers,
    inactive: totalUsers - activeUsers,
    byRole: {
      admin: adminCount,
      doctor: doctorCount,
      staff: staffCount,
      patient: patientCount
    }
  };
});

export const getUserById = adminUserProcedure
  .input(z.object({ userId: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { userId } = input;
    const clinicId = context.clinic?.id;

    logger.debug("Getting user by ID", { userId });

    const user = await db.user.findFirst({
      where: { id: userId, clinicId },
      include: {
        doctor: {
          include: {
            user: { select: { name: true, email: true } },
            workingDays: true
          }
        },
        patient: {
          include: {
            guardians: { include: { user: true } },
            doctor: { include: { user: { select: { name: true } } } }
          }
        },
        clinicMembers: {
          include: { clinic: true }
        },
        sessions: {
          select: {
            id: true,
            expiresAt: true,
            createdAt: true,
            userAgent: true
          }
        }
      }
    });

    if (!user) {
      throw new ORPCError("NOT_FOUND", { message: "User not found" });
    }

    logger.debug("User retrieved successfully", { userId });
    return JSON.parse(JSON.stringify(user));
  });

export const updateUser = adminUserProcedure
  .input(
    z.object({
      userId: z.string(),
      name: z.string().optional(),
      email: z.email().optional(),
      role: z.enum(["admin", "doctor", "staff", "patient"]).optional(),
      isAdmin: z.boolean().optional(),
      image: z.string().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { userId, ...updateData } = input;
    const clinicId = context.clinic?.id;

    logger.info("Updating user", { userId, updateData });

    const existing = await db.user.findFirst({
      where: { id: userId, clinicId }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "User not found" });
    }

    // Check for email duplication if updating email
    if (updateData.email && updateData.email !== existing.email) {
      const duplicate = await db.user.findFirst({
        where: {
          email: updateData.email,
          id: { not: userId },
          clinicId
        }
      });

      if (duplicate) {
        throw new ORPCError("CONFLICT", { message: "User with this email already exists" });
      }
    }

    const updated = await db.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isAdmin: true,
        image: true,
        updatedAt: true
      }
    });

    // Audit log
    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: context.user!.id,
        action: "UPDATE",
        model: "User",
        recordId: userId,
        details: `Updated user ${existing.name}`,
        level: "INFO"
      }
    });

    logger.info("User updated successfully", { userId });
    return JSON.parse(JSON.stringify(updated));
  });

export const deleteUser = adminUserProcedure
  .input(z.object({ userId: z.string(), reason: z.string().optional() }))
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { userId, reason } = input;
    const clinicId = context.clinic?.id;

    logger.warn("Deleting user", { userId, reason });

    const existing = await db.user.findFirst({
      where: { id: userId, clinicId },
      include: {
        doctor: true,
        patient: true
      }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "User not found" });
    }

    // Check if user is associated with any records
    if (existing.doctor) {
      const appointmentsCount = await db.appointment.count({
        where: { doctorId: existing.doctor.id }
      });

      if (appointmentsCount > 0) {
        throw new ORPCError("CONFLICT", {
          message: `Cannot delete user with ${appointmentsCount} associated appointments. Please reassign or delete them first.`
        });
      }
    }

    if (existing.patient) {
      const appointmentsCount = await db.appointment.count({
        where: { patientId: existing.patient.id }
      });

      if (appointmentsCount > 0) {
        throw new ORPCError("CONFLICT", {
          message: `Cannot delete user with ${appointmentsCount} associated appointments. Please reassign or delete them first.`
        });
      }
    }

    // Soft delete instead of hard delete
    await db.user.update({
      where: { id: userId },
      data: {
        isAdmin: false,
        deletedAt: new Date(),
        deletedById: context.user?.id,
        deletionReason: reason
      }
    });

    // Revoke all sessions
    try {
      await auth.api.revokeUserSessions({
        body: { userId },
        headers: context.headers || {}
      });
    } catch (error) {
      logger.warn("Failed to revoke user sessions", { userId, error });
    }

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: context.user!.id,
        action: "DELETE",
        model: "User",
        recordId: userId,
        details: `Deleted user ${existing.name}${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    logger.info("User deleted successfully", { userId });
    return { success: true, message: "User deleted successfully" };
  });

// ============================================
// User Account & Session Management
// ============================================

export const listUserAccounts = adminUserProcedure.handler(async ({ context }) => {
  const { logger } = context;

  logger.debug("Listing user accounts");

  try {
    const accounts = await auth.api.listUserAccounts({
      headers: context.headers || {}
    });

    return JSON.parse(JSON.stringify(accounts));
  } catch (error) {
    logger.error("Failed to list user accounts", { error });
    throw new ORPCError("INTERNAL_SERVER_ERROR", {
      message: error instanceof Error ? error.message : "Failed to list user accounts"
    });
  }
});

export const listUserSessions = adminUserProcedure
  .input(z.object({ userId: z.string() }))
  .handler(async ({ context, input }) => {
    const { logger } = context;
    const { userId } = input;

    logger.debug("Listing user sessions", { userId });

    try {
      const { sessions } = await auth.api.listUserSessions({
        body: { userId },
        headers: context.headers || {}
      });

      return JSON.parse(JSON.stringify(sessions));
    } catch (error) {
      logger.error("Failed to list user sessions", { userId, error });
      throw new ORPCError("INTERNAL_SERVER_ERROR", {
        message: error instanceof Error ? error.message : "Failed to list user sessions"
      });
    }
  });

export const setUserRole = adminUserProcedure
  .input(
    z.object({
      userId: z.string(),
      role: UserRole
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { userId, role } = input;
    const clinicId = context.clinic?.id;

    logger.info("Setting user role", { userId, role });

    const existing = await db.user.findFirst({
      where: { id: userId, clinicId }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "User not found" });
    }

    const mappedRole = role === "admin" ? "admin" : "user";

    try {
      await auth.api.setRole({
        body: {
          role: mappedRole,
          userId
        },
        headers: context.headers || {}
      });

      // Update local user role
      await db.user.update({
        where: { id: userId },
        data: { role: role as UserRole }
      });

      await db.auditLog.create({
        data: {
          clinicId: clinicId!,
          userId: context.user!.id,
          action: "UPDATE_ROLE",
          model: "User",
          recordId: userId,
          details: `Changed user role to ${role}`,
          level: "INFO"
        }
      });

      logger.info("User role updated successfully", { userId, role });
      return { success: true, message: `User role updated to ${role}` };
    } catch (error) {
      logger.error("Failed to set user role", { userId, role, error });
      throw new ORPCError("INTERNAL_SERVER_ERROR", {
        message: error instanceof Error ? error.message : "Failed to set user role"
      });
    }
  });

export const banUser = adminUserProcedure
  .input(z.object({ userId: z.string(), reason: z.string().optional() }))
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { userId, reason } = input;
    const clinicId = context.clinic?.id;

    logger.warn("Banning user", { userId, reason });

    const existing = await db.user.findFirst({
      where: { id: userId, clinicId }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "User not found" });
    }

    if (existing.role === "admin") {
      throw new ORPCError("FORBIDDEN", { message: "Cannot ban an admin user" });
    }

    try {
      await auth.api.banUser({
        body: { userId },
        headers: context.headers || {}
      });

      await db.user.update({
        where: { id: userId },
        data: {
          isAdmin: false,
          bannedAt: new Date(),
          bannedById: context.user?.id,
          bannedReason: reason
        }
      });

      // Revoke all sessions
      await auth.api.revokeUserSessions({
        body: { userId },
        headers: context.headers || {}
      });

      await db.auditLog.create({
        data: {
          clinicId: clinicId!,
          userId: context.user!.id,
          action: "BAN",
          model: "User",
          recordId: userId,
          details: `Banned user ${existing.name}${reason ? `: ${reason}` : ""}`,
          level: "WARNING"
        }
      });

      logger.info("User banned successfully", { userId });
      return { success: true, message: "User banned successfully" };
    } catch (error) {
      logger.error("Failed to ban user", { userId, error });
      throw new ORPCError("INTERNAL_SERVER_ERROR", {
        message: error instanceof Error ? error.message : "Failed to ban user"
      });
    }
  });

export const unbanUser = adminUserProcedure
  .input(z.object({ userId: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { userId } = input;
    const clinicId = context.clinic?.id;

    logger.info("Unbanning user", { userId });

    const existing = await db.user.findFirst({
      where: { id: userId, clinicId }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "User not found" });
    }

    try {
      await auth.api.unbanUser({
        body: { userId },
        headers: context.headers || {}
      });

      await db.user.update({
        where: { id: userId },
        data: {
          isAdmin: true,
          bannedAt: null,
          bannedById: null,
          bannedReason: null
        }
      });

      await db.auditLog.create({
        data: {
          clinicId: clinicId!,
          userId: context.user!.id,
          action: "UNBAN",
          model: "User",
          recordId: userId,
          details: `Unbanned user ${existing.name}`,
          level: "INFO"
        }
      });

      logger.info("User unbanned successfully", { userId });
      return { success: true, message: "User unbanned successfully" };
    } catch (error) {
      logger.error("Failed to unban user", { userId, error });
      throw new ORPCError("INTERNAL_SERVER_ERROR", {
        message: error instanceof Error ? error.message : "Failed to unban user"
      });
    }
  });

export const revokeUserSession = adminUserProcedure
  .input(z.object({ sessionToken: z.string() }))
  .handler(async ({ context, input }) => {
    const { logger } = context;
    const { sessionToken } = input;

    logger.info("Revoking user session", { sessionToken });

    try {
      await auth.api.revokeUserSession({
        body: { sessionToken },
        headers: context.headers || {}
      });

      logger.info("User session revoked successfully", { sessionToken });
      return { success: true, message: "Session revoked successfully" };
    } catch (error) {
      logger.error("Failed to revoke user session", { sessionToken, error });
      throw new ORPCError("INTERNAL_SERVER_ERROR", {
        message: error instanceof Error ? error.message : "Failed to revoke user session"
      });
    }
  });

export const revokeAllUserSessions = adminUserProcedure
  .input(z.object({ userId: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { userId } = input;
    const clinicId = context.clinic?.id;

    logger.info("Revoking all user sessions", { userId });

    const existing = await db.user.findFirst({
      where: { id: userId, clinicId }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "User not found" });
    }

    try {
      await auth.api.revokeUserSessions({
        body: { userId },
        headers: context.headers || {}
      });

      await db.auditLog.create({
        data: {
          clinicId: clinicId!,
          userId: context.user!.id,
          action: "REVOKE_SESSIONS",
          model: "User",
          recordId: userId,
          details: `Revoked all sessions for user ${existing.name}`,
          level: "WARNING"
        }
      });

      logger.info("All user sessions revoked successfully", { userId });
      return { success: true, message: "All sessions revoked successfully" };
    } catch (error) {
      logger.error("Failed to revoke all user sessions", { userId, error });
      throw new ORPCError("INTERNAL_SERVER_ERROR", {
        message: error instanceof Error ? error.message : "Failed to revoke user sessions"
      });
    }
  });

// ============================================
// Bulk Operations
// ============================================

export const bulkUpdateUsers = adminUserProcedure
  .input(
    z.object({
      userIds: z.array(z.string()),
      role: z.enum(["admin", "doctor", "staff", "patient"]).optional(),
      isAdmin: z.boolean().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { userIds, ...updateData } = input;
    const clinicId = context.clinic?.id;

    logger.info("Bulk updating users", { count: userIds.length, updateData });

    const result = await db.user.updateMany({
      where: {
        id: { in: userIds },
        clinicId,
        role: { not: "admin" } // Prevent bulk updating admins
      },
      data: {
        ...updateData,
        updatedAt: new Date()
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: context.user!.id,
        action: "BULK_UPDATE",
        model: "User",
        details: `Bulk updated ${result.count} users`,
        level: "INFO"
      }
    });

    logger.info("Bulk user update completed", { updatedCount: result.count });
    return {
      success: true,
      updatedCount: result.count,
      message: `Successfully updated ${result.count} users`
    };
  });

export const bulkDeleteUsers = adminUserProcedure
  .input(
    z.object({
      userIds: z.array(z.string()),
      reason: z.string().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { userIds, reason } = input;
    const clinicId = context.clinic?.id;

    logger.warn("Bulk deleting users", { count: userIds.length, reason });

    // Check for admins in the list
    const admins = await db.user.findMany({
      where: {
        id: { in: userIds },
        role: "admin"
      },
      select: { id: true }
    });

    if (admins.length > 0) {
      throw new ORPCError("FORBIDDEN", {
        message: `Cannot delete ${admins.length} admin user(s). Remove admins from selection and try again.`
      });
    }

    const result = await db.user.updateMany({
      where: {
        id: { in: userIds },
        clinicId
      },
      data: {
        isAdmin: false,
        deletedAt: new Date(),
        deletedById: context.user?.id,
        deletionReason: reason || "Bulk deletion by admin"
      }
    });

    // Revoke sessions for all deleted users
    for (const userId of userIds) {
      try {
        await auth.api.revokeUserSessions({
          body: { userId },
          headers: context.headers || {}
        });
      } catch (error) {
        logger.warn("Failed to revoke sessions for user", { userId, error });
      }
    }

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: context.user!.id,
        action: "BULK_DELETE",
        model: "User",
        details: `Bulk deleted ${result.count} users${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    logger.info("Bulk user deletion completed", { deletedCount: result.count });
    return {
      success: true,
      deletedCount: result.count,
      message: `Successfully deleted ${result.count} users`
    };
  });

// ============================================
// Export
// ============================================

export const exportUsers = adminUserProcedure
  .input(
    z.object({
      format: z.enum(["json", "csv"]).default("json"),
      role: z.enum(["admin", "doctor", "staff", "patient"]).optional(),
      isAdmin: z.boolean().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { format: outputFormat, role, isAdmin } = input;
    const clinicId = context.clinic?.id;

    const where: Prisma.UserWhereInput = {
      clinicId
    };
    if (role) where.role = role;
    if (isAdmin !== undefined) where.isAdmin = isAdmin;

    const users = await db.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isAdmin: true,
        emailVerified: true,
        createdAt: true,
        updatedAt: true,
        doctor: {
          select: { specialty: true }
        },
        patient: {
          select: { firstName: true, lastName: true }
        }
      },
      orderBy: { createdAt: "desc" }
    });

    if (outputFormat === "csv") {
      const headers = ["ID", "Name", "Email", "Role", "Status", "Email Verified", "Specialization", "Created At"];
      const rows = users.map(u => [
        u.id,
        u.name,
        u.email,
        u.role,
        u.isAdmin ? "Active" : "Inactive",
        u.emailVerified ? "Yes" : "No",
        u.doctor?.specialty || u.patient ? `${u.patient?.firstName} ${u.patient?.lastName}` || "N/A" : "N/A",
        u.createdAt.toISOString()
      ]);

      const csv = [headers, ...rows].map(row => row.join(",")).join("\n");
      logger.info("Users exported as CSV", { count: users.length });
      return { format: "csv", data: csv };
    }

    logger.info("Users exported as JSON", { count: users.length });
    return { format: "json", data: JSON.parse(JSON.stringify(users)) };
  });
