import z from "zod";

export const CreateVitalSignsSchema = z.object({
  patientId: z.string(),
  medicalId: z.string(),
  encounterId: z.string().optional(),
  doctorId: z.string().optional(),
  reason: z.string().optional(),
  treatment: z.string().optional(),
  diagnosis: z.string().optional(),
  followUpDate: z.coerce.date().optional(),
  bodyTemperature: z.number().min(30).max(45).optional(),
  systolic: z.number().min(50).max(300).optional(),
  diastolic: z.number().min(30).max(200).optional(),
  heartRate: z.number().min(30).max(250).optional(),
  respiratoryRate: z.number().min(5).max(60).optional(),
  oxygenSaturation: z.number().min(50).max(100).optional(),
  gender: z.enum(["MALE", "FEMALE"]).optional(),
  notes: z.string().optional(),
  recordedAt: z.coerce.date().default(() => new Date())
});

export const ListVitalSignsSchema = z.object({
  patientId: z.string(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  encounterId: z.string().optional()
});

export const VitalSignsTrendSchema = z.object({
  patientId: z.string(),
  days: z.number().int().min(1).max(90).default(30),
  metrics: z
    .array(z.enum(["temperature", "bloodPressure", "heartRate", "oxygen"]))
    .default(["temperature", "heartRate"])
});
