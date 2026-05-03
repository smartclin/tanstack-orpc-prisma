// lib/orpc/prescription-procedures.ts
import { ORPCError } from "@orpc/client";
import { format as formatDate } from "date-fns";
import z from "zod";

import type { Prisma } from "@/prisma/client";

import type { AppDb } from "../../db";
import {
  CalculatePediatricDoseSchema,
  CreateDoseGuidelineSchema,
  CreateDrugSchema,
  CreatePrescriptionSchema,
  DiscontinuePrescriptionSchema,
  DrugInteractionCheckSchema,
  ListDrugsSchema,
  ListPrescriptionsSchema,
  UpdateDrugSchema,
  UpdatePrescriptionSchema
} from "../../schemas/prescription";
import { adminProcedure, authProcedure, resilientAuthProcedure } from "../init";

// Base procedures
export const prescriptionProcedure = authProcedure;
export const adminPrescriptionProcedure = adminProcedure;
export const resilientPrescriptionProcedure = resilientAuthProcedure;

// ============================================
// Prescription Management
// ============================================

export const createPrescription = prescriptionProcedure
  .input(CreatePrescriptionSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { medicalRecordId, doctorId, patientId, encounterId, prescribedItems, ...rest } = input;
    const clinicId = clinic?.id ?? "";

    logger.info("Creating prescription", {
      patientId,
      doctorId,
      itemCount: prescribedItems.length
    });

    // Validate medical record exists
    const medicalRecord = await db.medicalRecords.findFirst({
      where: { id: medicalRecordId, clinicId, isDeleted: false }
    });

    if (!medicalRecord) {
      throw new ORPCError("NOT_FOUND", { message: "Medical record not found" });
    }

    // Validate patient exists
    const patient = await db.patient.findFirst({
      where: { id: patientId, clinicId, isDeleted: false },
      include: { user: { select: { name: true, email: true } } }
    });

    if (!patient) {
      throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
    }

    // Validate doctor exists
    const doctor = await db.doctor.findFirst({
      where: { id: doctorId, clinicId, isDeleted: false },
      include: { user: { select: { name: true } } }
    });

    if (!doctor) {
      throw new ORPCError("NOT_FOUND", { message: "Doctor not found" });
    }

    // Validate drugs and check availability
    for (const item of prescribedItems) {
      const drug = await db.drug.findFirst({
        where: {
          id: item.drugId,
          OR: [{ clinicId }, { clinicId: null }],
          isAvailable: true
        }
      });

      if (!drug) {
        throw new ORPCError("NOT_FOUND", {
          message: `Drug ${item.drugId} not found or not available`
        });
      }

      if (drug.requiresPrescription && !doctorId) {
        throw new ORPCError("BAD_REQUEST", {
          message: `Drug ${drug.name} requires a prescription`
        });
      }

      // Check if drug is controlled substance
      if (drug.isControlled) {
        logger.warn("Prescribing controlled substance", {
          drugName: drug.name,
          patientId,
          doctorId
        });
      }
    }

    // Create prescription
    const prescription = await db.prescription.create({
      data: {
        clinicId: clinicId!,
        medicalRecordId,
        doctorId,
        patientId,
        encounterId,
        issuedDate: new Date(),
        ...rest,
        prescribedItems: {
          create: prescribedItems.map(item => ({
            ...item,
            clinicId: clinicId!
          }))
        },
        createdById: user?.id
      },
      include: {
        prescribedItems: {
          include: {
            drug: {
              include: {
                guidelines: true
              }
            }
          }
        },
        doctor: { include: { user: { select: { name: true } } } },
        patient: { include: { user: { select: { name: true, email: true } } } },
        encounter: true,
        medicalRecord: true
      }
    });

    // Create notification for patient
    await db.notification.create({
      data: {
        clinicId: clinicId!,
        userId: patient.userId!,
        title: "New Prescription",
        message: `Dr. ${doctor.user?.name} has prescribed ${prescribedItems.length} medication(s) for you.`,
        type: "info",
        metadata: { prescriptionId: prescription.id }
      }
    });

    // Create audit log
    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "CREATE",
        model: "Prescription",
        recordId: prescription.id,
        details: `Created prescription with ${prescribedItems.length} items for patient ${patient.user?.name}`,
        level: "INFO"
      }
    });

    logger.info("Prescription created successfully", { prescriptionId: prescription.id });
    return JSON.parse(JSON.stringify(prescription));
  });

