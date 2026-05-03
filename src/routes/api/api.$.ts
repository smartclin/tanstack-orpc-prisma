import "#/polyfill";

import { SmartCoercionPlugin } from "@orpc/json-schema";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { OpenAPIReferencePlugin } from "@orpc/openapi/plugins";
import { onError } from "@orpc/server";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";
import { createFileRoute } from "@tanstack/react-router";

import { createLogger, LOGGER_CATEGORIES } from "../../lib/logger";
import type { OrpcContext } from "../../orpc/context";
import { createContext } from "../../orpc/context";

// Import all Smart Clinic schemas
import {
  AccountSchema,
  AppointmentSchema,
  AuditLogSchema,
  ClinicMemberSchema,
  ClinicSchema,
  ClinicSettingSchema,
  ConfigStoreSchema,
  DevelopmentalCheckSchema,
  DevelopmentalMilestoneSchema,
  DiagnosisSchema,
  DoctorSchema,
  DoseGuidelineSchema,
  DrugSchema,
  ExpenseCategorySchema,
  ExpenseSchema,
  ExpenseSubCategorySchema,
  FeatureSchema,
  FeedingLogSchema,
  FileSchema,
  FolderSchema,
  GrowthAssessmentSchema,
  GrowthRecordSchema,
  GuardianSchema,
  ImmunizationSchema,
  LabTestSchema,
  MeasurementSchema,
  MedicalRecordAccessSchema,
  MedicalRecordsSchema,
  NotificationSchema,
  PatientAccessSchema,
  PatientBillSchema,
  PatientSchema,
  PaymentSchema,
  PrescribedItemSchema,
  PrescriptionSchema,
  RatingSchema,
  ReminderSchema,
  ServiceSchema,
  SessionSchema,
  SettingsSchema,
  StaffSchema,
  SystemSettingsSchema,
  TodoSchema,
  UserQuotaSchema,
  UserSchema,
  VaccineScheduleSchema,
  VerificationSchema,
  VitalSignsSchema,
  WHOGrowthStandardSchema,
  WorkingDaysSchema
} from "#/schemas";

import { appRouter } from "../../orpc/router/index";

