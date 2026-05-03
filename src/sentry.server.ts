// src/mcp-server.ts
import fs from "node:fs/promises";
import path from "node:path";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import * as Sentry from "@sentry/node";
import z from "zod";

import { prisma } from "./db.js";
import { configureLogger, createLogger, domainLoggers, LOGGER_CATEGORIES } from "./lib/logger.js";
import type { MedicalRecords, PrescribedItem } from "./types/prisma";

// Initialize Sentry before anything else
Sentry.init({
 dsn:
    "https://ffd6996edd04a4748870656de01a8a8a@o4508922438156288.ingest.status.sentry.io/4511324366569472",
  environment: process.env.NODE_ENV ?? "development",
   // Enable Spotlight for local development
    spotlight: process.env.NODE_ENV === "development",
    tracesSampleRate: 1.0,
    profilesSampleRate: 1.0,

    // Attach user IP and request headers to events
    sendDefaultPii: true,

    // Enable structured logs
    enableLogs: true,
integrations: [
    Sentry.onUncaughtExceptionIntegration({ exitEvenIfOtherHandlersAreRegistered: false }),
    Sentry.onUnhandledRejectionIntegration({ mode: "warn" })
  ],

  beforeSend(event, hint) {
    if (hint?.originalException) {
      console.log("[Sentry] Processing error:", hint.originalException);
    }
    // Remove sensitive headers
    if (event.request?.headers) {
      delete event.request.headers.authorization;
      delete event.request.headers["x-api-key"];
    }
    // Sanitize medical PII
    if (event.extra?.patientData) {
      event.extra.patientData = {
        ...event.extra.patientData,
        ssn: "[REDACTED]",
        medicalId: "[REDACTED]",
        parentName: "[REDACTED]"
      };
    }
    return event;
  },

  ignoreErrors: ["Non-Error promise rejection captured"]
});

// Initialize Logtape logger
await configureLogger();

// Create MCP server logger
const mcpLogger = createLogger([...LOGGER_CATEGORIES.SERVER, "mcp"]);

// Create MCP Server
const server = new McpServer({
  name: "smart-clinic-mcp",
  version: "1.0.0",
  description: "Pediatric Clinic Management System MCP Server"
});

// Global error handler wrapper for tools
const withErrorHandling = async <T>(operation: string, fn: () => Promise<T>): Promise<T> => {
  try {
    return await fn();
  } catch (error) {
    mcpLogger.error(`Error in ${operation}`, {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    });
    Sentry.captureException(error);
    throw error;
  }
};

// Register Resources

// 1. Project Overview Resource
server.registerResource(
  "project-overview",
  "file:///project-docs/overview.md",
  {
    description: "Project Overview Documentation",
    mimeType: "text/markdown"
  },
  async (uri: URL) => {
    return withErrorHandling("project-overview", async () => {
      const content = await fs.readFile(path.join(process.cwd(), "docs/overview.md"), "utf-8");
      return {
        contents: [{ uri: uri.href, text: content, mimeType: "text/markdown" }]
      };
    });
  }
);

// 2. Database Schema Resource
server.registerResource(
  "database-schema",
  "file:///prisma/schema.prisma",
  {
    description: "Prisma Database Schema",
    mimeType: "text/plain"
  },
  async (uri: URL) => {
    return withErrorHandling("database-schema", async () => {
      const content = await fs.readFile(path.join(process.cwd(), "prisma/schema.prisma"), "utf-8");
      return {
        contents: [{ uri: uri.href, text: content, mimeType: "text/plain" }]
      };
    });
  }
);

// 3. API Documentation Resource
server.registerResource(
  "api-docs",
  "file:///api/docs/openapi.json",
  {
    description: "OpenAPI Documentation",
    mimeType: "application/json"
  },
  async (uri: URL) => {
    return withErrorHandling("api-docs", async () => {
      try {
        const content = await fs.readFile(path.join(process.cwd(), "docs/openapi.json"), "utf-8");
        return {
          contents: [{ uri: uri.href, text: content, mimeType: "application/json" }]
        };
      } catch {
        // File might not exist, return fallback
        return {
          contents: [
            {
              uri: uri.href,
              text: JSON.stringify({ message: "API documentation not yet available" }, null, 2),
              mimeType: "application/json"
            }
          ]
        };
      }
    });
  }
);

// Register Tools

// Helper function to create consistent tool response
const createToolResponse = (data: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }]
});

