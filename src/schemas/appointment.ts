import z from "zod";

import { AppointmentStatusSchema, AppointmentTypeSchema } from "./zod";

export const CreateAppointmentSchema = z.object({
  patientId: z.string(),
  doctorId: z.string(),
  serviceId: z.string().optional(),
  appointmentDate: z.coerce.date(),
  time: z.string(),
  type: AppointmentTypeSchema,
  reason: z.string().optional(),
  note: z.string().optional(),
  duration: z.number().int().default(30)
});

export const ListAppointmentsSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  date: z.coerce.date().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  status: AppointmentStatusSchema.optional(),
  doctorId: z.string().optional(),
  patientId: z.string().optional(),
  type: AppointmentTypeSchema.optional(),
  search: z.string().optional()
});

export const UpdateAppointmentStatusSchema = z.object({
  id: z.string(),
  status: AppointmentStatusSchema,
  note: z.string().optional(),
  cancellationReason: z.string().optional(),
  rescheduledTo: z.coerce.date().optional()
});

export const GetAppointmentByIdSchema = z.object({
  id: z.string()
});

export const UpdateAppointmentSchema = z.object({
  id: z.string(),
  doctorId: z.string().optional(),
  serviceId: z.string().optional(),
  appointmentDate: z.coerce.date().optional(),
  time: z.string().optional(),
  type: AppointmentTypeSchema.optional(),
  reason: z.string().optional(),
  note: z.string().optional(),
  duration: z.number().int().optional(),
  endTime: z.coerce.date().optional()
});

export const DeleteAppointmentSchema = z.object({
  id: z.string()
});

export const BulkUpdateAppointmentsSchema = z.object({
  appointmentIds: z.array(z.string()),
  doctorId: z.string().optional(),
  serviceId: z.string().optional(),
  appointmentDate: z.coerce.date().optional(),
  time: z.string().optional(),
  type: AppointmentTypeSchema.optional(),
  reason: z.string().optional(),
  note: z.string().optional(),
  duration: z.number().int().optional()
});

export const CheckAvailabilitySchema = z.object({
  doctorId: z.string(),
  appointmentDate: z.coerce.date(),
  time: z.string(),
  duration: z.number().int().default(30)
});

export const GetAppointmentStatsSchema = z.object({
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  groupBy: z.enum(["day", "week", "month"]).optional()
});