const handler = new OpenAPIHandler<OrpcContext>(appRouter, {
  interceptors: [
    onError((error: unknown) => {
      const err = error as Error;
      console.error("OpenAPI Error:", err);

      // Enhanced error logging for medical data operations
      if (err.message?.includes("patient") || err.message?.includes("medical")) {
        console.error("Medical data error:", {
          timestamp: new Date().toISOString(),
          error: err.message,
          stack: err.stack
        });
      }
    })
  ],
  plugins: [
    new SmartCoercionPlugin({
      schemaConverters: [new ZodToJsonSchemaConverter()]
    }),
    new OpenAPIReferencePlugin({
      schemaConverters: [new ZodToJsonSchemaConverter()],
      specGenerateOptions: {
        info: {
          title: "Smart Clinic API - Pediatric & Neonatal Care",
          version: "1.0.0",
          description: `
            Comprehensive API for Smart Clinic - Pediatric and Neonatal Care Management System.

            Features:
            - Patient management with growth tracking
            - Appointment scheduling and reminders
            - Electronic medical records (EMR)
            - Immunization and vaccine schedules
            - Prescription management
            - Billing and payments
            - Developmental milestone tracking
            - Laboratory test management
            - Staff and clinic administration
            - Audit logging for HIPAA compliance
          `,
          contact: {
            name: "Smart Clinic Support",
            email: "support@smartclinic.com",
            url: "https://smartclinic.com"
          },
          license: {
            name: "Proprietary - Medical Use Only",
            url: "https://smartclinic.com/license"
          }
        },
        servers: [
          {
            url: "https://api.smartclinic.com/v1",
            description: "Production Server"
          },
          {
            url: "https://staging-api.smartclinic.com/v1",
            description: "Staging Server"
          },
          {
            url: "http://localhost:3000/api",
            description: "Development Server"
          }
        ],
        commonSchemas: {
          // Core schemas
          Session: { schema: SessionSchema },
          Account: { schema: AccountSchema },
          Verification: { schema: VerificationSchema },
          User: { schema: UserSchema },
          Todo: { schema: TodoSchema },
          Feature: { schema: FeatureSchema },
          File: { schema: FileSchema },
          Folder: { schema: FolderSchema },
          Settings: { schema: SettingsSchema },
          Notification: { schema: NotificationSchema },
          AuditLog: { schema: AuditLogSchema },
          SystemSettings: { schema: SystemSettingsSchema },
          ConfigStore: { schema: ConfigStoreSchema },
          UserQuota: { schema: UserQuotaSchema },

          // Clinic Management
          Clinic: { schema: ClinicSchema },
          ClinicMember: { schema: ClinicMemberSchema },
          ClinicSetting: { schema: ClinicSettingSchema },

          // Medical Staff
          Doctor: { schema: DoctorSchema },
          Staff: { schema: StaffSchema },
          WorkingDays: { schema: WorkingDaysSchema },

          // Patient Management
          Patient: { schema: PatientSchema },
          Guardian: { schema: GuardianSchema },
          PatientAccess: { schema: PatientAccessSchema },

          // Appointments
          Appointment: { schema: AppointmentSchema },
          Reminder: { schema: ReminderSchema },

          // Medical Records
          MedicalRecords: { schema: MedicalRecordsSchema },
          MedicalRecordAccess: { schema: MedicalRecordAccessSchema },
          Diagnosis: { schema: DiagnosisSchema },

          // Vital Signs & Measurements
          VitalSigns: { schema: VitalSignsSchema },
          Measurement: { schema: MeasurementSchema },

          // Pediatric Growth
          GrowthAssessment: { schema: GrowthAssessmentSchema },
          GrowthRecord: { schema: GrowthRecordSchema },
          WHOGrowthStandard: { schema: WHOGrowthStandardSchema },

          // Immunizations
          Immunization: { schema: ImmunizationSchema },
          VaccineSchedule: { schema: VaccineScheduleSchema },

          // Prescriptions
          Prescription: { schema: PrescriptionSchema },
          Drug: { schema: DrugSchema },
          DoseGuideline: { schema: DoseGuidelineSchema },
          PrescribedItem: { schema: PrescribedItemSchema },

          // Lab & Diagnostics
          LabTest: { schema: LabTestSchema },

          // Child Development
          DevelopmentalMilestone: { schema: DevelopmentalMilestoneSchema },
          DevelopmentalCheck: { schema: DevelopmentalCheckSchema },
          FeedingLog: { schema: FeedingLogSchema },

          // Billing & Finance
          Payment: { schema: PaymentSchema },
          PatientBill: { schema: PatientBillSchema },
          Service: { schema: ServiceSchema },
          Expense: { schema: ExpenseSchema },
          ExpenseCategory: { schema: ExpenseCategorySchema },
          ExpenseSubCategory: { schema: ExpenseSubCategorySchema },

          // Ratings & Feedback
          Rating: { schema: RatingSchema },

          // Error types
          UndefinedError: { error: "UndefinedError" }
        },
        security: [{ bearerAuth: [] }, { apiKeyAuth: [] }, { clinicApiKey: [] }],
        components: {
          securitySchemes: {
            bearerAuth: {
              type: "http",
              scheme: "bearer",
              bearerFormat: "JWT",
              description: "JWT authentication for users and staff"
            },
            apiKeyAuth: {
              type: "apiKey",
              in: "header",
              name: "X-API-Key",
              description: "API key for clinic integrations"
            },
            clinicApiKey: {
              type: "apiKey",
              in: "header",
              name: "X-Clinic-Key",
              description: "Clinic-specific API key"
            }
          },
          responses: {
            UnauthorizedError: {
              description: "Authentication failed",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      error: { type: "string", example: "Unauthorized" },
                      message: { type: "string" },
                      timestamp: { type: "string", format: "date-time" }
                    }
                  }
                }
              }
            },
            ValidationError: {
              description: "Request validation failed",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      error: { type: "string", example: "Validation Error" },
                      details: { type: "array", items: { type: "object" } },
                      timestamp: { type: "string", format: "date-time" }
                    }
                  }
                }
              }
            },
            MedicalDataError: {
              description: "Error processing medical data",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      error: { type: "string" },
                      medicalId: { type: "string" },
                      severity: { type: "string", enum: ["low", "medium", "high", "critical"] },
                      timestamp: { type: "string", format: "date-time" }
                    }
                  }
                }
              }
            }
          },
          parameters: {
            patientId: {
              name: "patientId",
              in: "path",
              required: true,
              schema: { type: "string", format: "uuid" },
              description: "Unique identifier for the patient"
            },
            clinicId: {
              name: "clinicId",
              in: "path",
              required: true,
              schema: { type: "string", format: "uuid" },
              description: "Clinic identifier"
            },
            dateRange: {
              name: "dateRange",
              in: "query",
              schema: {
                type: "object",
                properties: {
                  start: { type: "string", format: "date" },
                  end: { type: "string", format: "date" }
                }
              },
              description: "Date range filter for medical records"
            }
          }
        },
        tags: [
          {
            name: "Authentication",
            description: "User and staff authentication endpoints"
          },
          {
            name: "Patients",
            description: "Patient management and medical records"
          },
          {
            name: "Appointments",
            description: "Appointment scheduling and management"
          },
          {
            name: "Medical Records",
            description: "EMR, diagnoses, and medical history"
          },
          {
            name: "Pediatric Growth",
            description: "Growth tracking and WHO standards"
          },
          {
            name: "Immunizations",
            description: "Vaccine schedules and immunization records"
          },
          {
            name: "Prescriptions",
            description: "Medication prescriptions and dosing"
          },
          {
            name: "Laboratory",
            description: "Lab tests and results"
          },
          {
            name: "Billing",
            description: "Payments, invoices, and financial management"
          },
          {
            name: "Administration",
            description: "Clinic administration and staff management"
          },
          {
            name: "Audit & Compliance",
            description: "HIPAA compliance and audit logs"
          }
        ]
      },
      docsConfig: {
        authentication: {
          securitySchemes: {
            bearerAuth: {
              token: process.env.SWAGGER_TEST_TOKEN || "test-token"
            },
            apiKeyAuth: {
              token: process.env.SWAGGER_API_KEY || "test-api-key"
            },
            clinicApiKey: {
              token: process.env.SWAGGER_CLINIC_KEY || "test-clinic-key"
            }
          }
        },
        servers: [
          {
            url: "https://api.smartclinic.com/v1",
            description: "Production Server"
          }
        ],
        // Custom UI configuration
        uiConfig: {
          defaultModelsExpandDepth: 3,
          defaultModelExpandDepth: 3,
          docExpansion: "list",
          filter: true,
          showExtensions: true,
          showCommonExtensions: true,
          tryItOutEnabled: true,
          syntaxHighlight: {
            activated: true,
            theme: "monokai"
          }
        },
        // Example requests for documentation
        examples: {
          createPatient: {
            summary: "Create a new pediatric patient",
            description: "Create a new patient record with growth tracking",
            request: {
              body: {
                firstName: "John",
                lastName: "Doe",
                dateOfBirth: "2023-05-15",
                birthWeight: 3.2,
                gestationalAge: 39,
                parentName: "Jane Doe",
                parentPhone: "+1234567890"
              }
            }
          },
          recordVitalSigns: {
            summary: "Record patient vital signs",
            description: "Record vital signs for a patient visit",
            request: {
              body: {
                temperature: 36.7,
                heartRate: 120,
                respiratoryRate: 30,
                oxygenSaturation: 98,
                weight: 5.2,
                height: 60
              }
            }
          },
          scheduleVaccination: {
            summary: "Schedule immunization",
            description: "Schedule a vaccine according to WHO schedule",
            request: {
              body: {
                vaccineType: "MMR",
                scheduledDate: "2024-06-01",
                doseNumber: 1
              }
            }
          }
        },
        // Response examples
        responseExamples: {
          patientCreated: {
            description: "Successfully created patient",
            value: {
              id: "pat_123456",
              medicalId: "MED2024001",
              fullName: "John Doe",
              createdAt: "2024-01-15T10:30:00Z"
            }
          },
          growthAssessment: {
            description: "WHO growth assessment results",
            value: {
              weightPercentile: 65,
              heightPercentile: 70,
              headCircumferencePercentile: 55,
              bmiPercentile: 60,
              assessment: "Normal growth pattern"
            }
          }
        }
      }
    })
  ]
});

