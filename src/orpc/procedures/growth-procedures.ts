// lib/orpc/growth-procedures.ts
import { ORPCError } from "@orpc/client";
import { z } from "zod";

import type { GrowthStatus, Prisma } from "@/prisma/browser";

import { GrowthStatusSchema } from "../../schemas/zod";
import { decimalToNumber } from "../../utils/decimal";
import { authProcedure, resilientAuthProcedure } from "../init";

// Helper functions
const toNumber = (value: number | string | null | undefined): number => {
  if (value === null || value === undefined) return 0;
  return typeof value === "string" ? Number.parseFloat(value) : value;
};

const calculatePercentileFromZScore = (zScore: number): number => {
  const t = 1 / (1 + 0.2316419 * Math.abs(zScore));
  const d = 0.3989423 * Math.exp((-zScore * zScore) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  const percentile = 1 - p;
  return zScore > 0 ? percentile * 100 : (1 - percentile) * 100;
};

// Base growth procedure (requires auth)
export const growthProcedure = authProcedure;

// Resilient growth procedure for critical operations
export const resilientGrowthProcedure = resilientAuthProcedure;

// ============================================
// Core Growth Operations
// ============================================

export const recordGrowth = growthProcedure
  .input(
    z.object({
      patientId: z.string(),
      weight: z.number().optional(),
      height: z.number().optional(),
      headCircumference: z.number().optional(),
      date: z.coerce.date(),
      notes: z.string().optional(),
      measurementType: z.enum(["Weight", "Height", "HeadCircumference"]).optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { patientId, weight, height, headCircumference, date, notes, measurementType } = input;
    const clinicId = context.clinic?.id;
    logger.info("Recording growth measurement", {
      patientId,
      hasWeight: !!weight,
      hasHeight: !!height,
      hasHeadCirc: !!headCircumference
    });

    // Get patient details for age calculation
    const patient = await db.patient.findUniqueOrThrow({
      where: { id: patientId, clinicId },
      include: { user: true }
    });

    const ageDays = Math.floor((date.getTime() - patient.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24));
    const ageMonths = Math.floor(ageDays / 30.44);
    const ageYears = Math.floor(ageMonths / 12);

    const growthRecord = await db.growthRecord.create({
      data: {
        clinicId: clinicId!,
        patientId,
        weight,
        height,
        headCircumference,
        ageDays,
        ageMonths,
        ageYears,
        date,
        notes,
        measurementType,
        recordedById: user?.id
      }
    });

    // Calculate BMI and growth status if both weight and height are provided
    if (weight && height) {
      const bmi = weight / (height / 100) ** 2;
      let growthStatus: GrowthStatus = "NORMAL";

      if (bmi < 18.5) growthStatus = "UNDERWEIGHT";
      else if (bmi >= 25 && bmi < 30) growthStatus = "OVERWEIGHT";
      else if (bmi >= 30) growthStatus = "OBESE";
      else if (height && ageMonths && height < 145) growthStatus = "STUNTED";

      await db.growthRecord.update({
        where: { id: growthRecord.id },
        data: {
          bmi,
          growthStatus,
          classification: growthStatus
        }
      });

      logger.debug("Growth status calculated", { bmi, growthStatus, patientId });
    }

    // Create audit log
    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "CREATE",
        model: "GrowthRecord",
        recordId: growthRecord.id,
        details: `Recorded growth measurements for patient ${patient.user?.name || patientId}`,
        level: "INFO"
      }
    });

    return JSON.parse(JSON.stringify(growthRecord));
  });

