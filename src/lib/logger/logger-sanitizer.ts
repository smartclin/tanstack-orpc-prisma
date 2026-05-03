// app/lib/logger-sanitizer.ts

import { createHash } from "node:crypto";

import type { Logger } from "@logtape/logtape";

// Configuration for clinical data logging
const CLINICAL_CONFIG = {
  hashPII: true,
  logPatientIds: true, // Log hashed IDs instead of raw
  logDiagnosisCodes: true, // Allow ICD-10 codes (non-PII)
  redactFreeText: true, // Redact free-text clinical notes
  allowedFields: [
    "icd10Code",
    "diagnosisCode",
    "labResult",
    "vitalSign",
    "appointmentType",
    "status",
    "duration",
    "department"
  ]
};

// Fields that contain sensitive PII
const PII_FIELDS = new Set([
  // Personal identifiers
  "firstName",
  "lastName",
  "name",
  "fullName",
  "email",
  "phone",
  "mobile",
  "telephone",
  "address",
  "street",
  "city",
  "zipCode",
  "postalCode",
  "dateOfBirth",
  "dob",
  "birthDate",
  "ssn",
  "socialSecurity",
  "nationalId",
  "passportNumber",

  // Clinical identifiers (hash these)
  "patientId",
  "medicalRecordNumber",
  "mrn",
  "insuranceId",
  "policyNumber",

  // Authentication
  "password",
  "token",
  "apiKey",
  "secret",
  "authorization",
  "refreshToken",
  "accessToken",

  // Financial
  "creditCard",
  "cardNumber",
  "cvv",
  "bankAccount",

  // Clinical notes (redact entirely)
  "clinicalNotes",
  "medicalHistory",
  "treatmentPlan",
  "subjective",
  "objective",
  "assessment",
  "plan"
]);

// Patterns for redacting free text
const REDACT_PATTERNS = [
  /\b\d{3}-\d{2}-\d{4}\b/g, // SSN
  /\b\d{10}\b/g, // Phone numbers
  /\b[\w.-]+@[\w.-]+\.\w+\b/g, // Emails
  /\b\d{3}-\d{2}-\d{4}\b/g, // Tax IDs
  /\b[0-9]{16}\b/g // Credit card numbers
];

export interface SanitizeOptions {
  hashPII?: boolean;
  redactFreeText?: boolean;
  allowedFields?: string[];
  preserveIds?: boolean; // For audit trails
}

/**
 * Creates a deterministic hash of a value for logging without exposing PII
 */
function hashValue(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 16);
}

/**
 * Recursively sanitize an object before logging
 */
export function sanitizeForLogging<T>(obj: T, options: SanitizeOptions = {}): unknown {
  if (obj === null || obj === undefined) return obj;

  const {
    hashPII = true,
    redactFreeText = true,
    allowedFields = CLINICAL_CONFIG.allowedFields,
    preserveIds = false
  } = options;

  // Handle primitive values
  if (typeof obj !== "object") {
    if (typeof obj === "string" && redactFreeText) {
      return redactText(obj);
    }
    return obj;
  }

  // Handle arrays
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeForLogging(item, options));
  }

  // Handle objects
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const lowerKey = key;

    // Skip adding fields that are in PII set unless explicitly allowed
    if (PII_FIELDS.has(lowerKey) && !allowedFields.includes(lowerKey)) {
      if (preserveIds && (lowerKey === "patientId" || lowerKey === "medicalRecordNumber")) {
        // Keep for audit but hash it
        sanitized[key] = hashPII ? `[HASHED:${hashValue(String(value))}]` : "[REDACTED]";
      } else {
        sanitized[key] = "[REDACTED]";
      }
      continue;
    }

    // Recursively sanitize nested objects
    if (value && typeof value === "object") {
      sanitized[key] = sanitizeForLogging(value, options);
    } else if (typeof value === "string" && redactFreeText) {
      sanitized[key] = redactText(value);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized;
}

/**
 * Redact sensitive patterns from free text
 */
function redactText(text: string): string {
  let redacted = text;
  for (const pattern of REDACT_PATTERNS) {
    redacted = redacted.replace(pattern, "[REDACTED]");
  }
  return redacted;
}

/**
 * Check if we should log sensitive data in this environment
 */
export function shouldLogSensitiveData(): boolean {
  // Only log sensitive data in development with explicit flag
  return process.env.NODE_ENV === "development" && process.env.LOG_SENSITIVE_DATA === "true";
}

/**
 * Helper for logging clinical operations safely
 */
export function logClinicalOperation(
  logger: Logger,
  operation: string,
  context: Record<string, unknown>,
  patientId?: string
) {
  const safeContext = sanitizeForLogging(context, {
    preserveIds: true, // Keep hashed IDs for audit
    redactFreeText: true
  });

  const contextObj = typeof safeContext === "object" && safeContext !== null ? safeContext : { data: safeContext };

  logger.info(`Clinical: ${operation}`, {
    ...contextObj,
    patientHash: patientId ? hashValue(patientId) : undefined,
    timestamp: new Date().toISOString()
  });
}
