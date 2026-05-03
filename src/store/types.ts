// lib/store/types.ts

import type { AppointmentStatus, Gender, UserRole } from "../generated/prisma/enums";

export interface UserState {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  role?: UserRole | null;
  banned?: boolean | null;
  clinicId?: string | null;
  isAdmin?: boolean | null;
  phone?: string | null;
}

export interface ClinicState {
  id: string;
  name: string;
  email?: string | null;
  timezone?: string | null;
  logo?: string | null;
}

export interface PatientState {
  id: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  dateOfBirth: Date;
  gender: Gender;
  status?: string | null;
  clinicId: string;
  userId: string;
}

export interface AppointmentState {
  id: string;
  patientId: string;
  doctorId: string;
  clinicId: string;
  appointmentDate: Date;
  status?: AppointmentStatus | null;
  type: string;
  note?: string | null;
}

export interface StoreState {
  user: UserState | null;
  clinic: ClinicState | null;
  patients: PatientState[];
  appointments: AppointmentState[];
  isLoading: boolean;
  error: string | null;
  filters: {
    dateRange?: { start: Date; end: Date };
    status?: AppointmentStatus[];
    searchQuery?: string;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}