export const updatePrescription = prescriptionProcedure
  .input(UpdatePrescriptionSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const clinicId = clinic?.id ?? "";
    const { id, prescribedItems, ...updateData } = input;

    logger.info("Updating prescription", { prescriptionId: id });

    const existing = await db.prescription.findFirst({
      where: { id, clinicId },
      include: { patient: { include: { user: true } } }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Prescription not found" });
    }

    // Update prescription basic info
    if (Object.keys(updateData).length > 0) {
      await db.prescription.update({
        where: { id },
        data: {
          ...updateData,
          updatedById: user?.id,
          updatedAt: new Date()
        }
      });
    }

    // Update prescribed items if provided
    if (prescribedItems) {
      const existingItems = await db.prescribedItem.findMany({
        where: { prescriptionId: id }
      });

      const existingIds = new Set(existingItems.map(i => i.id));
      const updatedIds = new Set(prescribedItems.filter(i => i.id).map(i => i.id!));

      // Delete removed items
      const toDelete = [...existingIds].filter(id => !updatedIds.has(id));
      if (toDelete.length > 0) {
        await db.prescribedItem.deleteMany({
          where: { id: { in: toDelete } }
        });
      }

      // Update or create items
      for (const item of prescribedItems) {
        if (item.id) {
          await db.prescribedItem.update({
            where: { id: item.id },
            data: {
              drugId: item.drugId,
              drugName: item.drugName,
              dosageValue: item.dosageValue,
              dosageUnit: item.dosageUnit,
              frequency: item.frequency,
              duration: item.duration,
              instructions: item.instructions,
              drugRoute: item.drugRoute
            }
          });
        } else {
          await db.prescribedItem.create({
            data: {
              prescriptionId: id,
              clinicId: clinicId!,
              drugId: item.drugId,
              drugName: item.drugName,
              dosageValue: item.dosageValue,
              dosageUnit: item.dosageUnit,
              frequency: item.frequency,
              duration: item.duration,
              instructions: item.instructions,
              drugRoute: item.drugRoute
            }
          });
        }
      }
    }

    const prescription = await db.prescription.findUnique({
      where: { id },
      include: {
        prescribedItems: {
          include: {
            drug: { include: { guidelines: true } }
          }
        },
        doctor: { include: { user: { select: { name: true } } } },
        patient: { include: { user: { select: { name: true, email: true } } } },
        encounter: true
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "UPDATE",
        model: "Prescription",
        recordId: id,
        details: "Updated prescription",
        level: "INFO"
      }
    });

    logger.info("Prescription updated", { prescriptionId: id });
    return JSON.parse(JSON.stringify(prescription));
  });

export const getPrescriptionById = prescriptionProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const clinicId = clinic?.id ?? "";
    const { id } = input;

    const prescription = await db.prescription.findFirst({
      where: { id, clinicId },
      include: {
        prescribedItems: {
          include: {
            drug: {
              include: {
                guidelines: true
              }
            }
          }
        },
        doctor: { include: { user: { select: { name: true, email: true } } } },
        patient: {
          include: {
            user: { select: { name: true, email: true, phone: true } },
            doctor: true
          }
        },
        encounter: true,
        medicalRecord: {
          include: {
            vitalSigns: true
          }
        }
      }
    });

    if (!prescription) {
      throw new ORPCError("NOT_FOUND", { message: "Prescription not found" });
    }

    // Check access permissions
    const hasAccess = await checkPrescriptionAccess(db, user!.id, prescription.doctorId, prescription.patientId);
    if (!hasAccess) {
      throw new ORPCError("FORBIDDEN", { message: "You don't have access to this prescription" });
    }

    logger.debug("Retrieved prescription", { prescriptionId: id });
    return JSON.parse(JSON.stringify(prescription));
  });