export const getGrowthChart = growthProcedure
  .input(z.object({ patientId: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { patientId } = input;

    logger.debug("Fetching growth chart data", { patientId });
    const clinicId = context.clinic?.id;
    const growthRecords = await db.growthRecord.findMany({
      where: { clinicId, patientId, deletedAt: null },
      orderBy: { date: "asc" }
    });

    const chartData = growthRecords.map(record => ({
      date: record.date.toISOString(),
      weight: record.weight,
      height: record.height,
      headCircumference: record.headCircumference,
      bmi: record.bmi,
      ageMonths: record.ageMonths,
      ageYears: record.ageYears,
      growthStatus: record.growthStatus
    }));

    return chartData;
  });

// ============================================
// Growth Record Management
// ============================================

export const listGrowthRecords = growthProcedure
  .input(
    z.object({
      patientId: z.string(),
      page: z.number().int().min(1).default(1),
      pageSize: z.number().int().min(1).max(100).default(20),
      fromDate: z.coerce.date().optional(),
      toDate: z.coerce.date().optional(),
      growthStatus: z.enum(["NORMAL", "OBESE", "OVERWEIGHT", "UNDERWEIGHT", "STUNTED"]).optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { patientId, page, pageSize, fromDate, toDate, growthStatus } = input;
    const clinicId = context.clinic?.id;
    const where: Prisma.GrowthRecordWhereInput = {
      clinicId,
      patientId,
      deletedAt: null,
      ...(fromDate && toDate && { date: { gte: fromDate, lte: toDate } }),
      ...(growthStatus && { growthStatus })
    };

    const [records, total] = await Promise.all([
      db.growthRecord.findMany({
        where,
        include: {
          recordedBy: { select: { id: true, name: true, email: true } },
          medical: { select: { id: true, createdAt: true } },
          vitalSigns: true
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { date: "desc" }
      }),
      db.growthRecord.count({ where })
    ]);

    logger.debug("Listed growth records", { patientId, total, page, pageSize });

    return {
      records: JSON.parse(JSON.stringify(records)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    };
  });

export const getGrowthRecordById = growthProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { id } = input;
    const clinicId = context.clinic?.id;
    logger.debug("Fetching growth record by ID", { id });
    const record = await db.growthRecord.findFirst({
      where: { id, clinicId, deletedAt: null },
      include: {
        patient: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            dateOfBirth: true,
            gender: true,
            user: { select: { name: true, email: true } }
          }
        },
        recordedBy: { select: { id: true, name: true, email: true } },
        medical: true,
        vitalSigns: true
      }
    });

    if (!record) {
      throw new ORPCError("NOT_FOUND", { message: "Growth record not found" });
    }

    return JSON.parse(JSON.stringify(record));
  });

export const updateGrowthRecord = growthProcedure
  .input(
    z.object({
      id: z.string(),
      ageInMonths: z.number().optional(),
      ageInDays: z.number().optional(),
      ageInYears: z.number().optional(),
      growthStatus: GrowthStatusSchema,
      bmi: z.number().optional(),
      weight: z.number().optional(),
      height: z.number().optional(),
      classification: z.string().optional(),
      headCircumference: z.number().optional(),
      date: z.coerce.date().optional(),
      notes: z.string().optional(),
      measurementType: z.enum(["Weight", "Height", "HeadCircumference"]).optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { id, ...updateData } = input;

    logger.info("Updating growth record", { id });
    const clinicId = context.clinic?.id;
    // Get existing record to check patient
    const existing = await db.growthRecord.findFirst({
      where: { id, clinicId, deletedAt: null },
      include: { patient: true }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Growth record not found" });
    }

    // Recalculate age if date changed
    if (updateData.date && existing.patient) {
      const ageDays = Math.floor(
        (updateData.date.getTime() - existing.patient.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24)
      );
      const ageMonths = Math.floor(ageDays / 30.44);
      const ageYears = Math.floor(ageMonths / 12);
      updateData.ageInDays = ageDays;
      updateData.ageInMonths = ageMonths;
      updateData.ageInYears = ageYears;
    }

    const weight = updateData.weight ?? existing.weight;
    const height = updateData.height ?? existing.height;

    // Recalculate BMI and growth status if weight or height changed
    if (weight && height) {
      const bmi = weight / (height / 100) ** 2;
      let growthStatus: GrowthStatus = "NORMAL";

      if (bmi < 18.5) growthStatus = "UNDERWEIGHT";
      else if (bmi >= 25 && bmi < 30) growthStatus = "OVERWEIGHT";
      else if (bmi >= 30) growthStatus = "OBESE";
      else if (height && existing.patient) {
        const ageMonths = updateData.ageInMonths ?? existing.ageMonths;
        if (ageMonths && height < 145) growthStatus = "STUNTED";
      }

      updateData.bmi = bmi;
      updateData.growthStatus = growthStatus;
      updateData.classification = growthStatus;
    }

    const updated = await db.growthRecord.update({
      where: { id },
      data: updateData
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "UPDATE",
        model: "GrowthRecord",
        recordId: id,
        details: `Updated growth record for patient ${existing.patientId}`,
        level: "INFO"
      }
    });

    logger.debug("Growth record updated", { id });
    return JSON.parse(JSON.stringify(updated));
  });

export const deleteGrowthRecord = resilientGrowthProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { id } = input;
    const clinicId = context.clinic?.id;
    logger.warn("Deleting growth record", { id });

    const existing = await db.growthRecord.findFirst({
      where: { id, clinicId, deletedAt: null }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Growth record not found" });
    }

    await db.growthRecord.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        deletedById: user?.id
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "DELETE",
        model: "GrowthRecord",
        recordId: id,
        details: `Soft deleted growth record for patient ${existing.patientId}`,
        level: "WARNING"
      }
    });

    return { success: true, message: "Growth record deleted successfully" };
  });

