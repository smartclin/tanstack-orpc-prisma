// lib/orpc/appointment-procedures.ts
import { ORPCError } from "@orpc/client";
import { addMinutes, endOfDay, format, parse, startOfDay } from "date-fns";
import { z } from "zod";

import type { Prisma } from "../../generated/prisma/client";
import {
  BulkUpdateAppointmentsSchema,
  CheckAvailabilitySchema,
  CreateAppointmentSchema,
  GetAppointmentStatsSchema,
  ListAppointmentsSchema,
  UpdateAppointmentSchema,
  UpdateAppointmentStatusSchema
} from "../../schemas";
import { authProcedure, resilientAuthProcedure } from "../init";
// Base appointment procedure (requires auth)
export const appointmentProcedure = authProcedure;

// Resilient appointment procedure for critical operations
export const resilientAppointmentProcedure = resilientAuthProcedure;

// ============================================
// Core Appointment Operations
// ============================================
export const checkDoctorAvailability = authProcedure
  .input(CheckAvailabilitySchema)
  .handler(async ({ context, input }) => {
    const { db, logger, clinic } = context;
    const { doctorId, appointmentDate, duration } = input;
    const clinicId = clinic?.id;

    if (!clinicId) {
      throw new Error("Clinic context is missing");
    }

    const date = new Date(appointmentDate);
    const dayStart = startOfDay(date);
    const dayEnd = endOfDay(date);

    logger?.debug("Checking doctor availability", { doctorId, date });

    // 1. Get Doctor and Working Days
    const doctor = await db.doctor.findFirst({
      where: { id: doctorId, clinicId },
      include: { workingDays: true }
    });

    if (!doctor) {
      throw new Error("Doctor not found");
    }

    // 2. Validate Working Day
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const workingDay = doctor.workingDays.find(wd => wd.day === days[date.getDay()]);

    if (!workingDay) {
      return { available: false, reason: "Doctor not working on this day" };
    }

    // 3. Get existing appointments for the day
    const existingAppointments = await db.appointment.findMany({
      where: {
        clinicId,
        doctorId,
        isDeleted: false,
        status: { notIn: ["CANCELLED", "NO_SHOW"] },
        appointmentDate: { gte: dayStart, lte: dayEnd }
      },
      orderBy: { appointmentDate: "asc" }
    });

    // 4. Generate Slots
    const workingStart = parse(workingDay.startTime, "HH:mm", date);
    const workingEnd = parse(workingDay.endTime, "HH:mm", date);

    const availableSlots = [];
    let currentSlot = workingStart;

    while (addMinutes(currentSlot, duration) <= workingEnd) {
      const slotEnd = addMinutes(currentSlot, duration);

      // Check if this specific slot overlaps with any existing appointment
      const isBooked = existingAppointments?.some(apt => {
        const aptStart = new Date(apt.appointmentDate);
        const aptEnd = addMinutes(aptStart, apt.duration ?? 30);

        // Overlap logic: (StartA < EndB) && (EndA > StartB)
        return currentSlot < aptEnd && slotEnd > aptStart;
      });

      if (!isBooked) {
        availableSlots.push({
          startTime: format(currentSlot, "HH:mm"),
          endTime: format(slotEnd, "HH:mm")
        });
      }

      // Increment by 30 mins
      currentSlot = addMinutes(currentSlot, 30);
    }

    return {
      doctorId,
      date: format(date, "yyyy-MM-dd"),
      available: availableSlots.length > 0,
      availableSlots
    };
  });