export const listPrescriptions = prescriptionProcedure
  .input(ListPrescriptionsSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const clinicId = clinic?.id ?? "";
    const { patientId, doctorId, status, page, pageSize, fromDate, toDate, search } = input;

    logger.debug("Listing prescriptions", { patientId, doctorId, status, page });

    const where: Prisma.PrescriptionWhereInput = {
      clinicId
    };

    if (patientId) where.patientId = patientId;
    if (doctorId) where.doctorId = doctorId;
    if (status) where.status = status;
    if (fromDate && toDate) {
      where.issuedDate = { gte: fromDate, lte: toDate };
    }

    if (search) {
      where.OR = [
        { patient: { user: { name: { contains: search, mode: "insensitive" } } } },
        { doctor: { user: { name: { contains: search, mode: "insensitive" } } } },
        { medicationName: { contains: search, mode: "insensitive" } },
        { prescribedItems: { some: { drugName: { contains: search, mode: "insensitive" } } } }
      ];
    }

    // Role-based filtering
    if (user?.role === "patient") {
      const patient = await db.patient.findFirst({ where: { userId: user.id } });
      if (patient) {
        where.patientId = patient.id;
      }
    } else if (user?.role === "doctor") {
      const doctor = await db.doctor.findFirst({ where: { userId: user.id } });
      if (doctor) {
        where.doctorId = doctor.id;
      }
    }

    const [prescriptions, total] = await Promise.all([
      db.prescription.findMany({
        where,
        include: {
          prescribedItems: {
            include: { drug: true },
            take: 5
          },
          doctor: { include: { user: { select: { name: true } } } },
          patient: { include: { user: { select: { name: true } } } },
          encounter: true
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { issuedDate: "desc" }
      }),
      db.prescription.count({ where })
    ]);

    return {
      prescriptions: JSON.parse(JSON.stringify(prescriptions)),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    };
  });