async function handle({ request }: { request: Request }) {
  const logger = createLogger([...LOGGER_CATEGORIES.ORPC]);
  const orpcContext = await createContext(logger);

  // Add request tracking for audit logs
  const requestId = crypto.randomUUID();

  const { response } = await handler.handle(request, {
    prefix: "/api",
    context: {
      ...orpcContext,
      requestId,
      userAgent: request.headers.get("User-Agent") ?? undefined,
      ip: request.headers.get("X-Forwarded-For") ?? request.headers.get("X-Real-IP") ?? orpcContext.ip
    }
  });

  // Add custom response headers for API versioning and rate limiting
  if (response) {
    response.headers.set("X-API-Version", "1.0.0");
    response.headers.set("X-Request-ID", requestId);
    response.headers.set("X-RateLimit-Limit", "1000");
    response.headers.set("X-RateLimit-Remaining", "998");
    response.headers.set("X-RateLimit-Reset", "3600");
  }

  return response ?? new Response("Not Found", { status: 404 });
}

export const Route = createFileRoute("/api/api/$")({
  server: {
    handlers: {
      HEAD: handle,
      GET: handle,
      POST: handle,
      PUT: handle,
      PATCH: handle,
      DELETE: handle,
      OPTIONS: async () => {
        // Handle CORS preflight
        return new Response(null, {
          status: 204,
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, PATCH, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization, X-API-Key, X-Clinic-Key",
            "Access-Control-Max-Age": "86400"
          }
        });
      }
    }
  }
});
