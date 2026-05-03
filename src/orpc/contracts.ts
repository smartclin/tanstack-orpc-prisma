import { oc } from "@orpc/contract";
import z from "zod";

import { DashboardStatsSchema } from "../schemas";
import {
  AppointmentSchema,
  ClinicSchema,
  DevelopmentalCheckSchema,
  DevelopmentalMilestoneSchema,
  DiagnosisSchema,
  DoctorSchema,
  ExpenseSchema,
  FeedingLogSchema,
  GrowthAssessmentSchema,
  GrowthRecordSchema,
  GuardianSchema,
  ImmunizationSchema,
  LabTestSchema,
  MedicalRecordsSchema,
  NotificationSchema,
  PatientSchema,
  PaymentSchema,
  PrescriptionSchema,
  ServiceSchema,
  UserSchema,
  VaccineScheduleSchema,
  VitalSignsSchema
} from "../schemas/zod";

export const contract = {
  // Patient Management
  patient: {
    list: oc
      .input(
        z.object({
          limit: z.number().int().min(1).max(100).optional(),
          cursor: z.string().optional(),
          clinicId: z.string().optional(),
          search: z.string().optional(),
          status: z.enum(["ACTIVE", "INACTIVE", "DORMANT"]).optional(),
          gender: z.enum(["MALE", "FEMALE"]).optional(),
          ageRange: z
            .object({
              min: z.number().optional(),
              max: z.number().optional()
            })
            .optional()
        })
      )
      .output(
        z.object({
          items: z.array(PatientSchema),
          nextCursor: z.string().optional(),
          total: z.number()
        })
      ),

    getById: oc.input(z.object({ id: z.string() })).output(PatientSchema),

    create: oc.input(PatientSchema.omit({ id: true, createdAt: true, updatedAt: true })).output(PatientSchema),

    update: oc
      .input(
        z.object({
          id: z.string(),
          data: PatientSchema.partial()
        })
      )
      .output(PatientSchema),

    delete: oc.input(z.object({ id: z.string() })).output(z.object({ success: z.boolean() })),

    getGuardians: oc.input(z.object({ patientId: z.string() })).output(z.array(GuardianSchema)),

    addGuardian: oc
      .input(
        z.object({
          patientId: z.string(),
          userId: z.string(),
          relation: z.string(),
          isPrimary: z.boolean().default(false)
        })
      )
      .output(GuardianSchema)
  },

  // Doctor Management
  doctor: {
    list: oc
      .input(
        z.object({
          clinicId: z.string(),
          limit: z.number().int().min(1).max(100).optional(),
          specialty: z.string().optional(),
          isActive: z.boolean().optional()
        })
      )
      .output(z.array(DoctorSchema)),

    getById: oc.input(z.object({ id: z.string() })).output(DoctorSchema),

    create: oc.input(DoctorSchema.omit({ id: true, createdAt: true, updatedAt: true })).output(DoctorSchema),

    update: oc
      .input(
        z.object({
          id: z.string(),
          data: DoctorSchema.partial()
        })
      )
      .output(DoctorSchema),

    getWorkingHours: oc.input(z.object({ doctorId: z.string() })).output(
      z.array(
        z.object({
          day: z.string(),
          startTime: z.string(),
          endTime: z.string()
        })
      )
    ),

    setWorkingHours: oc
      .input(
        z.object({
          doctorId: z.string(),
          workingDays: z.array(
            z.object({
              day: z.string(),
              startTime: z.string(),
              endTime: z.string()
            })
          )
        })
      )
      .output(z.object({ success: z.boolean() }))
  },

  // Appointment Management
  appointment: {
    list: oc
      .input(
        z.object({
          clinicId: z.string(),
          startDate: z.date().optional(),
          endDate: z.date().optional(),
          doctorId: z.string().optional(),
          patientId: z.string().optional(),
          status: z.enum(["PENDING", "SCHEDULED", "CHECKED_IN", "CANCELLED", "COMPLETED", "NO_SHOW"]).optional(),
          type: z
            .enum([
              "CONSULTATION",
              "VACCINATION",
              "PROCEDURE",
              "EMERGENCY",
              "CHECKUP",
              "FOLLOW_UP",
              "FEEDING_SESSION",
              "OTHER"
            ])
            .optional(),
          page: z.number().int().min(1).default(1),
          pageSize: z.number().int().min(1).max(100).default(10)
        })
      )
      .output(
        z.object({
          appointments: z.array(AppointmentSchema),
          total: z.number(),
          page: z.number(),
          pageSize: z.number()
        })
      ),

    getById: oc.input(z.object({ id: z.string() })).output(AppointmentSchema),

    create: oc.input(AppointmentSchema.omit({ id: true, createdAt: true, updatedAt: true })).output(AppointmentSchema),

    update: oc
      .input(
        z.object({
          id: z.string(),
          data: AppointmentSchema.partial()
        })
      )
      .output(AppointmentSchema),

    updateStatus: oc
      .input(
        z.object({
          id: z.string(),
          status: z.enum(["PENDING", "SCHEDULED", "CHECKED_IN", "CANCELLED", "COMPLETED", "NO_SHOW"]),
          note: z.string().optional()
        })
      )
      .output(AppointmentSchema),

    delete: oc.input(z.object({ id: z.string() })).output(z.object({ success: z.boolean() })),

    getTodaySchedule: oc
      .input(z.object({ clinicId: z.string(), doctorId: z.string().optional() }))
      .output(z.array(AppointmentSchema)),

    getAvailableTimeSlots: oc
      .input(
        z.object({
          doctorId: z.string(),
          date: z.date(),
          duration: z.number().default(30)
        })
      )
      .output(z.array(z.string())),

    checkAvailability: oc
      .input(
        z.object({
          doctorId: z.string(),
          date: z.date(),
          time: z.string()
        })
      )
      .output(z.object({ available: z.boolean() }))
  },

  // Medical Records
  medicalRecord: {
    list: oc
      .input(
        z.object({
          patientId: z.string(),
          limit: z.number().int().min(1).max(100).optional(),
          cursor: z.string().optional(),
          startDate: z.date().optional(),
          endDate: z.date().optional()
        })
      )
      .output(
        z.object({
          items: z.array(MedicalRecordsSchema),
          nextCursor: z.string().optional()
        })
      ),

    getById: oc.input(z.object({ id: z.string() })).output(MedicalRecordsSchema),

    create: oc
      .input(MedicalRecordsSchema.omit({ id: true, createdAt: true, updatedAt: true }))
      .output(MedicalRecordsSchema),

    update: oc
      .input(
        z.object({
          id: z.string(),
          data: MedicalRecordsSchema.partial()
        })
      )
      .output(MedicalRecordsSchema),

    addAttachment: oc
      .input(
        z.object({
          recordId: z.string(),
          file: z.any() // File upload
        })
      )
      .output(z.object({ success: z.boolean(), url: z.string() }))
  },

  // Growth Tracking (Pediatric-specific)
  growth: {
    list: oc
      .input(
        z.object({
          patientId: z.string(),
          limit: z.number().int().min(1).max(100).optional(),
          measurementType: z.enum(["Weight", "Height", "HeadCircumference"]).optional(),
          startDate: z.date().optional(),
          endDate: z.date().optional()
        })
      )
      .output(z.array(GrowthRecordSchema)),

    record: oc
      .input(GrowthRecordSchema.omit({ id: true, createdAt: true, updatedAt: true }))
      .output(GrowthRecordSchema),

    getGrowthChart: oc
      .input(
        z.object({
          patientId: z.string(),
          measurementType: z.enum(["Weight", "Height", "HeadCircumference"]),
          startDate: z.date().optional(),
          endDate: z.date().optional()
        })
      )
      .output(
        z.object({
          measurements: z.array(
            z.object({
              date: z.date(),
              value: z.number(),
              percentile: z.number().optional(),
              zScore: z.number().optional()
            })
          ),
          whoStandards: z.array(z.any()).optional()
        })
      ),

    assessGrowth: oc
      .input(
        z.object({
          patientId: z.string(),
          measurementId: z.string()
        })
      )
      .output(GrowthAssessmentSchema),

    getPercentiles: oc
      .input(
        z.object({
          patientId: z.string(),
          ageInMonths: z.number(),
          gender: z.enum(["MALE", "FEMALE"])
        })
      )
      .output(
        z.object({
          weightPercentile: z.number(),
          heightPercentile: z.number(),
          headCircumferencePercentile: z.number().optional(),
          bmiPercentile: z.number().optional()
        })
      )
  },

  // Immunization/Vaccination Management
  immunization: {
    list: oc
      .input(
        z.object({
          patientId: z.string(),
          status: z.enum(["COMPLETED", "PENDING", "OVERDUE", "DELAYED", "EXEMPTED"]).optional(),
          isOverDue: z.boolean().optional()
        })
      )
      .output(z.array(ImmunizationSchema)),

    getSchedule: oc
      .input(
        z.object({
          patientId: z.string(),
          ageInMonths: z.number().optional()
        })
      )
      .output(
        z.array(
          z.object({
            vaccine: z.string(),
            recommendedAge: z.string(),
            dueDate: z.date().optional(),
            status: z.string(),
            dosesRequired: z.number(),
            dosesCompleted: z.number()
          })
        )
      ),

    record: oc
      .input(ImmunizationSchema.omit({ id: true, createdAt: true, updatedAt: true }))
      .output(ImmunizationSchema),

    update: oc
      .input(
        z.object({
          id: z.string(),
          data: ImmunizationSchema.partial()
        })
      )
      .output(ImmunizationSchema),

    getDueVaccinations: oc
      .input(
        z.object({
          clinicId: z.string(),
          date: z.date().optional()
        })
      )
      .output(
        z.array(
          z.object({
            patient: PatientSchema,
            vaccine: z.string(),
            dueDate: z.date(),
            daysOverDue: z.number().optional()
          })
        )
      ),

    getVaccineSchedule: oc
      .input(
        z.object({
          clinicId: z.string().optional()
        })
      )
      .output(z.array(VaccineScheduleSchema))
  },

  // Prescription Management
  prescription: {
    list: oc
      .input(
        z.object({
          patientId: z.string(),
          status: z.string().optional(),
          startDate: z.date().optional(),
          endDate: z.date().optional()
        })
      )
      .output(z.array(PrescriptionSchema)),

    create: oc
      .input(PrescriptionSchema.omit({ id: true, createdAt: true, updatedAt: true }))
      .output(PrescriptionSchema),

    update: oc
      .input(
        z.object({
          id: z.string(),
          data: PrescriptionSchema.partial()
        })
      )
      .output(PrescriptionSchema),

    getActive: oc.input(z.object({ patientId: z.string() })).output(z.array(PrescriptionSchema))
  },

  // Vital Signs & Measurements
  vitalSigns: {
    record: oc.input(VitalSignsSchema.omit({ id: true, createdAt: true, updatedAt: true })).output(VitalSignsSchema),

    getByPatient: oc
      .input(
        z.object({
          patientId: z.string(),
          limit: z.number().int().min(1).max(100).optional()
        })
      )
      .output(z.array(VitalSignsSchema)),

    getByEncounter: oc.input(z.object({ encounterId: z.string() })).output(VitalSignsSchema.nullable())
  },

  // Diagnosis & Encounters
  diagnosis: {
    list: oc
      .input(
        z.object({
          patientId: z.string(),
          status: z.enum(["PENDING", "COMPLETED", "CANCELLED"]).optional(),
          startDate: z.date().optional(),
          endDate: z.date().optional()
        })
      )
      .output(z.array(DiagnosisSchema)),

    create: oc.input(DiagnosisSchema.omit({ id: true, createdAt: true, updatedAt: true })).output(DiagnosisSchema),

    update: oc
      .input(
        z.object({
          id: z.string(),
          data: DiagnosisSchema.partial()
        })
      )
      .output(DiagnosisSchema),

    getByAppointment: oc.input(z.object({ appointmentId: z.string() })).output(DiagnosisSchema.nullable())
  },

  // Billing & Payments
  payment: {
    list: oc
      .input(
        z.object({
          patientId: z.string().optional(),
          status: z.enum(["PAID", "UNPAID", "PARTIAL", "REFUNDED"]).optional(),
          startDate: z.date().optional(),
          endDate: z.date().optional()
        })
      )
      .output(z.array(PaymentSchema)),

    create: oc.input(PaymentSchema.omit({ id: true, createdAt: true, updatedAt: true })).output(PaymentSchema),

    update: oc
      .input(
        z.object({
          id: z.string(),
          data: PaymentSchema.partial()
        })
      )
      .output(PaymentSchema),

    getByAppointment: oc.input(z.object({ appointmentId: z.string() })).output(PaymentSchema.nullable())
  },

  // Service Management
  service: {
    list: oc
      .input(
        z.object({
          clinicId: z.string(),
          category: z
            .enum(["CONSULTATION", "LAB_TEST", "VACCINATION", "PROCEDURE", "PHARMACY", "DIAGNOSIS", "OTHER"])
            .optional(),
          isAvailable: z.boolean().optional()
        })
      )
      .output(z.array(ServiceSchema)),

    create: oc.input(ServiceSchema.omit({ id: true, createdAt: true, updatedAt: true })).output(ServiceSchema),

    update: oc
      .input(
        z.object({
          id: z.string(),
          data: ServiceSchema.partial()
        })
      )
      .output(ServiceSchema)
  },

  // Pediatric-specific: Feeding Logs
  feedingLog: {
    list: oc
      .input(
        z.object({
          patientId: z.string(),
          startDate: z.date().optional(),
          endDate: z.date().optional()
        })
      )
      .output(z.array(FeedingLogSchema)),

    record: oc.input(FeedingLogSchema.omit({ id: true })).output(FeedingLogSchema),

    getStats: oc
      .input(
        z.object({
          patientId: z.string(),
          period: z.enum(["day", "week", "month"]).default("week")
        })
      )
      .output(
        z.object({
          totalFeedings: z.number(),
          averagePerDay: z.number(),
          byType: z.record(z.string(), z.number())
        })
      )
  },

  // Developmental Milestones
  milestone: {
    list: oc
      .input(
        z.object({
          patientId: z.string(),
          ageInMonths: z.number().optional()
        })
      )
      .output(z.array(DevelopmentalMilestoneSchema)),

    record: oc
      .input(DevelopmentalMilestoneSchema.omit({ id: true, createdAt: true, updatedAt: true }))
      .output(DevelopmentalMilestoneSchema),

    getChecklist: oc.input(z.object({ ageInMonths: z.number() })).output(
      z.array(
        z.object({
          milestone: z.string(),
          expectedAge: z.string(),
          achieved: z.boolean().optional()
        })
      )
    )
  },

  // Developmental Checks
  developmentalCheck: {
    list: oc
      .input(
        z.object({
          patientId: z.string(),
          limit: z.number().int().min(1).max(100).optional()
        })
      )
      .output(z.array(DevelopmentalCheckSchema)),

    create: oc
      .input(DevelopmentalCheckSchema.omit({ id: true, createdAt: true, updatedAt: true }))
      .output(DevelopmentalCheckSchema),

    getLatest: oc.input(z.object({ patientId: z.string() })).output(DevelopmentalCheckSchema.nullable())
  },

  // Lab Tests
  labTest: {
    list: oc
      .input(
        z.object({
          patientId: z.string(),
          status: z.enum(["PENDING", "COMPLETED", "REVIEWED", "CANCELLED"]).optional()
        })
      )
      .output(z.array(LabTestSchema)),

    create: oc.input(LabTestSchema.omit({ id: true, createdAt: true, updatedAt: true })).output(LabTestSchema),

    update: oc
      .input(
        z.object({
          id: z.string(),
          data: LabTestSchema.partial()
        })
      )
      .output(LabTestSchema)
  },

  // Dashboard & Analytics
  dashboard: {
    getStats: oc
      .input(
        z.object({
          clinicId: z.string(),
          date: z.date().optional()
        })
      )
      .output(DashboardStatsSchema),

    getAppointmentStats: oc
      .input(
        z.object({
          clinicId: z.string(),
          startDate: z.date(),
          endDate: z.date()
        })
      )
      .output(
        z.object({
          total: z.number(),
          byStatus: z.record(z.string(), z.number()), // Fixed from z.record(z.number())
          byType: z.record(z.string(), z.number()), // Fixed from z.record(z.number())
          daily: z.array(
            z.object({
              date: z.date(),
              count: z.number()
            })
          )
        })
      ),

    getRevenueStats: oc
      .input(
        z.object({
          clinicId: z.string(),
          startDate: z.date(),
          endDate: z.date()
        })
      )
      .output(
        z.object({
          total: z.number(),
          byDay: z.array(
            z.object({
              date: z.date(),
              amount: z.number()
            })
          ),
          byService: z.record(z.string(), z.number()) // Fixed from z.record(z.number())
        })
      ),

    getGrowthAnalytics: oc
      .input(
        z.object({
          clinicId: z.string(),
          startDate: z.date().optional(),
          endDate: z.date().optional()
        })
      )
      .output(
        z.object({
          totalPatients: z.number(),
          growthChecksCompleted: z.number(),
          averagePercentiles: z.object({
            weight: z.number(),
            height: z.number(),
            bmi: z.number()
          }),
          atRiskPatients: z.number()
        })
      ),

    getImmunizationCoverage: oc
      .input(
        z.object({
          clinicId: z.string(),
          vaccine: z.string().optional()
        })
      )
      .output(
        z.object({
          totalEligible: z.number(),
          fullyImmunized: z.number(),
          partiallyImmunized: z.number(),
          notImmunized: z.number(),
          coverageRate: z.number()
        })
      )
  },

  // Clinic Management
  clinic: {
    getSettings: oc.input(z.object({ clinicId: z.string() })).output(ClinicSchema),

    updateSettings: oc
      .input(
        z.object({
          clinicId: z.string(),
          data: ClinicSchema.partial()
        })
      )
      .output(ClinicSchema),

    getStaff: oc
      .input(
        z.object({
          clinicId: z.string(),
          role: z.enum(["admin", "staff", "doctor", "patient"]).optional()
        })
      )
      .output(z.array(UserSchema))
  },

  // Notifications
  notification: {
    list: oc
      .input(
        z.object({
          userId: z.string(),
          unreadOnly: z.boolean().optional(),
          limit: z.number().int().min(1).max(100).optional()
        })
      )
      .output(z.array(NotificationSchema)),

    markAsRead: oc.input(z.object({ id: z.string() })).output(z.object({ success: z.boolean() })),

    markAllAsRead: oc.input(z.object({ userId: z.string() })).output(z.object({ success: z.boolean() }))
  },

  // Expenses & Financial
  expense: {
    list: oc
      .input(
        z.object({
          clinicId: z.string(),
          startDate: z.date().optional(),
          endDate: z.date().optional(),
          categoryId: z.string().optional()
        })
      )
      .output(z.array(ExpenseSchema)),

    create: oc.input(ExpenseSchema.omit({ id: true, createdAt: true, updatedAt: true })).output(ExpenseSchema),

    getCategories: oc.input(z.object({ clinicId: z.string() })).output(
      z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          subCategories: z.array(
            z.object({
              id: z.string(),
              name: z.string()
            })
          )
        })
      )
    )
  },

  // Bulk Operations
  bulk: {
    updateAppointmentStatus: oc
      .input(
        z.object({
          appointmentIds: z.array(z.string()),
          status: z.enum(["PENDING", "SCHEDULED", "CHECKED_IN", "CANCELLED", "COMPLETED", "NO_SHOW"])
        })
      )
      .output(z.object({ success: z.boolean(), updatedCount: z.number() })),

    deleteAppointments: oc
      .input(z.object({ appointmentIds: z.array(z.string()) }))
      .output(z.object({ success: z.boolean(), deletedCount: z.number() })),

    exportAppointments: oc
      .input(
        z.object({
          clinicId: z.string(),
          startDate: z.date(),
          endDate: z.date(),
          format: z.enum(["csv", "excel", "pdf"]).default("csv")
        })
      )
      .output(z.object({ url: z.string() }))
  }
};

// Export types for use in your application
export type Contract = typeof contract;
