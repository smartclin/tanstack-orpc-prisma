// lib/schemas/medical-record.ts
import { z } from "zod";

import { type MedicalRecordAccessSchema, VitalSignsSchema } from "./zod";

export const CreateMedicalRecordSchema = z.object({
  patientId: z.string(),
  appointmentId: z.string(),
  doctorId: z.string().optional(),
  subjective: z.string().optional(),
  objective: z.string().optional(),
  assessment: z.string().optional(),
  plan: z.string().optional(),
  diagnosis: z.string().optional(),
  symptoms: z.string().optional(),
  treatmentPlan: z.string().optional(),
  notes: z.string().optional(),
  followUpDate: z.coerce.date().optional(),
  isConfidential: z.boolean().default(false),
  accessLevel: z.enum(["STANDARD", "SENSITIVE", "RESTRICTED"]).default("STANDARD"),
  clinicalNotes: z.any().optional(),
  attachments: z.array(z.string()).optional(),
  labRequest: z.string().optional()
});

export const UpdateMedicalRecordSchema = z.object({
  id: z.string(),
  subjective: z.string().optional(),
  objective: z.string().optional(),
  assessment: z.string().optional(),
  plan: z.string().optional(),
  diagnosis: z.string().optional(),
  symptoms: z.string().optional(),
  treatmentPlan: z.string().optional(),
  notes: z.string().optional(),
  followUpDate: z.coerce.date().optional(),
  isConfidential: z.boolean().optional(),
  accessLevel: z.enum(["STANDARD", "SENSITIVE", "RESTRICTED"]).optional(),
  clinicalNotes: z.any().optional(),
  attachments: z.array(z.string()).optional()
});

export const ListMedicalRecordsSchema = z.object({
  patientId: z.string(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  accessLevel: z.enum(["STANDARD", "SENSITIVE", "RESTRICTED"]).optional(),
  search: z.string().optional()
});

export const UpdateVitalSignsSchema = VitalSignsSchema.partial().extend({
  id: z.string()
});

export const CreateDiagnosisSchema = z.object({
  patientId: z.string(),
  doctorId: z.string(),
  appointmentId: z.string().optional(),
  medicalId: z.string(),
  date: z.coerce.date().default(() => new Date()),
  type: z.string().optional(),
  diagnosis: z.string(),
  treatment: z.string().optional(),
  notes: z.string().optional(),
  symptoms: z.string().optional(),
  prescribedMedications: z.string().optional(),
  followUpPlan: z.string().optional(),
  status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]).default("PENDING"),
  typeOfEncounter: z
    .enum(["CONSULTATION", "VACCINATION", "SCREENING", "FOLLOW_UP", "NUTRITION", "NEWBORN", "LACTATION", "OTHER"])
    .default("CONSULTATION")
});

export const UpdateDiagnosisSchema = CreateDiagnosisSchema.partial().extend({
  id: z.string()
});

export const ListDiagnosesSchema = z.object({
  patientId: z.string().optional(),
  doctorId: z.string().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]).optional(),
  typeOfEncounter: z
    .enum(["CONSULTATION", "VACCINATION", "SCREENING", "FOLLOW_UP", "NUTRITION", "NEWBORN", "LACTATION", "OTHER"])
    .optional()
});

export type CreateMedicalRecordInput = z.infer<typeof CreateMedicalRecordSchema>;
export type UpdateMedicalRecordInput = z.infer<typeof UpdateMedicalRecordSchema>;
export type ListMedicalRecordsInput = z.infer<typeof ListMedicalRecordsSchema>;
export type VitalSignsInput = z.infer<typeof VitalSignsSchema>;
export type UpdateVitalSignsInput = z.infer<typeof UpdateVitalSignsSchema>;
export type CreateDiagnosisInput = z.infer<typeof CreateDiagnosisSchema>;
export type UpdateDiagnosisInput = z.infer<typeof UpdateDiagnosisSchema>;
export type ListDiagnosesInput = z.infer<typeof ListDiagnosesSchema>;
export type MedicalRecordAccessInput = z.infer<typeof MedicalRecordAccessSchema>;
