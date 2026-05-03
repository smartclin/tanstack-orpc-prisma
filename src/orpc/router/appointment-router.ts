// lib/orpc/appointment-router.ts

import {
  bulkDeleteAppointments,
  bulkUpdateAppointments,
  checkDoctorAvailability,
  createAppointment,
  deleteAppointment,
  exportAppointments,
  getAppointmentById,
  getAppointmentStats,
  getAvailableTimeSlots,
  getRecentAppointments,
  getTodaySchedule,
  getUpcomingAppointments,
  listAppointments,
  updateAppointment,
  updateAppointmentStatus
} from "../procedures/appointment-procedures";

export const appointmentRouter = {
  // Core operations
  create: createAppointment,
  list: listAppointments,
  getById: getAppointmentById,
  update: updateAppointment,
  updateStatus: updateAppointmentStatus,
  delete: deleteAppointment,
  getRecent: getRecentAppointments,
  // Availability & scheduling
  checkAvailability: checkDoctorAvailability,
  getAvailableTimeSlots,

  // Schedule views
  getTodaySchedule,
  getUpcomingAppointments,

  // Analytics
  getStats: getAppointmentStats,

  // Bulk operations
  bulkUpdate: bulkUpdateAppointments,
  bulkDelete: bulkDeleteAppointments,

  // Export
  export: exportAppointments
};

export type AppointmentRouter = typeof appointmentRouter;
