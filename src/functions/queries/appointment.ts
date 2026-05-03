import { queryOptions } from "@tanstack/react-query";

import { client } from "@/orpc/client";

export const listAppointmentsQueryOptions = (data: {
  page?: number;
  pageSize?: number;
  date?: Date;
  startDate?: Date;
  endDate?: Date;
  status?: "PENDING" | "SCHEDULED" | "CHECKED_IN" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
  doctorId?: string;
  patientId?: string;
  type?:
    | "CONSULTATION"
    | "VACCINATION"
    | "PROCEDURE"
    | "EMERGENCY"
    | "CHECKUP"
    | "FOLLOW_UP"
    | "FEEDING_SESSION"
    | "OTHER";
}) =>
  queryOptions({
    queryFn: () => client.appointment.list(data),
    queryKey: [
      "appointments",
      data.page,
      data.pageSize,
      data.date,
      data.startDate,
      data.endDate,
      data.status,
      data.doctorId,
      data.patientId,
      data.type
    ]
  });

export const getAppointmentByIdQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.appointment.getById(data),
    queryKey: ["appointment", data.id]
  });

// Today's Appointments
export const getTodayAppointmentsQueryOptions = () =>
  queryOptions({
    queryFn: () => client.appointment.getTodaySchedule(),
    queryKey: ["today_appointments"]
  });

export const getAppointmentStatsQueryOptions = (data: { startDate: Date; endDate: Date }) =>
  queryOptions({
    queryFn: async () => {
      const stats = await client.appointment.getStats(data);
      return {
        ...stats,
        todayCount: stats.todayCount,
        pendingCount: stats.pendingCount,
        completedToday: stats.completedToday
      };
    },
    queryKey: ["appointment_stats", data.startDate, data.endDate]
  });

export const getRecentAppointmentsQueryOptions = (data: { limit?: number; doctorId?: string }) =>
  queryOptions({
    queryFn: () => client.appointment.getRecent(data),
    queryKey: ["recent_appointments", data.limit, data.doctorId]
  });