// ============================================
// Analytics & Statistics
// ============================================

export const getLatestGrowth = growthProcedure
  .input(z.object({ patientId: z.string() }))
  .handler(async ({ context, input }) => {
    const { db } = context;
    const { patientId } = input;
    const clinicId = context.clinic?.id;
    const latest = await db.growthRecord.findFirst({
      where: { clinicId, patientId, deletedAt: null },
      orderBy: { date: "desc" }
    });

    return latest ? JSON.parse(JSON.stringify(latest)) : null;
  });

export const getGrowthStatistics = growthProcedure
  .input(z.object({ patientId: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { patientId } = input;

    logger.debug("Calculating growth statistics", { patientId });
    const clinicId = context.clinic?.id;
    const records = await db.growthRecord.findMany({
      where: { clinicId, patientId, deletedAt: null },
      orderBy: { date: "asc" }
    });

    if (records.length === 0) {
      return { hasData: false, message: "No growth records found" };
    }

    const weights = records.filter(r => r.weight).map(r => toNumber(r.weight));
    const heights = records.filter(r => r.height).map(r => toNumber(r.height));
    const headCircs = records.filter(r => r.headCircumference).map(r => decimalToNumber(r.headCircumference));
    const bmis = records.filter(r => r.bmi).map(r => decimalToNumber(r.bmi));

    const calculateVelocity = (values: number[], dates: Date[]) => {
      if (values.length < 2) return null;
      const totalChange = values[values.length - 1] - values[0];
      const daysDiff = (dates[dates.length - 1].getTime() - dates[0].getTime()) / (1000 * 60 * 60 * 24);
      return daysDiff > 0 ? totalChange / daysDiff : null;
    };

    const dates = records.map(r => r.date);

    const statusCounts = records.reduce<Record<string, number>>((acc, r) => {
      if (r.growthStatus) {
        acc[r.growthStatus] = (acc[r.growthStatus] || 0) + 1;
      }
      return acc;
    }, {});

    let mostCommonStatus = "NORMAL";
    let maxCount = 0;
    for (const [status, count] of Object.entries(statusCounts)) {
      if (count > maxCount) {
        maxCount = count;
        mostCommonStatus = status;
      }
    }

    const stats = {
      hasData: true,
      patientId,
      firstRecordDate: records[0]?.date.toISOString(),
      lastRecordDate: records[records.length - 1]?.date.toISOString(),
      totalRecords: records.length,
      weight:
        weights.length > 0
          ? {
              min: Math.min(...weights),
              max: Math.max(...weights),
              avg: weights.reduce((a, b) => a + toNumber(b), 0) / weights.length,
              latest: weights[weights.length - 1],
              velocity: calculateVelocity(weights, dates)
            }
          : null,
      height:
        heights.length > 0
          ? {
              min: Math.min(...heights),
              max: Math.max(...heights),
              avg: heights.reduce((a, b) => a + toNumber(b), 0) / heights.length,
              latest: heights[heights.length - 1],
              velocity: calculateVelocity(heights, dates)
            }
          : null,
      headCircumference:
        headCircs.length > 0
          ? {
              min: Math.min(...headCircs.map(v => toNumber(v))),
              max: Math.max(...headCircs.map(v => toNumber(v))),
              avg: headCircs.reduce((a, b) => a + toNumber(b), 0) / headCircs.length,
              latest: headCircs[headCircs.length - 1],
              velocity: calculateVelocity(
                headCircs.map(v => toNumber(v)),
                dates
              )
            }
          : null,
      bmi:
        bmis.length > 0
          ? {
              min: Math.min(...bmis.map(v => toNumber(v))),
              max: Math.max(...bmis.map(v => toNumber(v))),
              avg: bmis.reduce((a, b) => a + toNumber(b), 0) / bmis.length,
              latest: bmis[bmis.length - 1]
            }
          : null,
      growthStatusDistribution: statusCounts,
      mostCommonGrowthStatus: mostCommonStatus
    };

    return JSON.parse(JSON.stringify(stats));
  });

export const checkGrowthAlerts = growthProcedure
  .input(z.object({ patientId: z.string() }))
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { patientId } = input;
    const clinicId = context.clinic?.id;
    logger.debug("Checking growth alerts", { patientId });

    const records = await db.growthRecord.findMany({
      where: { clinicId, patientId, deletedAt: null },
      orderBy: { date: "desc" },
      take: 5
    });

    const alerts: Array<{ type: string; message: string; severity: "warning" | "critical" }> = [];

    if (records.length >= 2) {
      const latest = records[0];
      const previous = records[1];

      if (latest.weight && previous.weight) {
        const weightChange = latest.weight - previous.weight;
        const daysDiff = (latest.date.getTime() - previous.date.getTime()) / (1000 * 60 * 60 * 24);
        const changePerWeek = daysDiff > 0 ? (weightChange / daysDiff) * 7 : 0;

        if (changePerWeek < -0.5) {
          alerts.push({
            type: "RAPID_WEIGHT_LOSS",
            message: `Rapid weight loss detected: ${Math.abs(changePerWeek).toFixed(1)}kg/week`,
            severity: "critical"
          });
        } else if (changePerWeek > 0.5) {
          alerts.push({
            type: "RAPID_WEIGHT_GAIN",
            message: `Rapid weight gain detected: ${changePerWeek.toFixed(1)}kg/week`,
            severity: "warning"
          });
        }
      }

      if (latest.height && previous.height && latest.ageMonths && previous.ageMonths) {
        const heightGrowth = latest.height - previous.height;
        const monthsDiff = latest.ageMonths - previous.ageMonths;
        const growthPerMonth = monthsDiff > 0 ? heightGrowth / monthsDiff : 0;

        if (growthPerMonth > 0 && growthPerMonth < 0.3) {
          alerts.push({
            type: "GROWTH_STUNTING",
            message: "Possible growth stunting detected - height velocity below normal",
            severity: "critical"
          });
        }
      }
    }

    const latest = records[0];
    if (latest?.growthStatus === "UNDERWEIGHT") {
      alerts.push({
        type: "UNDERWEIGHT",
        message: "Patient is underweight - consider nutritional assessment",
        severity: "warning"
      });
    } else if (latest?.growthStatus === "OBESE") {
      alerts.push({
        type: "OBESE",
        message: "Patient is obese - consider lifestyle intervention",
        severity: "warning"
      });
    } else if (latest?.growthStatus === "STUNTED") {
      alerts.push({
        type: "STUNTING",
        message: "Patient shows signs of stunting - requires immediate attention",
        severity: "critical"
      });
    }

    return { alerts, hasAlerts: alerts.length > 0 };
  });