// 1. Query Database Model Tool
server.registerTool(
  "query-model",
  {
    description: "Query a specific database model with optional filters",
    inputSchema: {
      modelName: z.enum(["patient", "appointment", "prescription", "immunization", "growthRecord", "user"]),
      filters: z.record(z.string(), z.unknown()).optional(),
      limit: z.number().min(1).max(100).default(10),
      orderBy: z.string().optional()
    }
  },
  async ({ modelName, filters, limit, orderBy }) => {
    return withErrorHandling(`query-model.${modelName}`, async () => {
      mcpLogger.info(`Querying model: ${modelName}`, { filters, limit, orderBy });

      let result;

      switch (modelName) {
        case "patient":
          result = await prisma.patient.findMany({
            where: filters || {},
            take: limit,
            orderBy: orderBy ? { [orderBy.split(" ")[0]]: orderBy.split(" ")[1] || "asc" } : { createdAt: "desc" },
            include: {
              vitalSigns: { take: 5, orderBy: { recordedAt: "desc" } },
              appointments: { take: 5, orderBy: { appointmentDate: "desc" } }
            }
          });
          break;
        case "appointment":
          result = await prisma.appointment.findMany({
            where: filters || {},
            take: limit,
            orderBy: orderBy
              ? { [orderBy.split(" ")[0]]: orderBy.split(" ")[1] || "asc" }
              : { appointmentDate: "desc" },
            include: {
              patient: { select: { firstName: true, lastName: true } },
              doctor: { select: { firstName: true, lastName: true, specialty: true } }
            }
          });
          break;
        case "prescription":
          result = await prisma.prescription.findMany({
            where: filters || {},
            take: limit,
            orderBy: orderBy ? { [orderBy.split(" ")[0]]: orderBy.split(" ")[1] || "asc" } : { createdAt: "desc" },
            include: {
              prescribedItems: { include: { drug: true } },
              patient: { select: { firstName: true, lastName: true } }
            }
          });
          break;
        case "immunization":
          result = await prisma.immunization.findMany({
            where: filters || {},
            take: limit,
            orderBy: orderBy ? { [orderBy.split(" ")[0]]: orderBy.split(" ")[1] || "asc" } : { date: "desc" },
            include: {
              patient: { select: { firstName: true, lastName: true, dateOfBirth: true } }
            }
          });
          break;
        case "growthRecord":
          result = await prisma.growthRecord.findMany({
            where: filters || {},
            take: limit,
            orderBy: orderBy ? { [orderBy.split(" ")[0]]: orderBy.split(" ")[1] || "asc" } : { date: "desc" }
          });
          break;
        case "user":
          result = await prisma.user.findMany({
            where: filters || {},
            take: limit,
            orderBy: orderBy ? { [orderBy.split(" ")[0]]: orderBy.split(" ")[1] || "asc" } : { createdAt: "desc" },
            select: {
              id: true,
              email: true,
              name: true,
              role: true,
              createdAt: true
            }
          });
          break;
        default:
          throw new Error(`Unknown model: ${modelName}`);
      }

      mcpLogger.info(`Query completed for ${modelName}`, { count: result.length });

      return createToolResponse({
        success: true,
        count: result.length,
        data: result
      });
    });
  }
);

// 2. Analyze Patient Growth Tool
server.registerTool(
  "analyze-patient-growth",
  {
    description: "Analyze a patient's growth patterns and provide insights",
    inputSchema: {
      patientId: z.string(),
      lookbackDays: z.number().default(365)
    }
  },
  async ({ patientId, lookbackDays }) => {
    return withErrorHandling(`analyze-patient-growth.${patientId}`, async () => {
      domainLoggers.clinical.info(`Analyzing growth for patient: ${patientId}`, { lookbackDays });

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - lookbackDays);

      const growthRecords = await prisma.growthRecord.findMany({
        where: {
          patientId,
          date: { gte: cutoffDate },
          isDeleted: false
        },
        orderBy: { date: "asc" }
      });

      const patient = await prisma.patient.findUnique({
        where: { id: patientId },
        select: { firstName: true, lastName: true, dateOfBirth: true }
      });

      if (!patient) {
        return createToolResponse({
          success: false,
          message: "Patient not found",
          patientId
        });
      }

      if (growthRecords.length === 0) {
        return createToolResponse({
          success: false,
          message: "No growth records found for this patient",
          patient: `${patient.firstName} ${patient.lastName}`
        });
      }

      const latest = growthRecords[growthRecords.length - 1];
      const earliest = growthRecords[0];

      const age = Math.floor((Date.now() - patient.dateOfBirth.getTime()) / 31557600000);

      const analysis = {
        success: true,
        patient: `${patient.firstName} ${patient.lastName}`,
        age,
        recordCount: growthRecords.length,
        latestMeasurement: {
          date: latest.date,
          weight: latest.weight,
          height: latest.height,
          bmi: latest.bmi
        },
        earliestMeasurement: {
          date: earliest.date,
          weight: earliest.weight,
          height: earliest.height,
          bmi: earliest.bmi
        },
        trends: {
          weightChange:
            earliest.weight && latest.weight
              ? Number((Number(latest.weight) - Number(earliest.weight)).toFixed(2))
              : null,
          heightChange:
            earliest.height && latest.height
              ? Number((Number(latest.height) - Number(earliest.height)).toFixed(2))
              : null
        }
      };

      domainLoggers.clinical.info(`Growth analysis completed for patient: ${patientId}`);

      return createToolResponse(analysis);
    });
  }
);