export const createAppointment = appointmentProcedure
  .input(CreateAppointmentSchema)
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { patientId, doctorId, appointmentDate, time, duration, ...rest } = input;
    const clinicId = context.clinic?.id;
    logger?.info("Creating new appointment", {
      patientId,
      doctorId,
      appointmentDate,
      time,
      duration
    });

    // Parse time string to Date object
    const [hours, minutes] = time.split(":").map(Number);
    const appointmentDateTime = new Date(appointmentDate);
    appointmentDateTime.setHours(hours, minutes, 0, 0);

    const endTime = addMinutes(appointmentDateTime, duration);

    // Check for double booking
    const conflictingAppointment = await db.appointment.findFirst({
      where: {
        clinicId,
        doctorId,
        isDeleted: false,
        status: { notIn: ["CANCELLED", "NO_SHOW", "COMPLETED"] },
        appointmentDate: {
          gte: appointmentDateTime,
          lt: endTime
        }
      }
    });

    if (conflictingAppointment) {
      logger.warn("Double booking detected", { doctorId, appointmentDateTime });
      throw new ORPCError("CONFLICT", {
        message: "Doctor already has an appointment scheduled at this time"
      });
    }

    // Check patient exists
    const patient = await db.patient.findFirst({
      where: { id: patientId, clinicId, isDeleted: false }
    });

    if (!patient) {
      throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
    }

    // Check doctor exists
    const doctor = await db.doctor.findFirst({
      where: { id: doctorId, clinicId, isDeleted: false }
    });

    if (!doctor) {
      throw new ORPCError("NOT_FOUND", { message: "Doctor not found" });
    }

    // Create appointment
    const appointment = await db.appointment.create({
      data: {
        clinicId: clinicId!,
        patientId,
        doctorId,
        appointmentDate: appointmentDateTime,
        endTime,
        duration,
        status: "SCHEDULED",
        ...rest,
        createdById: user?.id
      },
      include: {
        patient: {
          include: { user: { select: { name: true, email: true, phone: true } } }
        },
        doctor: {
          include: { user: { select: { name: true, email: true, phone: true } } }
        },
        service: true
      }
    });

    // Create notification for patient
    await db.notification.create({
      data: {
        clinicId: clinicId!,
        userId: patient.userId!,
        title: "New Appointment Scheduled",
        message: `Your appointment with Dr. ${doctor.name} has been scheduled for ${format(appointmentDateTime, "PPP")} at ${time}`,
        type: "info",
        metadata: { appointmentId: appointment.id }
      }
    });

    // Create notification for doctor
    await db.notification.create({
      data: {
        clinicId: clinicId!,
        userId: doctor.userId!,
        title: "New Appointment",
        message: `New appointment scheduled with patient ${patient.firstName} ${patient.lastName} at ${time}`,
        type: "info",
        metadata: { appointmentId: appointment.id }
      }
    });

    // Audit log
    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "CREATE",
        model: "Appointment",
        recordId: appointment?.id ?? "",
        details: `Created appointment for patient ${patient.firstName} ${patient.lastName} with Dr. ${doctor.name}`,
        level: "INFO"
      }
    });

    logger.info("Appointment created successfully", { appointmentId: appointment.id });
    return JSON.parse(JSON.stringify(appointment));
  });

export const listAppointments = appointmentProcedure
  .input(ListAppointmentsSchema)
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    // Removed 'priority' as it does not exist on the type.
    const { page, pageSize, date, startDate, endDate, status, doctorId, patientId, type, search } = input;
    const clinicId = context.clinic?.id;

    logger?.debug("Listing appointments", { page, pageSize, filters: { status, doctorId, patientId } });

    const where: Prisma.AppointmentWhereInput = {
      clinicId,
      isDeleted: false
    };

    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      where.appointmentDate = { gte: startOfDay, lte: endOfDay };
    }

    if (startDate && endDate) {
      where.appointmentDate = { gte: startDate, lte: endDate };
    }

    if (status) where.status = status;
    if (doctorId) where.doctorId = doctorId;
    if (patientId) where.patientId = patientId;
    if (type) where.type = type;

    if (search) {
      where.OR = [
        { patient: { user: { name: { contains: search, mode: "insensitive" } } } },
        { doctor: { user: { name: { contains: search, mode: "insensitive" } } } },
        { reason: { contains: search, mode: "insensitive" } }
      ];
    }

    const [appointments, total] = await Promise.all([
      db.appointment.findMany({
        where,
        include: {
          patient: {
            include: { user: { select: { name: true, email: true, phone: true } } }
          },
          doctor: {
            include: { user: { select: { name: true, email: true, phone: true } } }
          },
          service: true,
          payments: {
            where: { status: "PAID" },
            select: { amountPaid: true, paymentDate: true }
          }
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { appointmentDate: "asc" }
      }),
      db.appointment.count({ where })
    ]);

    return {
      appointments: JSON.parse(JSON.stringify(appointments)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil((total ?? 0) / pageSize)
      }
    };
  });