// ============================================
// WHO Standards & Z-Scores
// ============================================

export const getWHOGrowthStandards = growthProcedure
  .input(
    z.object({
      gender: z.enum(["MALE", "FEMALE"]),
      ageDays: z.number().optional(),
      ageMonths: z.number().optional(),
      chartType: z.enum(["WFA", "HFA", "HcFA"]).optional(),
      measurementType: z.enum(["Weight", "Height", "HeadCircumference"]).optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db } = context;
    const { gender, ageDays, ageMonths, chartType, measurementType } = input;
    const clinicId = context.clinic?.id;
    const where: Prisma.WHOGrowthStandardWhereInput = {
      clinicId: clinicId!,
      gender
    };

    if (ageDays !== undefined) {
      where.ageDays = ageDays;
    } else if (ageMonths !== undefined) {
      where.ageInMonths = ageMonths;
    }

    if (chartType) {
      where.chartType = chartType;
    }

    if (measurementType) {
      where.measurementType = measurementType;
    }

    const standards = await db.wHOGrowthStandard.findMany({
      where,
      orderBy: { ageDays: "asc" }
    });

    return standards;
  });

export const calculateZScore = growthProcedure
  .input(
    z.object({
      patientId: z.string(),
      measurementType: z.enum(["Weight", "Height", "HeadCircumference"]),
      value: z.number(),
      ageDays: z.number()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { patientId, measurementType, value, ageDays } = input;
    const clinicId = context.clinic?.id;
    const patient = await db.patient.findUniqueOrThrow({
      where: { id: patientId, clinicId }
    });

    const chartTypeMap = {
      Weight: "WFA" as const,
      Height: "HFA" as const,
      HeadCircumference: "HcFA" as const
    };
    const standard = await db.wHOGrowthStandard.findFirst({
      where: {
        clinicId: clinicId!,
        gender: patient.gender,
        chartType: chartTypeMap[measurementType],
        ageDays: { lte: ageDays }
      },
      orderBy: { ageDays: "desc" }
    });

    if (!standard) {
      return { zScore: null, percentile: null, message: "No WHO standard found for this age" };
    }

    let zScore: number | null = null;
    if (standard.lValue && standard.mValue && standard.sValue) {
      const L = standard.lValue;
      const M = standard.mValue;
      const S = standard.sValue;

      if (L === 0) {
        zScore = Math.log(value / M) / S;
      } else {
        zScore = ((value / M) ** L - 1) / (L * S);
      }
    }

    const percentile = zScore !== null ? calculatePercentileFromZScore(zScore) : null;

    let status = "normal";
    if (zScore !== null) {
      if (zScore < -3) status = "severely_underweight";
      else if (zScore < -2) status = "underweight";
      else if (zScore > 3) status = "severely_overweight";
      else if (zScore > 2) status = "overweight";
    }

    logger.debug("Z-score calculated", { patientId, measurementType, zScore, percentile });

    return {
      zScore,
      percentile,
      status,
      standardUsed: {
        ageDays: standard.ageDays,
        lValue: standard.lValue,
        mValue: standard.mValue,
        sValue: standard.sValue
      }
    };
  });

// ============================================
// Bulk Operations & Export
// ============================================

export const bulkImportGrowthRecords = resilientGrowthProcedure
  .input(
    z.object({
      patientId: z.string(),
      records: z.array(
        z.object({
          weight: z.number().optional(),
          height: z.number().optional(),
          headCircumference: z.number().optional(),
          date: z.coerce.date(),
          notes: z.string().optional(),
          measurementType: z.enum(["Weight", "Height", "HeadCircumference"]).optional()
        })
      )
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger, user } = context;
    const { patientId, records } = input;

    logger.info("Bulk importing growth records", { patientId, count: records.length });

    const patient = await db.patient.findUniqueOrThrow({ where: { id: patientId, clinicId: context.clinic?.id } });
    const createdRecords = [];
    const clinicId = context.clinic?.id;
    for (const record of records) {
      const ageDays = Math.floor((record.date.getTime() - patient.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24));
      const ageMonths = Math.floor(ageDays / 30.44);
      const ageYears = Math.floor(ageMonths / 12);

      let bmi: number | undefined;
      let growthStatus: GrowthStatus | undefined;

      if (record.weight && record.height) {
        bmi = record.weight / (record.height / 100) ** 2;
        if (bmi < 18.5) growthStatus = "UNDERWEIGHT";
        else if (bmi >= 25 && bmi < 30) growthStatus = "OVERWEIGHT";
        else if (bmi >= 30) growthStatus = "OBESE";
        else if (record.height && ageMonths && record.height < 145) growthStatus = "STUNTED";
        else growthStatus = "NORMAL";
      }

      const created = await db.growthRecord.create({
        data: {
          clinicId: clinicId!,
          patientId,
          weight: record.weight,
          height: record.height,
          headCircumference: record.headCircumference,
          ageDays,
          ageMonths,
          ageYears,
          date: record.date,
          notes: record.notes,
          measurementType: record.measurementType,
          bmi,
          growthStatus,
          classification: growthStatus,
          recordedById: user?.id
        }
      });
      createdRecords.push(created);
    }

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "BULK_IMPORT",
        model: "GrowthRecord",
        details: `Imported ${createdRecords.length} growth records for patient ${patientId}`,
        level: "INFO"
      }
    });

    return {
      success: true,
      count: createdRecords.length,
      records: JSON.parse(JSON.stringify(createdRecords))
    };
  });

