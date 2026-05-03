// lib/store/derived.ts
import { Store } from "@tanstack/store";

import { logger } from "../lib/logger";
import { selectors, store } from "./store";
// Derived store for patient full name
export const patientFullNameStore = new Store<Record<string, string>>({});

store.subscribe(() => {
  const patients = selectors.getPatients();
  const fullNames: Record<string, string> = {};

  patients.forEach(patient => {
    fullNames[patient.id] = `${patient.firstName} ${patient.lastName}`;
  });

  patientFullNameStore.setState(() => fullNames);
  logger.debug("Patient names updated", { patientCount: Object.keys(fullNames).length });
});

// Derived store for appointment statistics
export const appointmentStatsStore = new Store({
  total: 0,
  pending: 0,
  scheduled: 0,
  completed: 0,
  cancelled: 0,
  noShow: 0,
  today: 0,
  thisWeek: 0,
  thisMonth: 0
});

store.subscribe(() => {
  const appointments = selectors.getAppointments();
  const now = new Date();
  const today = now.toDateString();
  const thisWeekStart = new Date(now.setDate(now.getDate() - now.getDay()));
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const stats = {
    total: appointments.length,
    pending: appointments.filter(a => a.status === "PENDING").length,
    scheduled: appointments.filter(a => a.status === "SCHEDULED").length,
    completed: appointments.filter(a => a.status === "COMPLETED").length,
    cancelled: appointments.filter(a => a.status === "CANCELLED").length,
    noShow: appointments.filter(a => a.status === "NO_SHOW").length,
    today: appointments.filter(a => new Date(a.appointmentDate).toDateString() === today).length,
    thisWeek: appointments.filter(a => new Date(a.appointmentDate) >= thisWeekStart).length,
    thisMonth: appointments.filter(a => new Date(a.appointmentDate) >= thisMonthStart).length
  };

  appointmentStatsStore.setState(() => stats);
  logger.debug("Appointment stats updated", stats);
});

// Derived store for filtered patients
export const filteredPatientsStore = new Store<typeof store.state.patients>([]);

store.subscribe(() => {
  const patients = selectors.getPatients();
  const filters = selectors.getFilters();
  let filtered = [...patients];

  if (filters.searchQuery) {
    const query = filters.searchQuery.toLowerCase();
    filtered = filtered.filter(
      p =>
        p.firstName.toLowerCase().includes(query) ||
        p.lastName.toLowerCase().includes(query) ||
        p.email?.toLowerCase().includes(query)
    );
  }

  if (filters.status?.length) {
    filtered = filtered.filter(p => p.status && (filters.status as string[]).includes(p.status));
  }

  filteredPatientsStore.setState(() => filtered);
  logger.debug("Patients filtered", { originalCount: patients.length, filteredCount: filtered.length });
});

// Derived store for user session
export const userSessionStore = new Store({
  isAuthenticated: false,
  user: null as typeof store.state.user,
  clinic: null as typeof store.state.clinic,
  permissions: [] as string[]
});

store.subscribe(() => {
  const user = selectors.getUser();
  const clinic = selectors.getClinic();

  userSessionStore.setState(() => ({
    isAuthenticated: !!user,
    user,
    clinic,
    permissions: getUserPermissions(user)
  }));

  logger.debug("User session updated", { isAuthenticated: !!user, userId: user?.id });
});

function getUserPermissions(user: typeof store.state.user): string[] {
  if (!user) return [];

  const permissions: string[] = ["view_dashboard"];

  if (user.role === "admin") {
    permissions.push(
      "manage_users",
      "manage_clinic",
      "view_all_patients",
      "edit_all_patients",
      "delete_patients",
      "manage_appointments",
      "view_reports"
    );
  } else if (user.role === "doctor") {
    permissions.push(
      "view_assigned_patients",
      "edit_assigned_patients",
      "manage_appointments",
      "view_medical_records",
      "edit_medical_records"
    );
  } else if (user.role === "staff") {
    permissions.push("view_patients", "schedule_appointments", "view_appointments");
  } else if (user.role === "patient") {
    permissions.push("view_own_profile", "view_own_appointments", "book_appointments");
  }

  return permissions;
}