export const getAppointmentById = appointmentProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { id } = input;
    const clinicId = context.clinic?.id;
    const appointment = await db.appointment.findFirst({
      where: { id, clinicId, isDeleted: false },
      include: {
        patient: {
          include: {
            user: { select: { name: true, email: true, phone: true, image: true } },
            guardians: { include: { user: true } }
          }
        },
        doctor: {
          include: { user: { select: { name: true, email: true, phone: true, image: true } } }
        },
        service: true,
        medical: {
          include: {
            vitalSigns: true,
            prescriptions: true,
            labTest: true
          }
        },
        encounters: {
          // Removed 'user' as it does not exist on DiagnosisInclude type.
          orderBy: { createdAt: "desc" }
        },
        payments: {
          include: { paymentMethod: true },
          orderBy: { paymentDate: "desc" }
        },
        bills: true
      }
    });

    if (!appointment) {
      throw new ORPCError("NOT_FOUND", { message: "Appointment not found" });
    }

    logger?.debug("Retrieved appointment details", { appointmentId: id });
    return JSON.parse(JSON.stringify(appointment));
  });

export const updateAppointment = appointmentProcedure
  .input(UpdateAppointmentSchema)
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { id, ...updateData } = input;
    const clinicId = context.clinic?.id;

    logger?.info("Updating appointment", { appointmentId: id });

    // Get existing appointment
    const existing = await db.appointment.findFirst({
      where: { id, clinicId, isDeleted: false },
      include: { patient: { include: { user: true } }, doctor: { include: { user: true } } }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Appointment not found" });
    }

    // Handle date/time changes
    if (updateData.appointmentDate || updateData.time) {
      let newDateTime = existing.appointmentDate;

      if (updateData.appointmentDate) {
        newDateTime = new Date(updateData.appointmentDate);
        newDateTime.setHours(existing.appointmentDate.getHours(), existing.appointmentDate.getMinutes(), 0, 0);
      }

      if (updateData.time) {
        const [hours, minutes] = updateData.time.split(":").map(Number);
        newDateTime.setHours(hours, minutes, 0, 0);
      }

      const duration = updateData.duration || existing.duration || 30; // Default to 30 if null
      const endTime = addMinutes(newDateTime, duration ?? 30);

      // Check for conflicts with other appointments
      const conflictingAppointment = await db.appointment.findFirst({
        where: {
          clinicId,
          doctorId: updateData.doctorId || existing.doctorId,
          id: { not: id },
          isDeleted: false,
          status: { notIn: ["CANCELLED", "NO_SHOW", "COMPLETED"] },
          appointmentDate: {
            gte: newDateTime,
            lt: endTime
          }
        }
      });

      if (conflictingAppointment) {
        throw new ORPCError("CONFLICT", {
          message: "This time slot is no longer available"
        });
      }

      updateData.appointmentDate = newDateTime;
      // Property 'endTime' does not exist on type '{ doctorId?: string | undefined; serviceId?: string | undefined; appointmentDate?: Date | undefined; time?: string | undefined; type?: "CONSULTATION" | "VACCINATION" | "PROCEDURE" | ... 5 more ... | undefined; reason?: string | undefined; note?: string | undefined; duration?: number | undefined; }'.
    }

    const updated = await db.appointment.update({
      where: { id },
      data: {
        ...updateData,
        updatedById: user?.id,
        updatedAt: new Date()
      },
      include: {
        patient: { include: { user: true } },
        doctor: { include: { user: true } },
        service: true
      }
    });

    // Notify patient of changes
    if (updateData.appointmentDate || updateData.time) {
      await db.notification.create({
        data: {
          clinicId: clinicId!,
          userId: existing.patient.userId!,
          title: "Appointment Rescheduled",
          message: `Your appointment has been rescheduled to ${format(updated?.appointmentDate, "PPP")} at ${format(updated?.appointmentDate, "p")}`,
          type: "warning",
          metadata: { appointmentId: id }
        }
      });
    }

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "UPDATE",
        model: "Appointment",
        recordId: id,
        details: "Updated appointment details",
        level: "INFO"
      }
    });

    logger.info("Appointment updated successfully", { appointmentId: id });
    return JSON.parse(JSON.stringify(updated));
  });

