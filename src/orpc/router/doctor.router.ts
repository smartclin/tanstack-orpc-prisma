// src/orpc/router/doctor.router.ts
import { o } from "../init"; // Ensure this imports your configured 'o' instance
import {
  getDoctorById,
  getDoctorSchedule,
  listDoctors,
  updateDoctorProfile,
  updateWorkingDays
} from "../procedures/doctor.procedure";

export const doctorRouter = o.router({
  // Core operations
  list: listDoctors,
  getById: getDoctorById,
  updateProfile: updateDoctorProfile,

  // Schedule management
  getSchedule: getDoctorSchedule,
  updateWorkingDays: updateWorkingDays
});

export type DoctorRouter = typeof doctorRouter;
