// db-collections/powersync-collections.ts
import { Decimal } from "decimal.js";
import { type Table } from "@powersync/web";
import { powerSyncCollectionOptions } from "@tanstack/powersync-db-collection";
import { createCollection } from "@tanstack/react-db";
import type { StandardSchemaV1 } from "@standard-schema/spec";
import * as z from "zod";

import { POWER_SYNC_SCHEMA } from "@/lib/sync/powersync-schema";
import { getPowerSyncDatabase } from "@/lib/sync/powersyn-client";
import {
  AppointmentSchema,
  type AppointmentModel,
  DoctorSchema,
  type DoctorType,
  GrowthRecordSchema,
  type GrowthRecordType,
  ImmunizationSchema,
  type ImmunizationType,
  MedicalRecordsSchema,
  type MedicalRecordsType,
  PatientSchema,
  type PatientType,
  PrescriptionSchema,
  type PrescriptionType,
  ServiceSchema,
  type ServiceType,
  UserSchema,
  type UserType,
  VitalSignsSchema,
  type VitalSignsType,
} from "@/schemas/zod";

// ─────────────────────────────────────────────────────────────────────────────
// SQLite ↔ Rich-type primitives
// ─────────────────────────────────────────────────────────────────────────────

/** SQLite TEXT (ISO string) → Date */
const toDate = (val: unknown): Date | null => {
  if (val instanceof Date) return val;
  if (typeof val === "string" && val) {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
};

/** SQLite INTEGER (0 / 1) → boolean */
const toBool = (val: unknown): boolean | null => {
  if (val == null) return null;
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0;
  return null;
};

/** SQLite TEXT (JSON string) → parsed object */
const toJson = (val: unknown): unknown => {
  if (typeof val === "string" && val) {
    try {
      return JSON.parse(val);
    } catch {
      /* leave as null */
    }
  }
  return val ?? null;
};

/** SQLite REAL (number) → Decimal */
const toDecimal = (val: unknown): Decimal | null => {
  if (val instanceof Decimal) return val;
  if (val == null || val === "") return null;
  try {
    return new Decimal(String(val));
  } catch {
    return null;
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Field-level metadata
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fields stored as JSON TEXT in SQLite.
 * These are `z.unknown()` / `z.unknown().refine(…)` shapes in the Zod schemas.
 */
const JSON_FIELDS = new Set([
  // patients
  "customFields",
  "metadata",
  "emergencyContacts",
  // medical_records
  "clinicalNotes",
  "attachments",
]);

// ─────────────────────────────────────────────────────────────────────────────
// Zod type introspection helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Recursively unwrap Zod wrapper types (nullable, optional, default, effects)
 * until we reach the core type (ZodDate, ZodBoolean, ZodString, …).
 *
 * Deliberately avoids `.unwrap()` because Zod v4's `$ZodType` return type is
 * structurally incompatible with the exported `ZodType` alias.  Accessing
 * `_def.innerType` directly side-steps the TypeScript complaint.
 */
function deepUnwrap(t: z.ZodTypeAny): z.ZodTypeAny {
  const def = (t as any)?._def;
  if (!def) return t;

  // ZodNullable / ZodOptional
  if (
    t instanceof z.ZodNullable ||
    t instanceof z.ZodOptional ||
    def.typeName === "ZodNullable" ||
    def.typeName === "ZodOptional"
  ) {
    const inner = def.innerType;
    return inner ? deepUnwrap(inner as z.ZodTypeAny) : t;
  }

  // ZodDefault — `.default(value)`
  if (def.typeName === "ZodDefault" && def.innerType) {
    return deepUnwrap(def.innerType as z.ZodTypeAny);
  }

  // ZodEffects — `.refine()`, `.transform()`, `.superRefine()`
  if (def.typeName === "ZodEffects") {
    // Zod v3 stores the inner schema in `schema`; Zod v4 may use `in`
    const inner = def.schema ?? def.in;
    if (inner) return deepUnwrap(inner as z.ZodTypeAny);
  }

  return t;
}

// ─────────────────────────────────────────────────────────────────────────────
// Deserialization schema builder  (SQLite types → rich JS types)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Given a Zod output schema, build the corresponding "deserialization" schema
 * that accepts raw SQLite column values and emits the rich application types.
 *
 * @param schema       - The application-level Zod schema (with Date, boolean, Decimal …)
 * @param decimalFields - Names of fields whose SQLite REAL value must become a Decimal
 */
function buildDeserializationSchema(
  schema: z.ZodObject<any>,
  decimalFields: ReadonlySet<string>,
): z.ZodObject<any> {
  const shape: Record<string, z.ZodTypeAny> = {};

  for (const [key, rawField] of Object.entries(schema.shape) as [
    string,
    z.ZodTypeAny,
  ][]) {
    // PowerSync always provides `id` as a non-null string
    if (key === "id") {
      shape[key] = z.string();
      continue;
    }

    // ── JSON fields ────────────────────────────────────────────────────────
    if (JSON_FIELDS.has(key)) {
      shape[key] = z.preprocess(toJson, z.unknown().nullable());
      continue;
    }

    // ── Prisma Decimal fields ──────────────────────────────────────────────
    if (decimalFields.has(key)) {
      shape[key] = z.preprocess(toDecimal, z.instanceof(Decimal).nullable());
      continue;
    }

    // ── Type-inferred transforms ───────────────────────────────────────────
    const inner = deepUnwrap(rawField);

    if (inner instanceof z.ZodDate) {
      shape[key] = z.preprocess(toDate, z.date().nullable());
      continue;
    }

    if (inner instanceof z.ZodBoolean) {
      shape[key] = z.preprocess(toBool, z.boolean().nullable());
      continue;
    }

    // Everything else (strings, enums, numbers) passes straight through
    shape[key] = rawField;
  }

  return z.object(shape);
}

// ─────────────────────────────────────────────────────────────────────────────
// Serializer builder  (rich JS types → SQLite column values)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build a per-field serializer map that mirrors `buildDeserializationSchema`
 * in the reverse direction.
 */
function buildSerializer(
  schema: z.ZodObject<any>,
  decimalFields: ReadonlySet<string>,
): Record<string, (val: any) => unknown> {
  const result: Record<string, (val: any) => unknown> = {};

  for (const [key, rawField] of Object.entries(schema.shape) as [
    string,
    z.ZodTypeAny,
  ][]) {
    if (key === "id") continue;

    if (JSON_FIELDS.has(key)) {
      result[key] = (v: unknown) => (v != null ? JSON.stringify(v) : null);
      continue;
    }

    if (decimalFields.has(key)) {
      result[key] = (v: Decimal | null | undefined) => v?.toNumber() ?? null;
      continue;
    }

    const inner = deepUnwrap(rawField);

    if (inner instanceof z.ZodDate) {
      result[key] = (v: Date | null | undefined) => v?.toISOString() ?? null;
      continue;
    }

    if (inner instanceof z.ZodBoolean) {
      result[key] = (v: boolean | null | undefined) =>
        v === true ? 1 : v === false ? 0 : null;
      continue;
    }

    // String / number / enum — no transform needed; PowerSync handles these
  }

  return result;
}

// ─────────────────────────────────────────────────────────────────────────────
// Generic collection factory
// ─────────────────────────────────────────────────────────────────────────────

type PowerSyncTableName =
  | "patients"
  | "appointments"
  | "medical_records"
  | "vital_signs"
  | "prescriptions"
  | "immunizations"
  | "growth_records"
  | "doctors"
  | "services"
  | "users"
  | "audit_logs";

/**
 * Creates a lazy async factory for a PowerSync-backed TanStack DB collection.
 *
 * Defers DB initialisation until the factory is first called so that
 * the WASM SQLite engine is never loaded during SSR.
 *
 * @param tableName     - PowerSync schema table key
 * @param schema        - Application-level Zod schema (Date, boolean, Decimal …)
 * @param decimalFields - Field names that must be converted between number ↔ Decimal
 */
function createPowerSyncCollection(
  tableName: PowerSyncTableName,
  schema: z.ZodObject<any>,
  decimalFields: ReadonlySet<string> = new Set(),
) {
  return async () => {
    const db = await getPowerSyncDatabase();
    const table = (POWER_SYNC_SCHEMA.tables as any)[
      tableName
    ] as unknown as Table;

    const deserializationSchema = buildDeserializationSchema(
      schema,
      decimalFields,
    );
    const serializer = buildSerializer(schema, decimalFields);

    return createCollection(
      powerSyncCollectionOptions({
        database: db,
        table,
        // schema validates and types mutations (insert / update)
        schema: schema as any,
        // deserializationSchema converts raw SQLite rows → rich application types
        deserializationSchema: deserializationSchema as any,
        // serializer converts rich application types → SQLite column values
        serializer: serializer as any,
        // Surface deserialization errors instead of silently dropping rows
        onDeserializationError: (error: StandardSchemaV1.FailureResult) => {
          console.error(
            `[PowerSync:${tableName}] Deserialization error`,
            error,
          );
        },
        syncBatchSize: 1000,
      }),
    );
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Decimal field sets — fields whose Zod type is z.instanceof(Decimal)
// ─────────────────────────────────────────────────────────────────────────────

const APPOINTMENT_DECIMALS = new Set(["appointmentPrice"] as const);

const DOCTOR_DECIMALS = new Set(["appointmentPrice"] as const);

const SERVICE_DECIMALS = new Set(["price"] as const);

const GROWTH_RECORD_DECIMALS = new Set([
  "percentile",
  "zScore",
  "headCircumference",
  "bmi",
  "weightForAgeZ",
  "heightForAgeZ",
  "bmiForAgeZ",
  "hcForAgeZ",
] as const);

// ─────────────────────────────────────────────────────────────────────────────
// Collection exports
// ─────────────────────────────────────────────────────────────────────────────

export const patientsCollection = createPowerSyncCollection(
  "patients",
  PatientSchema,
);

export const appointmentsCollection = createPowerSyncCollection(
  "appointments",
  AppointmentSchema,
  APPOINTMENT_DECIMALS,
);

export const medicalRecordsCollection = createPowerSyncCollection(
  "medical_records",
  MedicalRecordsSchema,
);

export const growthRecordsCollection = createPowerSyncCollection(
  "growth_records",
  GrowthRecordSchema,
  GROWTH_RECORD_DECIMALS,
);

export const immunizationsCollection = createPowerSyncCollection(
  "immunizations",
  ImmunizationSchema,
);

export const prescriptionsCollection = createPowerSyncCollection(
  "prescriptions",
  PrescriptionSchema,
);

export const vitalSignsCollection = createPowerSyncCollection(
  "vital_signs",
  VitalSignsSchema,
);

export const doctorsCollection = createPowerSyncCollection(
  "doctors",
  DoctorSchema,
  DOCTOR_DECIMALS,
);

export const servicesCollection = createPowerSyncCollection(
  "services",
  ServiceSchema,
  SERVICE_DECIMALS,
);

export const usersCollection = createPowerSyncCollection("users", UserSchema);

// ─────────────────────────────────────────────────────────────────────────────
// Convenience map + type helpers
// ─────────────────────────────────────────────────────────────────────────────

export const powerSyncCollections = {
  patients: patientsCollection,
  appointments: appointmentsCollection,
  medicalRecords: medicalRecordsCollection,
  growthRecords: growthRecordsCollection,
  immunizations: immunizationsCollection,
  prescriptions: prescriptionsCollection,
  vitalSigns: vitalSignsCollection,
  doctors: doctorsCollection,
  services: servicesCollection,
  users: usersCollection,
} as const;

/** The resolved type of every collection in `powerSyncCollections`. */
export type CollectionsMap = {
  [K in keyof typeof powerSyncCollections]: Awaited<
    ReturnType<(typeof powerSyncCollections)[K]>
  >;
};

// Named re-exports for the most common model types
export type {
  PatientType,
  AppointmentModel,
  MedicalRecordsType,
  GrowthRecordType,
  ImmunizationType,
  PrescriptionType,
  VitalSignsType,
  DoctorType,
  ServiceType,
  UserType,
};
