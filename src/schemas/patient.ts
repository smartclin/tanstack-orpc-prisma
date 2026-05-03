// lib/schemas/patient.ts
import { z } from "zod";

import { PatientSchema } from "./zod";

export const CreatePatientSchema = PatientSchema.pick({
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  emergencyContactNumber: true,
  dateOfBirth: true,
  gender: true,
  maritalStatus: true,
  nutritionalStatus: true,
  address: true,
  emergencyContactName: true,
  relation: true,
  allergies: true,
  medicalConditions: true,
  medicalHistory: true,
  image: true,
  colorCode: true,
  bloodGroup: true,
  doctorId: true,
  customFields: true,
  metadata: true,
  emergencyContacts: true
});

export const UpdatePatientSchema = CreatePatientSchema.partial().extend({
  id: PatientSchema.shape.id,
  status: PatientSchema.shape.status
});

export type CreatePatientInput = z.infer<typeof CreatePatientSchema>;
export type UpdatePatientInput = z.infer<typeof UpdatePatientSchema>;

export const ListPatientsSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  search: z.string().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "DORMANT"]).optional(),
  doctorId: z.string().optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  includeInactive: z.boolean().default(false)
});

export const AddGuardianSchema = z.object({
  patientId: z.string(),
  userId: z.string(),
  relation: z.string().optional(),
  isPrimary: z.boolean().default(false)
});
