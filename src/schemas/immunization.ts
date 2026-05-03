import z from "zod";

import { ImmunizationSchema, ImmunizationStatusSchema } from "./zod";
export const RecordImmunizationSchema = ImmunizationSchema.pick({
  patientId: true,
  vaccine: true,
  date: true,
  dose: true,
  administeredByStaffId: true,
  lotNumber: true,
  notes: true
});

export const UpdateImmunizationSchema = RecordImmunizationSchema.partial().extend({
  id: ImmunizationSchema.shape.id,
  patientId: ImmunizationSchema.shape.patientId,
  status: ImmunizationSchema.shape.status
});

export const UpdateVaccineScheduleSchema = z.object({
  patientId: z.string(),
  id: z.number().int(),
  vaccineName: z.string(),
  scheduledDate: z.date()
});

export type RecordImmunizationInput = z.infer<typeof RecordImmunizationSchema>;
export type UpdateImmunizationInput = z.infer<typeof UpdateImmunizationSchema>;
export type UpdateVaccineScheduleInput = z.infer<typeof UpdateVaccineScheduleSchema>;

export const BulkRecordImmunizationSchema = z.object({
  records: z.array(RecordImmunizationSchema),
  patientId: z.string()
});
export type BulkRecordImmunizationInput = z.infer<typeof BulkRecordImmunizationSchema>;

export const CreateVaccineScheduleSchema = z.object({
  patientId: z.string(),
  vaccineName: z.string(),
  doseNumber: z.number().optional(),
  requiredBoosters: z.boolean().default(false),
  boosterIntervalMonths: z.number().optional(),
  notes: z.string().optional(),
  ageInDaysMin: z.number().optional(),
  ageInDaysMax: z.number().optional(),
  scheduledDate: z.date()
});
export type CreateVaccineScheduleInput = z.infer<typeof CreateVaccineScheduleSchema>;
export const GetClinicImmunizationCoverageSchema = z.object({
  clinicId: z.string(),
  fromDate: z.date(),
  toDate: z.date(),
  vaccine: z.string().optional(),
  ageGroup: z.enum(["0-1", "1-5", "5-18", "18+"]).optional()
});
export type GetClinicImmunizationCoverageInput = z.infer<typeof GetClinicImmunizationCoverageSchema>;
export const GetImmunizationDueReportSchema = z.object({
  clinicId: z.string(),
  daysAhead: z.number().default(30),
  vaccineFilter: z.string().optional(),
  ageGroup: z.enum(["0-1", "1-5", "5-18", "18+"]).optional(),
  asOfDate: z.date()
});
export type GetImmunizationDueReportInput = z.infer<typeof GetImmunizationDueReportSchema>;

export const GetImmunizationScheduleSchema = z.object({
  patientId: z.string(),
  includeCompleted: z.boolean().default(false),
  ageInDays: z.number().optional(),
  upcomingDays: z.number().optional(),
  onlyOverdue: z.boolean().default(false),
  getCompliance: z.boolean().default(false)
});
export type GetImmunizationScheduleInput = z.infer<typeof GetImmunizationScheduleSchema>;

export const GetImmunizationStatisticsSchema = z.object({
  clinicId: z.string(),
  startDate: z.date(),
  groupBy: z.enum(["vaccine", "week", "ageGroup", "month"]),
  endDate: z.date()
});
export type GetImmunizationStatisticsInput = z.infer<typeof GetImmunizationStatisticsSchema>;

export const ListPatientImmunizationsSchema = z.object({
  patientId: z.string(),
  fromDate: z.date().optional(),
  toDate: z.date().optional(),
  status: ImmunizationStatusSchema,
  includeDeleted: z.boolean().default(false),
  page: z.number().default(1),
  pageSize: z.number().default(20)
});
export type ListPatientImmunizationsInput = z.infer<typeof ListPatientImmunizationsSchema>;