export const updateAppointmentStatus = appointmentProcedure
  .input(UpdateAppointmentStatusSchema)
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { id, status, note, cancellationReason, rescheduledTo } = input;
    const clinicId = context.clinic?.id;

    logger?.info("Updating appointment status", { appointmentId: id, status });

    const existing = await db.appointment.findFirst({
      where: { id, clinicId, isDeleted: false },
      include: {
        patient: { include: { user: true } },
        doctor: { include: { user: true } }
      }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Appointment not found" });
    }

    const updateData: Prisma.AppointmentUpdateInput = {
      status,
      note,
      ...(cancellationReason && { cancellationReason })
    };

    const now = new Date();

    switch (status) {
      case "CANCELLED":
        updateData.deletedAt = now;
        updateData.status = "CANCELLED";
        break;

      case "COMPLETED":
        updateData.status = "COMPLETED";
        updateData.updatedAt = now;
        break;

      case "NO_SHOW":
        updateData.status = "NO_SHOW";
        updateData.updatedAt = now;
        break;

      case "PENDING":
        if (rescheduledTo) {
          updateData.updatedAt = existing.appointmentDate;
          updateData.appointmentDate = rescheduledTo;
        }
        break;

      default:
        // Handle unexpected status values here if necessary
        break;
    }
    const updated = await db.appointment.update({
      where: { id },
      data: updateData,
      include: {
        patient: { include: { user: true } },
        doctor: { include: { user: true } }
      }
    });

    // Send notification for status change
    let notificationTitle = "";
    let notificationMessage = "";
    let notificationType: "info" | "warning" | "success" | "error" = "info";

    switch (status) {
      case "CANCELLED":
        notificationTitle = "Appointment Cancelled";
        notificationMessage = `Your appointment has been cancelled${cancellationReason ? `: ${cancellationReason}` : ""}`;
        notificationType = "error";
        break;
      case "NO_SHOW":
        notificationTitle = "Appointment No Show";
        notificationMessage = "Your appointment has been marked as a no-show";
        notificationType = "warning";
        break;
      case "COMPLETED":
        notificationTitle = "Appointment Completed";
        notificationMessage = "Your appointment has been marked as completed";
        notificationType = "success";
        break;
      case "PENDING":
        notificationTitle = "Appointment Pending";
        notificationMessage = `Your appointment has been rescheduled to ${format(updated.appointmentDate, "PPP")}`;
        notificationType = "warning";
        break;
    }

    if (notificationTitle) {
      await db.notification.create({
        data: {
          clinicId: clinicId!,
          userId: existing.patient.userId!,
          title: notificationTitle,
          message: notificationMessage,
          type: notificationType,
          metadata: { appointmentId: id, status }
        }
      });
    }

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "UPDATE_STATUS",
        model: "Appointment",
        recordId: id,
        details: `Changed status to ${status}`,
        level: status === "CANCELLED" ? "WARNING" : "INFO"
      }
    });

    logger?.info("Appointment status updated", { appointmentId: id, status });
    return JSON.parse(JSON.stringify(updated));
  });

