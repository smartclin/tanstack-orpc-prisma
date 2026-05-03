import { ORPCError } from "@orpc/client";
import { z } from "zod";

import type { Prisma } from "../../generated/prisma/client";
import { adminProcedure, authProcedure } from "../init";

/**
 * Doctor Procedures
 * Handles doctor profile management, working hours, and clinic assignments.
 */

export const doctorProcedure = authProcedure;
export const adminDoctorProcedure = adminProcedure;

export const listDoctors = doctorProcedure
  .input(
    z.object({
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(20),
      search: z.string().optional(),
      specialization: z.string().optional(),
      status: z.enum(["ACTIVE", "INACTIVE"]).optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, clinic } = context;
    const { page, pageSize, search, specialization, status } = input;
    const clinicId = clinic?.id;

    const where: Prisma.DoctorWhereInput = {
      clinicId,
      isDeleted: false
    };

    if (specialization) where.specialty = specialization;
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { user: { name: { contains: search, mode: "insensitive" } } },
        { specialty: { contains: search, mode: "insensitive" } }
      ];
    }

    const [doctors, total] = await Promise.all([
      db.doctor.findMany({
        where,
        include: {
          user: { select: { name: true, email: true, phone: true, image: true } },
          workingDays: true,
          _count: { select: { appointments: true, patients: true } }
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { name: "asc" }
      }),
      db.doctor.count({ where })
    ]);

    return {
      doctors: JSON.parse(JSON.stringify(doctors)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    };
  });

export const getDoctorById = doctorProcedure.input(z.object({ id: z.string() })).handler(async ({ context, input }) => {
  const { db, clinic } = context;
  const doctor = await db.doctor.findFirst({
    where: { id: input.id, clinicId: clinic?.id, isDeleted: false },
    include: {
      user: { select: { name: true, email: true, phone: true, image: true, role: true } },
      workingDays: true,
      specializations: true,
      _count: { select: { appointments: true, patients: true } }
    }
  });

  if (!doctor) {
    throw new ORPCError("NOT_FOUND", { message: "Doctor not found" });
  }

  return JSON.parse(JSON.stringify(doctor));
});

export const updateDoctorProfile = doctorProcedure
  .input(
    z.object({
      id: z.string(),
      name: z.string().optional(),
      specialization: z.string().optional(),
      bio: z.string().optional(),
      licenseNumber: z.string().optional(),
      status: z.enum(["ACTIVE", "INACTIVE"]).optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, user, clinic } = context;
    const { id, ...data } = input;

    // Only admins or the doctor themselves can update the profile
    const existing = await db.doctor.findUnique({ where: { id } });
    if (!existing) throw new ORPCError("NOT_FOUND");

    if (user?.role !== "admin" && existing.userId !== user?.id) {
      throw new ORPCError("FORBIDDEN", { message: "Unauthorized to update this profile" });
    }

    const updated = await db.doctor.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date()
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinic?.id ?? "",
        userId: user!.id,
        action: "UPDATE",
        model: "Doctor",
        recordId: id,
        details: "Updated doctor profile information",
        level: "INFO"
      }
    });

    return JSON.parse(JSON.stringify(updated));
  });

export const getDoctorSchedule = doctorProcedure
  .input(z.object({ doctorId: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, clinic } = context;
    const workingDays = await db.workingDays.findMany({
      where: {
        doctorId: input.doctorId,
        clinicId: clinic?.id
      },
      orderBy: { day: "asc" }
    });

    return JSON.parse(JSON.stringify(workingDays));
  });

export const updateWorkingDays = doctorProcedure
  .input(
    z.object({
      doctorId: z.string(),
      workingDays: z.array(
        z.object({
          day: z.string(),
          startTime: z.string(),
          endTime: z.string(),
          isActive: z.boolean().default(true)
        })
      )
    })
  )
  .handler(async ({ context, input }) => {
    const { db, user, clinic } = context;
    const { doctorId, workingDays } = input;

    const doctor = await db.doctor.findUnique({ where: { id: doctorId } });
    if (user?.role !== "admin" && doctor?.userId !== user?.id) {
      throw new ORPCError("FORBIDDEN");
    }

    // Transaction to replace working days
    return await db.$transaction(async tx => {
      await tx.workingDays.deleteMany({
        where: { doctorId, clinicId: clinic?.id }
      });

      const created = await tx.workingDays.createMany({
        data: workingDays.map(wd => ({
          ...wd,
          doctorId,
          clinicId: clinic?.id ?? ""
        }))
      });

      return created;
    });
  });