// 3. Get Patient Summary Tool
server.registerTool(
  "get-patient-summary",
  {
    description: "Get a comprehensive summary of a patient including medical history, appointments, and prescriptions",
    inputSchema: {
      patientId: z.string(),
      includeSensitiveData: z.boolean().default(false)
    }
  },
  async ({ patientId, includeSensitiveData }) => {
    return withErrorHandling(`get-patient-summary.${patientId}`, async () => {
      domainLoggers.clinical.info(`Fetching patient summary for: ${patientId}`);

      const patient = await prisma.patient.findUnique({
        where: { id: patientId, isDeleted: false },
        include: {
          vitalSigns: { take: 10, orderBy: { recordedAt: "desc" } },
          growthRecords: { take: 10, orderBy: { date: "desc" } },
          immunizations: { where: { isDeleted: false }, orderBy: { date: "desc" } },
          medicalRecords: {
            where: includeSensitiveData ? {} : { isConfidential: false },
            take: 10,
            orderBy: { createdAt: "desc" }
          },
          prescriptions: {
            where: { status: "active" },
            include: { prescribedItems: { include: { drug: true } } },
            take: 5
          },
          appointments: {
            where: { status: { not: "CANCELLED" } },
            orderBy: { appointmentDate: "desc" },
            take: 10,
            include: {
              doctor: { select: { firstName: true, lastName: true, specialty: true } }
            }
          }
        }
      });

      if (!patient) {
        return createToolResponse({
          success: false,
          message: "Patient not found",
          patientId
        });
      }

      const age = Math.floor((Date.now() - patient.dateOfBirth.getTime()) / 31557600000);

      const summary = {
        success: true,
        patient: {
          id: patient.id,
          name: `${patient.firstName} ${patient.lastName}`,
          age,
          gender: patient.gender,
          dateOfBirth: patient.dateOfBirth,
          contact: {
            email: patient.email,
            phone: patient.phone
          }
        },
        stats: {
          totalVitalSigns: patient.vitalSigns.length,
          totalGrowthRecords: patient.growthRecords.length,
          totalImmunizations: patient.immunizations.length,
          totalMedicalRecords: (patient.medicalRecords as MedicalRecords[])?.length || 0,
          activePrescriptions: patient.prescriptions.length,
          totalAppointments: patient.appointments.length
        },
        recentVitals: patient.growthRecords.slice(0, 5).map(v => ({
          date: v.recordedAt,
          weight: v.weight,
          height: v.height
        })),
        upcomingAppointments: patient.appointments.filter(a => new Date(a.appointmentDate) > new Date()).slice(0, 5),
        activePrescriptions: patient.prescriptions.map(p => ({
          id: p.id,
          status: p.status,
          items: p.prescribedItems.map(item => ({
            drug: item.drug?.name || (item as PrescribedItem).drugName,
            dosage: `${(item as PrescribedItem).dosageValue} ${(item as PrescribedItem).dosageUnit}`,
            frequency: (item as PrescribedItem).frequency
          }))
        }))
      };

      domainLoggers.clinical.info(`Patient summary generated for: ${patientId}`);

      return createToolResponse(summary);
    });
  }
);

// 4. System Health Check Tool
server.registerTool(
  "system-health",
  {
    description: "Check the health status of the system including database connection and performance metrics",
    inputSchema: {
      checkDatabase: z.boolean().default(true),
      checkMemory: z.boolean().default(true)
    }
  },
  async ({ checkDatabase, checkMemory }) => {
    return withErrorHandling("system-health", async () => {
      mcpLogger.info("Performing system health check");

      const health: Record<string, unknown> = {
        success: true,
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV,
        checks: {} as Record<string, unknown>
      };

      // Check database
      if (checkDatabase) {
        try {
          await prisma.$queryRaw`SELECT 1`;
          (health.checks as Record<string, unknown>).database = { status: "healthy", latency: "connected" };
        } catch (error) {
          (health.checks as Record<string, unknown>).database = {
            status: "unhealthy",
            error: error instanceof Error ? error.message : "Connection failed"
          };
          health.success = false;
        }
      }

      // Check memory
      if (checkMemory && process.memoryUsage) {
        const memory = process.memoryUsage();
        (health.checks as Record<string, unknown>).memory = {
          heapUsed: `${Math.round(memory.heapUsed / 1024 / 1024)} MB`,
          heapTotal: `${Math.round(memory.heapTotal / 1024 / 1024)} MB`,
          rss: `${Math.round(memory.rss / 1024 / 1024)} MB`
        };
      }

      mcpLogger.info("Health check completed", { success: health.success });

      return createToolResponse(health);
    });
  }
);

// Start the server
const transport = new StdioServerTransport();

// Handle process signals for graceful shutdown
const shutdown = async (signal: string) => {
  mcpLogger.info(`Received ${signal} signal, shutting down...`);
  await server.close();
  process.exit(0);
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

// Connect and start
try {
  await server.connect(transport);
  mcpLogger.info("Smart Clinic MCP Server started successfully", {
    name: "smart-clinic-mcp",
    version: "1.0.0",
    transport: "stdio"
  });
} catch (error) {
  mcpLogger.error("Failed to start MCP Server", { error });
  Sentry.captureException(error);
  process.exit(1);
}
