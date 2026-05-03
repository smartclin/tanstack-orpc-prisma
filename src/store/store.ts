// lib/store/store.ts

import { Store } from "@tanstack/store";

import type { AppointmentStatus } from "@/generated/prisma/enums";
import { logger } from "@/lib/logger";

import type { AppointmentState, PatientState, StoreState } from "./types";

const initialState: StoreState = {
  user: null,
  clinic: null,
  patients: [],
  appointments: [],
  isLoading: false,
  error: null,
  filters: {},
  pagination: {
    page: 1,
    limit: 10,
    total: 0
  }
};

export const store = new Store<StoreState>(initialState);

// Logger middleware
let prevState = store.state;
store.subscribe(() => {
  const state = store.state;
  logger.debug("Store state updated", {
    prevState,
    newState: state,
    changes: detectChanges(prevState, state)
  });
  prevState = state;
});

function detectChanges(prev: StoreState, next: StoreState) {
  const changes: Record<string, unknown> = {};

  if (prev.user?.id !== next.user?.id) changes.user = next.user;
  if (prev.clinic?.id !== next.clinic?.id) changes.clinic = next.clinic;
  if (prev.patients.length !== next.patients.length) changes.patientsCount = next.patients.length;
  if (prev.appointments.length !== next.appointments.length) changes.appointmentsCount = next.appointments.length;
  if (prev.isLoading !== next.isLoading) changes.isLoading = next.isLoading;
  if (prev.error !== next.error) changes.error = next.error;

  return changes;
}

// Selectors
export const selectors = {
  getUser: () => store.state.user,
  getClinic: () => store.state.clinic,
  getPatients: () => store.state.patients,
  getAppointments: () => store.state.appointments,
  getIsLoading: () => store.state.isLoading,
  getError: () => store.state.error,
  getPagination: () => store.state.pagination,
  getFilters: () => store.state.filters,

  getPatientById: (id: string) => store.state.patients.find(p => p.id === id),

  getAppointmentsByPatient: (patientId: string) => store.state.appointments.filter(a => a.patientId === patientId),

  getAppointmentsByStatus: (status: AppointmentStatus) => store.state.appointments.filter(a => a.status === status),

  getTodaysAppointments: () => {
    const today = new Date().toDateString();
    return store.state.appointments.filter(a => new Date(a.appointmentDate).toDateString() === today);
  }
};

// Actions
export const actions = {
  setUser: (user: StoreState["user"]) => {
    logger.info("User set in store", { userId: user?.id, email: user?.email });
    store.setState(state => ({ ...state, user }));
  },

  setClinic: (clinic: StoreState["clinic"]) => {
    logger.info("Clinic set in store", { clinicId: clinic?.id, name: clinic?.name });
    store.setState(state => ({ ...state, clinic }));
  },

  setPatients: (patients: PatientState[]) => {
    logger.info("Patients set in store", { count: patients.length });
    store.setState(state => ({ ...state, patients }));
  },

  addPatient: (patient: PatientState) => {
    logger.info("Patient added to store", {
      patientId: patient.id,
      name: `${patient.firstName} ${patient.lastName}`
    });
    store.setState(state => ({
      ...state,
      patients: [...state.patients, patient],
      pagination: { ...state.pagination, total: state.pagination.total + 1 }
    }));
  },

  updatePatient: (id: string, updates: Partial<PatientState>) => {
    logger.info("Patient updated in store", { patientId: id, updates });
    store.setState(state => ({
      ...state,
      patients: state.patients.map(p => (p.id === id ? { ...p, ...updates } : p))
    }));
  },

  removePatient: (id: string) => {
    logger.info("Patient removed from store", { patientId: id });
    store.setState(state => ({
      ...state,
      patients: state.patients.filter(p => p.id !== id),
      pagination: { ...state.pagination, total: state.pagination.total - 1 }
    }));
  },

  setAppointments: (appointments: AppointmentState[]) => {
    logger.info("Appointments set in store", { count: appointments.length });
    store.setState(state => ({ ...state, appointments }));
  },

  addAppointment: (appointment: AppointmentState) => {
    logger.info("Appointment added to store", { appointmentId: appointment.id, patientId: appointment.patientId });
    store.setState(state => ({
      ...state,
      appointments: [...state.appointments, appointment],
      pagination: { ...state.pagination, total: state.pagination.total + 1 }
    }));
  },

  updateAppointment: (id: string, updates: Partial<AppointmentState>) => {
    logger.info("Appointment updated in store", { appointmentId: id, updates });
    store.setState(state => ({
      ...state,
      appointments: state.appointments.map(a => (a.id === id ? { ...a, ...updates } : a))
    }));
  },

  removeAppointment: (id: string) => {
    logger.info("Appointment removed from store", { appointmentId: id });
    store.setState(state => ({
      ...state,
      appointments: state.appointments.filter(a => a.id !== id),
      pagination: { ...state.pagination, total: state.pagination.total - 1 }
    }));
  },

  setFilters: (filters: StoreState["filters"]) => {
    logger.debug("Store filters updated", { filters });
    store.setState(state => ({ ...state, filters }));
  },

  setPagination: (pagination: Partial<StoreState["pagination"]>) => {
    store.setState(state => ({
      ...state,
      pagination: { ...state.pagination, ...pagination }
    }));
  },

  setLoading: (isLoading: boolean) => {
    store.setState(state => ({ ...state, isLoading }));
  },

  setError: (error: string | null) => {
    if (error) logger.error("Store error set", { error });
    store.setState(state => ({ ...state, error }));
  },

  clearStore: () => {
    logger.warn("Store cleared");
    store.setState(() => ({ ...initialState }));
  },

  resetFilters: () => {
    logger.debug("Filters reset");
    store.setState(state => ({ ...state, filters: {} }));
  }
};
