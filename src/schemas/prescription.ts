// lib/schemas/prescription.ts
import { z } from "zod";

import { PrescribedItemSchema } from "./zod";

export const CreatePrescriptionSchema = z.object({
  medicalRecordId: z.string(),
  doctorId: z.string(),
  patientId: z.string(),
  encounterId: z.string(),
  medicationName: z.string().optional(),
  instructions: z.string().optional(),
  endDate: z.coerce.date().optional(),
  status: z.enum(["active", "completed", "discontinued", "expired"]).default("active"),
  prescribedItems: z.array(PrescribedItemSchema)
});

export const UpdatePrescriptionSchema = z.object({
  id: z.string(),
  medicationName: z.string().optional(),
  instructions: z.string().optional(),
  endDate: z.coerce.date().optional(),
  status: z.enum(["active", "completed", "discontinued", "expired"]).optional(),
  prescribedItems: z.array(PrescribedItemSchema).optional()
});

export const ListPrescriptionsSchema = z.object({
  patientId: z.string().optional(),
  doctorId: z.string().optional(),
  status: z.enum(["active", "completed", "discontinued", "expired"]).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  search: z.string().optional()
});

export const CreateDrugSchema = z.object({
  name: z.string().min(1),
  genericName: z.string().optional(),
  strength: z.string().optional(),
  strengthUnit: z.string().optional(),
  form: z.string().optional(),
  category: z.string().optional(),
  isAvailable: z.boolean().default(true),
  requiresPrescription: z.boolean().default(true),
  isControlled: z.boolean().default(false),
  description: z.string().optional(),
  sideEffects: z.string().optional(),
  contraindications: z.string().optional()
});

export const UpdateDrugSchema = CreateDrugSchema.partial().extend({
  id: z.string()
});

export const ListDrugsSchema = z.object({
  search: z.string().optional(),
  category: z.string().optional(),
  requiresPrescription: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20)
});

export const CreateDoseGuidelineSchema = z.object({
  drugId: z.string(),
  route: z.string(),
  clinicalIndication: z.string(),
  minDosePerKg: z.number().optional(),
  maxDosePerKg: z.number().optional(),
  doseUnit: z.string().optional(),
  frequencyDays: z.string().optional(),
  gestationalAgeWeeksMin: z.number().optional(),
  gestationalAgeWeeksMax: z.number().optional(),
  postNatalAgeDaysMin: z.number().optional(),
  postNatalAgeDaysMax: z.number().optional(),
  maxDosePer24h: z.number().optional(),
  stockConcentrationMgMl: z.number().optional(),
  finalConcentrationMgMl: z.number().optional(),
  minInfusionTimeMin: z.number().int().optional(),
  compatibilityDiluent: z.string().optional()
});

export const CalculatePediatricDoseSchema = z.object({
  drugId: z.string(),
  patientId: z.string(),
  weightKg: z.number().optional(),
  ageDays: z.number().optional(),
  clinicalIndication: z.string(),
  route: z.string()
});

export const DrugInteractionCheckSchema = z.object({
  patientId: z.string(),
  newDrugId: z.string()
});

export const DiscontinuePrescriptionSchema = z.object({
  id: z.string(),
  reason: z.string().optional()
});

export type CreatePrescriptionInput = z.infer<typeof CreatePrescriptionSchema>;
export type UpdatePrescriptionInput = z.infer<typeof UpdatePrescriptionSchema>;
export type ListPrescriptionsInput = z.infer<typeof ListPrescriptionsSchema>;
export type CreateDrugInput = z.infer<typeof CreateDrugSchema>;
export type UpdateDrugInput = z.infer<typeof UpdateDrugSchema>;
export type ListDrugsInput = z.infer<typeof ListDrugsSchema>;
export type CreateDoseGuidelineInput = z.infer<typeof CreateDoseGuidelineSchema>;
export type CalculatePediatricDoseInput = z.infer<typeof CalculatePediatricDoseSchema>;
export type DrugInteractionCheckInput = z.infer<typeof DrugInteractionCheckSchema>;
export type DiscontinuePrescriptionInput = z.infer<typeof DiscontinuePrescriptionSchema>;