export const exportGrowthData = growthProcedure
  .input(
    z.object({
      patientId: z.string(),
      format: z.enum(["json", "csv"]).default("json"),
      fromDate: z.coerce.date().optional(),
      toDate: z.coerce.date().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { patientId, format, fromDate, toDate } = input;

    const where: Prisma.GrowthRecordWhereInput = {
      clinicId: context.clinic?.id,
      patientId,
      deletedAt: null,
      ...(fromDate && toDate && { date: { gte: fromDate, lte: toDate } })
    };

    const records = await db.growthRecord.findMany({
      where,
      include: {
        patient: { select: { firstName: true, lastName: true, dateOfBirth: true, gender: true } },
        recordedBy: { select: { name: true } }
      },
      orderBy: { date: "asc" }
    });

    if (format === "csv") {
      const headers = [
        "Date",
        "Age (months)",
        "Weight (kg)",
        "Height (cm)",
        "Head Circ (cm)",
        "BMI",
        "Growth Status",
        "Notes"
      ];
      const rows = records.map(r => [
        r.date.toISOString().split("T")[0],
        r.ageMonths?.toString() ?? "",
        r.weight?.toString() ?? "",
        r.height?.toString() ?? "",
        r.headCircumference?.toString() ?? "",
        r.bmi?.toString() ?? "",
        r.growthStatus ?? "",
        r.notes ?? ""
      ]);

      const csv = [headers, ...rows].map(row => row.join(",")).join("\n");
      logger.debug("Growth data exported as CSV", { patientId, recordCount: records.length });
      return { format: "csv", data: csv };
    }

    logger.debug("Growth data exported as JSON", { patientId, recordCount: records.length });
    return { format: "json", data: JSON.parse(JSON.stringify(records)) };
  });

export const compareGrowth = growthProcedure
  .input(
    z.object({
      patientId1: z.string(),
      patientId2: z.string()
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { patientId1, patientId2 } = input;

    const [patient1, patient2, records1, records2] = await Promise.all([
      db.patient.findUniqueOrThrow({ where: { id: patientId1, clinicId: context.clinic?.id } }),
      db.patient.findUniqueOrThrow({ where: { id: patientId2, clinicId: context.clinic?.id } }),
      db.growthRecord.findMany({
        where: { clinicId: context.clinic?.id, patientId: patientId1, deletedAt: null },
        orderBy: { date: "asc" }
      }),
      db.growthRecord.findMany({
        where: { clinicId: context.clinic?.id, patientId: patientId2, deletedAt: null },
        orderBy: { date: "asc" }
      })
    ]);

    const ageMonthsSet = new Set<number>();
    records1.forEach(r => {
      if (r.ageMonths !== null) ageMonthsSet.add(r.ageMonths);
    });
    records2.forEach(r => {
      if (r.ageMonths !== null) ageMonthsSet.add(r.ageMonths);
    });
    const ageMonths = Array.from(ageMonthsSet).sort((a, b) => a - b);

    const map1 = new Map(records1.map(r => [r.ageMonths, r]));
    const map2 = new Map(records2.map(r => [r.ageMonths, r]));

    const alignedData = ageMonths.map(age => ({
      ageMonths: age,
      patient1Weight: map1.get(age)?.weight ?? null,
      patient1Height: map1.get(age)?.height ?? null,
      patient2Weight: map2.get(age)?.weight ?? null,
      patient2Height: map2.get(age)?.height ?? null
    }));

    logger.debug("Growth comparison completed", { patientId1, patientId2 });

    return {
      patient1: {
        id: patient1.id,
        name: `${patient1.firstName} ${patient1.lastName}`,
        gender: patient1.gender
      },
      patient2: {
        id: patient2.id,
        name: `${patient2.firstName} ${patient2.lastName}`,
        gender: patient2.gender
      },
      comparison: alignedData
    };
  });

export const getClinicGrowthPercentiles = growthProcedure
  .input(
    z.object({
      ageGroup: z.enum(["infant", "toddler", "child", "adolescent"]).optional(),
      gender: z.enum(["MALE", "FEMALE"]).optional(),
      measurement: z.enum(["weight", "height", "bmi"]).default("weight")
    })
  )
  .handler(async ({ context, input }) => {
    const { db, logger } = context;
    const { ageGroup, gender, measurement } = input;

    const ageRanges = {
      infant: { min: 0, max: 12 },
      toddler: { min: 12, max: 36 },
      child: { min: 36, max: 120 },
      adolescent: { min: 120, max: 216 }
    };
    const clinicId = context.clinic?.id;

    const where: Prisma.GrowthRecordWhereInput = {
      clinicId,
      deletedAt: null,
      [measurement]: { not: null }
    };

    if (ageGroup) {
      where.ageMonths = { gte: ageRanges[ageGroup].min, lte: ageRanges[ageGroup].max };
    }
    if (gender) {
      where.patient = { gender };
    }

    const records = await db.growthRecord.findMany({
      where,
      include: { patient: { select: { gender: true } } }
    });

    const values = records
      .filter(r => r[measurement as keyof typeof r] !== null)
      .map(r => Number(r[measurement as keyof typeof r]))
      .sort((a, b) => a - b);

    if (values.length === 0) {
      return { message: "No data available for the specified criteria" };
    }

    const percentiles = {
      p5: values[Math.floor(values.length * 0.05)],
      p10: values[Math.floor(values.length * 0.1)],
      p25: values[Math.floor(values.length * 0.25)],
      p50: values[Math.floor(values.length * 0.5)],
      p75: values[Math.floor(values.length * 0.75)],
      p90: values[Math.floor(values.length * 0.9)],
      p95: values[Math.floor(values.length * 0.95)]
    };

    logger.debug("Clinic growth percentiles calculated", {
      measurement,
      ageGroup: ageGroup || "all",
      gender: gender || "all",
      totalRecords: values.length
    });

    return {
      measurement,
      ageGroup: ageGroup || "all",
      gender: gender || "all",
      totalRecords: values.length,
      percentiles
    };
  });