export const getActivePrescriptions = prescriptionProcedure
  .input(z.object({ patientId: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const clinicId = clinic?.id ?? "";
    const { patientId } = input;
    const now = new Date();

    logger.debug("Getting active prescriptions", { patientId });

    const prescriptions = await db.prescription.findMany({
      where: {
        clinicId,
        patientId,
        status: "active",
        OR: [{ endDate: null }, { endDate: { gt: now } }]
      },
      include: {
        prescribedItems: {
          include: {
            drug: {
              include: {
                guidelines: true
              }
            }
          }
        },
        doctor: { include: { user: { select: { name: true } } } }
      },
      orderBy: { issuedDate: "desc" }
    });

    return JSON.parse(JSON.stringify(prescriptions));
  });

export const discontinuePrescription = prescriptionProcedure
  .input(DiscontinuePrescriptionSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const clinicId = clinic?.id ?? "";
    const { id, reason } = input;

    logger.warn("Discontinuing prescription", { prescriptionId: id, reason });

    const existing = await db.prescription.findFirst({
      where: { id, clinicId },
      include: {
        patient: { include: { user: true } },
        doctor: { include: { user: { select: { name: true } } } }
      }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Prescription not found" });
    }

    const updated = await db.prescription.update({
      where: { id },
      data: {
        status: "discontinued",
        endDate: new Date(),
        discontinuationReason: reason,
        discontinuedById: user?.id,
        discontinuedAt: new Date()
      }
    });

    await db.notification.create({
      data: {
        clinicId: clinicId!,
        userId: existing.patient.userId!,
        title: "Prescription Discontinued",
        message: `Dr. ${existing.doctor?.user?.name} has discontinued your prescription${reason ? `: ${reason}` : ""}`,
        type: "warning",
        metadata: { prescriptionId: id }
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "DISCONTINUE",
        model: "Prescription",
        recordId: id,
        details: `Discontinued prescription${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    logger.info("Prescription discontinued", { prescriptionId: id });
    return JSON.parse(JSON.stringify(updated));
  });

// ============================================
// Drug Management
// ============================================

export const createDrug = adminPrescriptionProcedure.input(CreateDrugSchema).handler(async ({ context, input }) => {
  const { clinic, db, logger, user } = context;
  const clinicId = clinic?.id ?? "";

  logger.info("Creating drug", { name: input.name });

  // Check for duplicate drug name
  const existing = await db.drug.findFirst({
    where: {
      name: input.name,
      OR: [{ clinicId }, { clinicId: null }]
    }
  });

  if (existing) {
    throw new ORPCError("CONFLICT", {
      message: `Drug with name "${input.name}" already exists`
    });
  }

  const drug = await db.drug.create({
    data: {
      ...input,
      clinicId: clinicId!,
      createdById: user?.id
    }
  });

  await db.auditLog.create({
    data: {
      clinicId: clinicId!,
      userId: user!.id,
      action: "CREATE",
      model: "Drug",
      recordId: drug.id,
      details: `Created drug: ${input.name}`,
      level: "INFO"
    }
  });

  logger.info("Drug created", { drugId: drug.id });
  return drug;
});

export const updateDrug = adminPrescriptionProcedure.input(UpdateDrugSchema).handler(async ({ context, input }) => {
  const { clinic, db, logger, user } = context;
  const clinicId = clinic?.id ?? "";
  const { id, ...updateData } = input;

  logger.info("Updating drug", { drugId: id });

  const existing = await db.drug.findFirst({
    where: { id, OR: [{ clinicId }, { clinicId: null }] }
  });

  if (!existing) {
    throw new ORPCError("NOT_FOUND", { message: "Drug not found" });
  }

  const drug = await db.drug.update({
    where: { id },
    data: {
      ...updateData,
      updatedById: user?.id,
      updatedAt: new Date()
    }
  });

  await db.auditLog.create({
    data: {
      clinicId: clinicId!,
      userId: user!.id,
      action: "UPDATE",
      model: "Drug",
      recordId: id,
      details: `Updated drug: ${drug.name}`,
      level: "INFO"
    }
  });

  logger.info("Drug updated", { drugId: id });
  return drug;
});

export const listDrugs = prescriptionProcedure.input(ListDrugsSchema).handler(async ({ context, input }) => {
  const { clinic, db, logger } = context;
  const clinicId = clinic?.id ?? "";
  const { search, category, requiresPrescription, isAvailable, page, pageSize } = input;

  logger.debug("Listing drugs", { search, category, page });

  const where: Prisma.DrugWhereInput = {
    OR: [{ clinicId }, { clinicId: null }]
  };

  if (isAvailable !== undefined) where.isAvailable = isAvailable;
  if (requiresPrescription !== undefined) where.requiresPrescription = requiresPrescription;
  if (category) where.category = category;

  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { genericName: { contains: search, mode: "insensitive" } }
    ];
  }

  const [drugs, total] = await Promise.all([
    db.drug.findMany({
      where,
      include: {
        guidelines: {
          take: 3
        },
        _count: {
          select: { prescribedItems: true }
        }
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { name: "asc" }
    }),
    db.drug.count({ where })
  ]);

  return {
    drugs,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    }
  };
});

export const getDrugById = prescriptionProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db } = context;
    const clinicId = clinic?.id ?? "";
    const { id } = input;

    const drug = await db.drug.findFirst({
      where: {
        id,
        OR: [{ clinicId }, { clinicId: null }]
      },
      include: {
        guidelines: true,
        prescribedItems: {
          include: {
            prescription: {
              include: {
                patient: { include: { user: { select: { name: true } } } },
                doctor: { include: { user: { select: { name: true } } } }
              }
            }
          },
          take: 10,
          orderBy: { createdAt: "desc" }
        }
      }
    });

    if (!drug) {
      throw new ORPCError("NOT_FOUND", { message: "Drug not found" });
    }

    return drug;
  });

export const deleteDrug = adminPrescriptionProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const clinicId = clinic?.id ?? "";
    const { id } = input;

    logger.warn("Deleting drug", { drugId: id });

    // Check if drug is being used in prescriptions
    const usageCount = await db.prescribedItem.count({
      where: { drugId: id, clinicId }
    });

    if (usageCount > 0) {
      throw new ORPCError("CONFLICT", {
        message: `Cannot delete drug that is used in ${usageCount} prescriptions. Consider marking as unavailable instead.`
      });
    }

    await db.drug.delete({ where: { id } });

    await db.auditLog.create({
      data: {
        clinicId: clinicId!,
        userId: user!.id,
        action: "DELETE",
        model: "Drug",
        recordId: id,
        details: "Deleted drug",
        level: "WARNING"
      }
    });

    logger.info("Drug deleted", { drugId: id });
    return { success: true, message: "Drug deleted successfully" };
  });

// ============================================
// Dose Guidelines
// ============================================

export const createDoseGuideline = adminPrescriptionProcedure
  .input(CreateDoseGuidelineSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const clinicId = clinic?.id ?? "";

    logger.info("Creating dose guideline", {
      drugId: input.drugId,
      route: input.route,
      indication: input.clinicalIndication
    });

    // Verify drug exists
    const drug = await db.drug.findFirst({
      where: {
        id: input.drugId,
        OR: [{ clinicId }, { clinicId: null }]
      }
    });

    if (!drug) {
      throw new ORPCError("NOT_FOUND", { message: "Drug not found" });
    }

    const guideline = await db.doseGuideline.create({
      data: input,
      include: { drug: true }
    });

    logger.info("Dose guideline created", { guidelineId: guideline.id });
    return guideline;
  });

export const listDoseGuidelines = prescriptionProcedure
  .input(
    z.object({
      drugId: z.string().optional(),
      route: z.string().optional(),
      clinicalIndication: z.string().optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { clinic, db } = context;
    const clinicId = clinic?.id ?? "";

    const where: Prisma.DoseGuidelineWhereInput = {
      ...(input.drugId && { drugId: input.drugId }),
      ...(input.route && { route: input.route }),
      ...(input.clinicalIndication && {
        clinicalIndication: { contains: input.clinicalIndication, mode: "insensitive" }
      }),
      drug: {
        OR: [{ clinicId }, { clinicId: null }]
      }
    };

    const guidelines = await db.doseGuideline.findMany({
      where,
      include: { drug: true },
      orderBy: { createdAt: "desc" }
    });

    return guidelines;
  });

// ============================================
// Clinical Calculations & Validations
// ============================================

export const calculatePediatricDose = prescriptionProcedure
  .input(CalculatePediatricDoseSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const clinicId = clinic?.id ?? "";
    const { drugId, patientId, weightKg, ageDays, clinicalIndication, route } = input;

    logger.info("Calculating pediatric dose", { drugId, patientId, clinicalIndication, route });

    // Get patient info if needed
    let patientWeight = weightKg;
    let patientAgeDays = ageDays;

    if (!patientWeight || !patientAgeDays) {
      const patient = await db.patient.findFirst({
        where: { id: patientId, clinicId },
        include: {
          growthRecords: {
            where: { weight: { not: null } },
            orderBy: { date: "desc" },
            take: 1
          }
        }
      });

      if (!patient) {
        throw new ORPCError("NOT_FOUND", { message: "Patient not found" });
      }

      patientWeight = patientWeight || patient.growthRecords[0]?.weight || undefined;
      patientAgeDays = patientAgeDays || patient.ageDays || undefined;
    }

    // Find applicable dose guidelines
    const guidelines = await db.doseGuideline.findMany({
      where: {
        drugId,
        route,
        clinicalIndication,
        OR: [
          { gestationalAgeWeeksMin: null, gestationalAgeWeeksMax: null },
          {
            AND: [
              { gestationalAgeWeeksMin: { lte: patientAgeDays ? patientAgeDays / 7 : undefined } },
              { gestationalAgeWeeksMax: { gte: patientAgeDays ? patientAgeDays / 7 : undefined } },
              { postNatalAgeDaysMin: { lte: patientAgeDays } },
              { postNatalAgeDaysMax: { gte: patientAgeDays } }
            ]
          }
        ]
      }
    });

    if (guidelines.length === 0) {
      throw new ORPCError("NOT_FOUND", {
        message: "No dose guidelines found for this drug, route, and indication"
      });
    }

    const guideline = guidelines[0];
    const calculations: Array<{
      type: "weight_based" | "max_daily" | "volume_calculation";
      patientWeight?: number;
      minDose?: { value: number; unit: string };
      maxDose?: { value: number; unit: string };
      recommendedDose?: { value: number; unit: string };
      maxDosePer24h?: { value: number; unit: string };
      stockConcentration?: string;
      minInfusionTime?: string | null;
      compatibilityDiluent?: string | null;
    }> = [];

    if (patientWeight && guideline.minDosePerKg && guideline.maxDosePerKg) {
      const minDose = patientWeight * guideline.minDosePerKg;
      const maxDose = patientWeight * guideline.maxDosePerKg;

      calculations.push({
        type: "weight_based",
        patientWeight,
        minDose: { value: minDose, unit: guideline.doseUnit || "mg" },
        maxDose: { value: maxDose, unit: guideline.doseUnit || "mg" },
        recommendedDose: { value: (minDose + maxDose) / 2, unit: guideline.doseUnit || "mg" }
      });
    }

    if (guideline.maxDosePer24h) {
      calculations.push({
        type: "max_daily",
        maxDosePer24h: { value: guideline.maxDosePer24h, unit: guideline.doseUnit || "mg" }
      });
    }

    if (guideline.stockConcentrationMgMl) {
      calculations.push({
        type: "volume_calculation",
        stockConcentration: `${guideline.stockConcentrationMgMl} mg/ml`,
        minInfusionTime: guideline.minInfusionTimeMin ? `${guideline.minInfusionTimeMin} minutes` : null,
        compatibilityDiluent: guideline.compatibilityDiluent
      });
    }

    const drug = await db.drug.findUnique({ where: { id: drugId } });

    return {
      drug,
      guideline,
      calculations,
      patientContext: { weightKg: patientWeight, ageDays: patientAgeDays }
    };
  });

export const checkDrugInteractions = prescriptionProcedure
  .input(DrugInteractionCheckSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const clinicId = clinic?.id ?? "";
    const { patientId, newDrugId } = input;

    logger.info("Checking drug interactions", { patientId, newDrugId });

    // Get patient's current active prescriptions
    const activePrescriptions = await db.prescription.findMany({
      where: {
        clinicId,
        patientId,
        status: "active",
        OR: [{ endDate: null }, { endDate: { gt: new Date() } }]
      },
      include: {
        prescribedItems: {
          include: { drug: true }
        }
      }
    });

    const currentDrugs = new Map();
    activePrescriptions.forEach(p => {
      p.prescribedItems.forEach(item => {
        if (item.drug) {
          currentDrugs.set(item.drugId, item.drug);
        }
      });
    });

    const newDrug = await db.drug.findFirst({
      where: {
        id: newDrugId,
        OR: [{ clinicId }, { clinicId: null }]
      }
    });

    if (!newDrug) {
      throw new ORPCError("NOT_FOUND", { message: "Drug not found" });
    }

    const warnings = [];

    // Check for duplicate therapy
    if (currentDrugs.has(newDrugId)) {
      warnings.push({
        type: "duplicate_therapy",
        severity: "warning",
        message: "Patient is already prescribed this medication"
      });
    }

    // Check for same class/similar drugs
    if (newDrug.category) {
      for (const [id, drug] of currentDrugs) {
        if (drug.category === newDrug.category && id !== newDrugId) {
          warnings.push({
            type: "same_class",
            severity: "caution",
            message: `Patient is already taking ${drug.name} (same class as ${newDrug.name})`
          });
        }
      }
    }

    // TODO: Implement actual drug interaction checking with a drug database API
    // This would typically integrate with services like DrugBank, FirstDatabank, etc.

    return {
      currentDrugs: Array.from(currentDrugs.values()),
      newDrug,
      warnings,
      recommendations: warnings.length === 0 ? "No interactions detected" : "Review warnings before prescribing",
      severity: warnings.some(w => w.severity === "warning") ? "warning" : "info"
    };
  });

// ============================================
// Analytics
// ============================================

export const getPrescriptionAnalytics = adminPrescriptionProcedure
  .input(
    z.object({
      fromDate: z.coerce.date(),
      toDate: z.coerce.date(),
      groupBy: z.enum(["drug", "doctor", "patient", "category"]).default("drug")
    })
  )
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const clinicId = clinic?.id ?? "";
    const { fromDate, toDate, groupBy } = input;

    logger.info("Generating prescription analytics", { fromDate, toDate, groupBy });

    const prescriptions = await db.prescription.findMany({
      where: {
        clinicId,
        issuedDate: { gte: fromDate, lte: toDate }
      },
      include: {
        prescribedItems: { include: { drug: true } },
        doctor: { include: { user: { select: { name: true } } } },
        patient: {
          include: {
            user: { select: { name: true } }
          }
        }
      }
    });

    interface AnalyticsResult {
      type: string;
      data: Array<{
        name: string;
        count: number;
        averageDosage?: number;
      }>;
      totalPrescriptions: number;
      totalItems?: number;
      period?: { fromDate: Date; toDate: Date };
    }

    let analytics: AnalyticsResult;

    if (groupBy === "drug") {
      const drugMap = new Map();
      prescriptions.forEach(p => {
        p.prescribedItems.forEach(item => {
          const drugName = item.drug?.name || item.drugName || "Unknown";
          const current = drugMap.get(drugName) || { count: 0, totalDosage: 0 };
          current.count++;
          current.totalDosage += item.dosageValue;
          drugMap.set(drugName, current);
        });
      });

      analytics = {
        type: "drug",
        data: Array.from(drugMap.entries()).map(([name, data]) => ({
          name,
          count: data.count,
          averageDosage: data.totalDosage / data.count
        })),
        totalPrescriptions: prescriptions.length,
        totalItems: prescriptions.reduce((sum, p) => sum + p.prescribedItems.length, 0)
      };
    } else if (groupBy === "doctor") {
      const doctorMap = new Map();
      prescriptions.forEach(p => {
        const doctorName = p.doctor?.user?.name || "Unknown";
        doctorMap.set(doctorName, (doctorMap.get(doctorName) || 0) + 1);
      });

      analytics = {
        type: "doctor",
        data: Array.from(doctorMap.entries()).map(([name, count]) => ({ name, count })),
        totalPrescriptions: prescriptions.length
      };
    } else if (groupBy === "patient") {
      const patientMap = new Map();
      prescriptions.forEach(p => {
        const patientName = p.patient?.user?.name || "Unknown";
        patientMap.set(patientName, (patientMap.get(patientName) || 0) + 1);
      });

      analytics = {
        type: "patient",
        data: Array.from(patientMap.entries()).map(([name, count]) => ({ name, count })),
        totalPrescriptions: prescriptions.length
      };
    } else {
      // Group by category
      const categoryMap = new Map();
      prescriptions.forEach(p => {
        p.prescribedItems.forEach(item => {
          const category = item.drug?.category || "Uncategorized";
          categoryMap.set(category, (categoryMap.get(category) || 0) + 1);
        });
      });

      analytics = {
        type: "category",
        data: Array.from(categoryMap.entries()).map(([name, count]) => ({ name, count })),
        totalPrescriptions: prescriptions.length
      };
    }

    analytics.period = { fromDate, toDate };

    return analytics;
  });

// ============================================
// Export Function
// ============================================

export const exportPrescriptions = adminPrescriptionProcedure
  .input(
    z.object({
      fromDate: z.coerce.date(),
      toDate: z.coerce.date(),
      format: z.enum(["json", "csv"]).default("json"),
      status: z.enum(["active", "completed", "discontinued", "expired"]).optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const clinicId = clinic?.id ?? "";
    const { fromDate, toDate, format, status } = input;

    const where: Prisma.PrescriptionWhereInput = {
      clinicId,
      issuedDate: { gte: fromDate, lte: toDate }
    };
    if (status) where.status = status;

    const prescriptions = await db.prescription.findMany({
      where,
      include: {
        prescribedItems: { include: { drug: true } },
        doctor: { include: { user: { select: { name: true } } } },
        patient: { include: { user: { select: { name: true } } } }
      },
      orderBy: { issuedDate: "asc" }
    });

    if (format === "csv") {
      const headers = ["ID", "Date", "Patient", "Doctor", "Medications", "Status", "Instructions"];
      const rows = prescriptions.map(p => [
        p.id,
        formatDate(p.issuedDate, "yyyy-MM-dd"),
        p.patient?.user?.name || "N/A",
        p.doctor?.user?.name || "N/A",
        p.prescribedItems.map(i => `${i.drugName || i.drug?.name} ${i.dosageValue}${i.dosageUnit}`).join("; "),
        p.status,
        p.instructions || ""
      ]);

      const csv = [headers, ...rows].map(row => row.join(",")).join("\n");
      logger.info("Prescriptions exported as CSV", { count: prescriptions.length });
      return { format: "csv", data: csv };
    }

    logger.info("Prescriptions exported as JSON", { count: prescriptions.length });
    return { format: "json", data: JSON.parse(JSON.stringify(prescriptions)) };
  });

// ============================================
// Helper Functions
// ============================================

async function checkPrescriptionAccess(
  db: AppDb,
  userId: string,
  prescriptionDoctorId: string | null,
  prescriptionPatientId: string
): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { patient: true, doctor: true }
  });

  if (!user) return false;

  if (user.role === "admin" || user.role === "staff") return true;
  if (user.role === "doctor" && user.doctor) {
    return prescriptionDoctorId === user.doctor.id;
  }
  if (user.role === "patient" && user.patient) {
    return prescriptionPatientId === user.patient.id;
  }

  return false;
}