export const deleteAppointment = resilientAppointmentProcedure
  .input(z.object({ id: z.string(), reason: z.string().optional() }))
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { id, reason } = input;

    logger?.warn("Soft deleting appointment", { appointmentId: id, reason });
    const clinicId = context.clinic?.id;
    const existing = await db.appointment.findFirst({
      where: { id, clinicId, isDeleted: false },
      include: { patient: { include: { user: true } } }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Appointment not found" });
    }

    await db.appointment.update({
      where: { id },
      data: {
        isDeleted: true,
        status: "CANCELLED",
        deletedAt: new Date(),
        deletedById: user?.id,
        cancellationReason: reason || "Deleted by admin"
      }
    });

    await db.notification.create({
      data: {
        clinicId: clinicId!,
        userId: existing.patient.userId!,
        title: "Appointment Cancelled",
        message: `Your appointment has been cancelled${reason ? `: ${reason}` : ""}`,
        type: "error",
        metadata: { appointmentId: id }
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "DELETE",
        model: "Appointment",
        recordId: id,
        details: `Soft deleted appointment${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    return { success: true, message: "Appointment deleted successfully" };
  });

export const getAvailableTimeSlots = appointmentProcedure
  .input(
    z.object({
      doctorId: z.string(),
      date: z.coerce.date(),
      serviceId: z.string().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db } = context;
    const clinicId = context.clinic?.id;
    const { doctorId, date: appointmentDate, serviceId } = input;

    let duration = 30; // default duration

    if (serviceId) {
      const service = await db.service.findFirst({
        where: { id: serviceId, clinicId }
      });
      if (service) {
        duration = service.duration || 30;
      }
    }

    // Internal logic of checkDoctorAvailability to avoid calling the procedure directly
    const date = new Date(appointmentDate);
    const dayStart = new Date(date);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(date);
    dayEnd.setHours(23, 59, 59, 999);

    const doctor = await db.doctor.findFirst({
      where: { id: doctorId, clinicId: clinicId! },
      include: { workingDays: true }
    });

    if (!doctor) {
      throw new Error("Doctor not found");
    }

    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const workingDay = doctor.workingDays.find(wd => wd.day === days[date.getDay()]);

    if (!workingDay) {
      return { available: false, reason: "Doctor not working on this day" };
    }

    const existingAppointments = await db.appointment.findMany({
      where: {
        clinicId: clinicId!,
        doctorId,
        isDeleted: false,
        status: { notIn: ["CANCELLED", "NO_SHOW"] },
        appointmentDate: { gte: dayStart, lte: dayEnd }
      },
      orderBy: { appointmentDate: "asc" }
    });

    const workingStart = parse(workingDay.startTime, "HH:mm", date);
    const workingEnd = parse(workingDay.endTime, "HH:mm", date);

    const availableSlots = [];
    let currentSlot = workingStart;

    while (addMinutes(currentSlot, duration) <= workingEnd) {
      const slotEnd = addMinutes(currentSlot, duration);
      const isBooked = existingAppointments.some(apt => {
        const aptStart = new Date(apt.appointmentDate);
        const aptEnd = addMinutes(aptStart, apt.duration ?? 30);
        return currentSlot < aptEnd && slotEnd > aptStart;
      });

      if (!isBooked) {
        availableSlots.push({
          startTime: format(currentSlot, "HH:mm"),
          endTime: format(slotEnd, "HH:mm")
        });
      }
      currentSlot = addMinutes(currentSlot, 30);
    }

    const availability = {
      doctorId,
      date: format(date, "yyyy-MM-dd"),
      available: availableSlots.length > 0,
      availableSlots
    };

    return availability;
  });

// ============================================
// Analytics & Statistics
// ============================================
export const getAppointmentStats = appointmentProcedure
  .input(GetAppointmentStatsSchema)
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { startDate, endDate } = input;
    const clinicId = context.clinic?.id;

    logger?.debug("Fetching appointment statistics", { startDate, endDate, clinicId });

    const [appointmentsByStatus, totalAppointments, waitTimeResult, revenue] = await Promise.all([
      db.appointment.groupBy({
        by: ["status"],
        where: {
          clinicId,
          isDeleted: false,
          appointmentDate: { gte: startDate, lte: endDate }
        },
        _count: { status: true }
      }),
      context.db?.appointment.count({
        where: { clinicId, isDeleted: false, appointmentDate: { gte: startDate, lte: endDate } }
      }),
      db.$queryRaw<Array<{ avg_wait_time: number | null }>>`
        SELECT AVG(EXTRACT(EPOCH FROM (actual_start_time - appointment_date)) / 60) as avg_wait_time
        FROM appointment
        WHERE clinic_id = ${clinicId}
          AND status = 'COMPLETED'
          AND actual_start_time IS NOT NULL
          AND appointment_date BETWEEN ${startDate} AND ${endDate}
      `,
      db.payment.aggregate({
        where: { clinicId, status: "PAID", paymentDate: { gte: startDate, lte: endDate } },
        _sum: { amountPaid: true }
      })
    ]);

    // Extract specific metrics
    const pendingCount = appointmentsByStatus.find(s => s.status === "PENDING")?._count.status || 0;
    const completedCount = appointmentsByStatus.find(s => s.status === "COMPLETED")?._count.status || 0;

    // ... (Keep your rate calculations here) ...

    const stats = {
      period: { startDate, endDate },
      totalAppointments: totalAppointments ?? 0,
      todayCount: totalAppointments ?? 0, // Mapping to frontend expectation
      pendingCount, // Added
      completedToday: completedCount, // Added
      appointmentsByStatus: appointmentsByStatus.map(s => ({
        status: s.status,
        count: s._count.status,
        percentage: (s._count.status / (totalAppointments || 1)) * 100
      })),
      // ... (Keep your rates and wait time)
      avgWaitTime: waitTimeResult[0]?.avg_wait_time || 0,
      totalRevenue: Number(revenue._sum.amountPaid || 0)
    };

    logger?.info("Appointment statistics generated", { total: stats.totalAppointments });

    return stats;
  });

export const getUpcomingAppointments = appointmentProcedure
  .input(
    z.object({
      limit: z.number().int().min(1).max(50).default(10),
      daysAhead: z.number().int().min(1).max(30).default(7)
    })
  )
  .handler(async ({ context, input }) => {
    const { db, user } = context;
    const { limit, daysAhead } = input;
    const clinicId = context.clinic?.id;
    const now = new Date();
    const future = new Date();
    future.setDate(now.getDate() + daysAhead);

    const appointments = await db.appointment.findMany({
      where: {
        clinicId,
        isDeleted: false,
        status: { in: ["SCHEDULED", "PENDING"] },
        appointmentDate: { gte: now, lte: future }
      },
      include: {
        patient: { include: { user: { select: { name: true, email: true, phone: true } } } },
        doctor: { include: { user: { select: { name: true, email: true } } } },
        service: true
      },
      orderBy: { appointmentDate: "asc" },
      take: limit
    });

    // Filter by user role if not admin/staff
    if (user?.role === "doctor") {
      const doctor = await db.doctor.findFirst({ where: { userId: user.id } });
      if (doctor) {
        return appointments.filter(apt => apt.doctorId === doctor.id);
      }
    }

    if (user?.role === "patient") {
      const patient = await db.patient.findFirst({ where: { userId: user.id } });
      if (patient) {
        return appointments.filter(apt => apt.patientId === patient.id);
      }
    }

    return JSON.parse(JSON.stringify(appointments));
  });

export const getTodaySchedule = appointmentProcedure.handler(async ({ context }) => {
  const { db, user } = context;
  const clinicId = context.clinic?.id;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const where: Prisma.AppointmentWhereInput = {
    clinicId,
    isDeleted: false,
    appointmentDate: { gte: today, lt: tomorrow },
    status: { notIn: ["CANCELLED", "COMPLETED", "NO_SHOW"] }
  };

  // Filter by user role
  if (user?.role === "doctor") {
    const doctor = await db.doctor.findFirst({ where: { userId: user.id } });
    if (doctor) {
      where.doctorId = doctor.id;
    }
  } else if (user?.role === "patient") {
    const patient = await db.patient.findFirst({ where: { userId: user.id } });
    if (patient) {
      where.patientId = patient.id;
    }
  }

  const appointments = await db.appointment.findMany({
    where,
    include: {
      patient: { include: { user: { select: { name: true, phone: true } } } },
      doctor: { include: { user: { select: { name: true } } } },
      service: true
    },
    orderBy: { appointmentDate: "asc" }
  });

  return JSON.parse(JSON.stringify(appointments));
});

export const getRecentAppointments = appointmentProcedure
  .input(
    z.object({
      limit: z.number().int().min(1).max(50).default(5),
      doctorId: z.string().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, user } = context;
    const { limit, doctorId } = input;
    const clinicId = context.clinic?.id;

    const where: Prisma.AppointmentWhereInput = {
      clinicId,
      isDeleted: false,
      doctorId: doctorId || undefined
    };

    // Role-based filtering
    if (user?.role === "doctor" && !doctorId) {
      const doctor = await db.doctor.findFirst({ where: { userId: user.id } });
      if (doctor) where.doctorId = doctor.id;
    }

    const appointments = await db.appointment.findMany({
      where,
      include: {
        patient: { include: { user: { select: { name: true, image: true } } } },
        doctor: { include: { user: { select: { name: true } } } },
        service: true
      },
      orderBy: { appointmentDate: "desc" },
      take: limit
    });

    return JSON.parse(JSON.stringify(appointments));
  });

// ============================================
// Bulk Operations
// ============================================

export const bulkUpdateAppointments = resilientAppointmentProcedure
  .input(BulkUpdateAppointmentsSchema)
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { appointmentIds, ...updateData } = input;
    const clinicId = context.clinic?.id;
    logger.info("Bulk updating appointments", { count: appointmentIds.length, updateData });

    const result = await db.appointment.updateMany({
      where: {
        id: { in: appointmentIds },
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
        model: "Appointment",
        details: `Bulk updated ${result.count} appointments`,
        level: "INFO"
      }
    });

    return {
      success: true,
      updatedCount: result.count,
      message: `Successfully updated ${result.count} appointments`
    };
  });

export const bulkDeleteAppointments = resilientAppointmentProcedure
  .input(
    z.object({
      appointmentIds: z.array(z.string()),
      reason: z.string().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { appointmentIds, reason } = input;
    const clinicId = context.clinic?.id;
    logger.warn("Bulk deleting appointments", { count: appointmentIds.length, reason });

    const result = await db.appointment.updateMany({
      where: {
        id: { in: appointmentIds },
        clinicId,
        isDeleted: false
      },
      data: {
        isDeleted: true,
        status: "CANCELLED",
        deletedAt: new Date(),
        deletedById: user?.id,
        cancellationReason: reason || "Bulk deletion by admin"
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "BULK_DELETE",
        model: "Appointment",
        details: `Bulk deleted ${result.count} appointments${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    return {
      success: true,
      deletedCount: result.count,
      message: `Successfully deleted ${result.count} appointments`
    };
  });

// ============================================
// Export
// ============================================
export const exportAppointments = appointmentProcedure
  .input(
    z.object({
      startDate: z.coerce.date(),
      endDate: z.coerce.date(),
      format: z.enum(["json", "csv"]).default("json"),
      status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED", "NO_SHOW"]).optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { startDate, endDate, format: outputFormat, status } = input; // renamed here
    const clinicId = context.clinic?.id;

    const where: Prisma.AppointmentWhereInput = {
      clinicId,
      isDeleted: false,
      appointmentDate: { gte: startDate, lte: endDate }
    };
    if (status) where.status = status;

    const appointments = await db.appointment.findMany({
      where,
      include: {
        patient: { include: { user: { select: { name: true, email: true, phone: true } } } },
        doctor: { include: { user: { select: { name: true, email: true } } } },
        service: true,
        bills: { select: { amountPaid: true, status: true } }
      },
      orderBy: { appointmentDate: "asc" }
    });

    if (outputFormat === "csv") {
      const headers = ["ID", "Date", "Time", "Patient", "Doctor", "Service", "Status", "Revenue"];
      const rows = appointments.map(apt => [
        apt.id,
        format(apt.appointmentDate, "yyyy-MM-dd"), // date-fns format, no longer shadowed
        format(apt.appointmentDate, "HH:mm"),
        apt.patient.user?.name || "N/A",
        apt.doctor.user?.name || "N/A",
        apt.service?.serviceName || "N/A",
        apt.status,
        apt.bills?.amountPaid ? Number(apt.bills.amountPaid) : 0
      ]);

      const csv = [headers, ...rows].map(row => row.join(",")).join("\n");
      logger.info("Appointments exported as CSV", { count: appointments.length });
      return { format: "csv", data: csv };
    }

    logger.info("Appointments exported as JSON", { count: appointments.length });
    return { format: "json", data: JSON.parse(JSON.stringify(appointments)) };
  });
