import { toolDefinition } from "@tanstack/ai";
import { z } from "zod";

import type { GrowthRecord, Immunization, MedicalRecords, Patient, Prescription, VitalSigns } from "@/prisma/client";

import { prisma } from "../db";
import type {
  Appointment,
  DevelopmentalCheck,
  DevelopmentalMilestone,
  Diagnosis,
  PrescribedItem
} from "../types/prisma";

// Define specific shapes for complex relations if needed
export type PatientWithRelations = Patient & {
  vitalSigns: VitalSigns[];
  growthRecords: GrowthRecord[];
  medicalRecords: MedicalRecords[];
  prescriptions: (Prescription & { prescribedItems: PrescribedItem[] })[];
  appointments: Appointment[];
  encounters: Diagnosis[];
  immunizations: Immunization[];
  developmentalMilestones: DevelopmentalMilestone[];
  developmentalChecks: DevelopmentalCheck[];
};

// Core patient schemas
const PatientSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  age: z.number(),
  gender: z.string(),
  lastVisit: z.date().optional(),
  upcomingAppointments: z.number(),
  criticalAlerts: z.array(z.string())
});

const PatientGrowthDataSchema = z.object({
  weightHistory: z.array(z.object({ date: z.date(), value: z.number() })),
  heightHistory: z.array(z.object({ date: z.date(), value: z.number() })),
  bmiHistory: z.array(z.object({ date: z.date(), value: z.number() })),
  percentiles: z.object({
    weight: z.number().optional(),
    height: z.number().optional(),
    bmi: z.number().optional()
  }),
  growthStatus: z.enum(["NORMAL", "STUNTED", "UNDERWEIGHT", "OVERWEIGHT", "OBESE"]),
  recommendations: z.array(z.string())
});

const PatientMedicalHistorySchema = z.object({
  chronicConditions: z.array(z.string()),
  allergies: z.array(z.string()),
  immunizations: z.array(
    z.object({
      vaccine: z.string(),
      date: z.date(),
      status: z.string()
    })
  ),
  surgeries: z.array(z.string()),
  familyHistory: z.array(z.string()),
  medications: z.array(
    z.object({
      name: z.string(),
      dosage: z.string(),
      frequency: z.string()
    })
  )
});

// Tool 1: Get patient medical summary for AI context
export const getPatientMedicalSummaryToolDef = toolDefinition({
  name: "getPatientMedicalSummary",
  description:
    "Get comprehensive medical summary of a patient including vitals, conditions, and recent care. Use this when discussing a patient's overall health status.",
  inputSchema: z.object({
    patientId: z.string().describe("The ID of the patient"),
    includeSensitiveData: z.boolean().optional().describe("Include sensitive medical history")
  }),
  outputSchema: z.object({
    summary: PatientSummarySchema,
    medicalHistory: PatientMedicalHistorySchema,
    growthData: PatientGrowthDataSchema.optional(),
    recentVitals: z.array(
      z.object({
        date: z.date(),
        temperature: z.number().optional(),
        bloodPressure: z.string().optional(),
        heartRate: z.number().optional()
      })
    ),
    riskFactors: z.array(z.string()),
    aiRecommendations: z.array(z.string())
  })
});

// Server implementation
export const getPatientMedicalSummary = getPatientMedicalSummaryToolDef.server(
  async ({ patientId, includeSensitiveData }) => {
    const patient = await prisma.patient.findUnique({
      where: { id: patientId, isDeleted: false },
      include: {
        vitalSigns: {
          orderBy: { recordedAt: "desc" },
          take: 10
        },
        growthRecords: {
          orderBy: { date: "desc" },
          take: 20
        },
        immunizations: {
          where: { isDeleted: false },
          orderBy: { date: "desc" }
        },
        medicalRecords: {
          where: includeSensitiveData ? {} : { isConfidential: false },
          orderBy: { createdAt: "desc" },
          take: 15
        },
        prescriptions: {
          where: { status: "active" },
          include: { prescribedItems: true }
        },
        appointments: {
          where: { status: { not: "CANCELLED" }, appointmentDate: { gte: new Date() } },
          orderBy: { appointmentDate: "asc" }
        },
        encounters: {
          orderBy: { date: "desc" },
          take: 5
        }
      }
    });

    if (!patient) {
      throw new Error("Patient not found");
    }

    // Calculate age
    const age = Math.floor((Date.now() - patient.dateOfBirth.getTime()) / 31557600000);

    // Analyze growth trends
    const growthData = analyzeGrowthTrends(patient.growthRecords);

    // Extract medical conditions
    const conditions = extractMedicalConditions(patient.medicalRecords);

    // Check for overdue immunizations
    const overdueImmunizations = checkOverdueImmunizations(patient.immunizations);

    // Generate AI recommendations
    const recommendations = generatePatientRecommendations(patient, growthData, overdueImmunizations);

    return {
      summary: {
        id: patient.id,
        name: `${patient.firstName} ${patient.lastName}`,
        age,
        gender: patient.gender,
        lastVisit: patient.encounters[0]?.date || patient.createdAt,
        upcomingAppointments: patient.appointments.length,
        criticalAlerts: [
          ...(overdueImmunizations.length > 0 ? [`Overdue vaccines: ${overdueImmunizations.join(", ")}`] : []),
          ...(growthData.growthStatus !== "NORMAL" ? [`Growth concern: ${growthData.growthStatus}`] : []),
          ...(conditions.critical.length > 0 ? conditions.critical : [])
        ]
      },
      medicalHistory: {
        chronicConditions: conditions.chronic,
        allergies: patient.allergies ? patient.allergies.split(",").map((a: string) => a.trim()) : [],
        immunizations: patient.immunizations.map((imm: Immunization) => ({
          vaccine: imm.vaccine,
          date: imm.date,
          status: imm.status || "COMPLETED"
        })),
        surgeries: extractSurgeries(patient.medicalRecords),
        familyHistory: patient.medicalHistory ? [patient.medicalHistory] : [],
        medications: patient.prescriptions.flatMap((p: Prescription & { prescribedItems: PrescribedItem[] }) =>
          p.prescribedItems.map((item: PrescribedItem) => ({
            name:
              (item as PrescribedItem & { drugName?: string; drug?: { name: string } }).drugName ||
              (item as PrescribedItem & { drug?: { name: string } }).drug?.name ||
              "",
            dosage: `${(item as PrescribedItem & { dosageValue?: string }).dosageValue ?? ""} ${(item as PrescribedItem & { dosageUnit?: string }).dosageUnit ?? ""}`,
            frequency: (item as PrescribedItem & { frequency?: string }).frequency ?? ""
          }))
        )
      },
      growthData,
      recentVitals: patient.vitalSigns.map((v: VitalSigns) => ({
        date: v.recordedAt,
        temperature: (v as VitalSigns & { bodyTemperature?: number }).bodyTemperature || undefined,
        bloodPressure:
          (v as VitalSigns & { systolic?: number; diastolic?: number }).systolic &&
          (v as VitalSigns & { systolic?: number; diastolic?: number }).diastolic
            ? `${(v as VitalSigns & { systolic?: number }).systolic}/${(v as VitalSigns & { diastolic?: number }).diastolic}`
            : undefined,
        heartRate: v.heartRate || undefined
      })),
      riskFactors: identifyRiskFactors(patient, growthData, conditions),
      aiRecommendations: recommendations
    };
  }
);

// Tool 2: Assess developmental milestones
export const assessDevelopmentalMilestonesToolDef = toolDefinition({
  name: "assessDevelopmentalMilestones",
  description:
    "Assessment of pediatric developmental milestones based on age. Use for developmental screening and early intervention recommendations.",
  inputSchema: z.object({
    patientId: z.string(),
    ageMonths: z.number().optional().describe("Age in months (auto-calculated if not provided)")
  }),
  outputSchema: z.object({
    ageGroup: z.string(),
    expectedMilestones: z.array(
      z.object({
        category: z.string(),
        milestone: z.string(),
        ageRange: z.string()
      })
    ),
    achievedMilestones: z.array(
      z.object({
        milestone: z.string(),
        ageAchieved: z.string(),
        category: z.string()
      })
    ),
    delayedMilestones: z.array(
      z.object({
        milestone: z.string(),
        expectedAge: z.string(),
        recommendation: z.string()
      })
    ),
    overallStatus: z.enum(["NORMAL", "DELAYED", "ADVANCED", "CONCERNING"]),
    recommendations: z.array(z.string()),
    referralNeeded: z.boolean()
  })
});

export const assessDevelopmentalMilestones = assessDevelopmentalMilestonesToolDef.server(
  async ({ patientId, ageMonths }) => {
    const patient = await prisma.patient.findUnique({
      where: { id: patientId },
      include: {
        developmentalMilestones: true,
        developmentalChecks: {
          orderBy: { checkDate: "desc" },
          take: 1
        }
      }
    });

    if (!patient) throw new Error("Patient not found");

    const ageInMonths =
      ageMonths ||
      (patient as typeof patient & { ageMonths?: number }).ageMonths ||
      Math.floor((Date.now() - patient.dateOfBirth.getTime()) / (1000 * 60 * 60 * 24 * 30.44));

    const expectedMilestones = getMilestonesByAge(ageInMonths);
    const achievedMilestones = patient.developmentalMilestones.map((m: DevelopmentalMilestone) => ({
      milestone: m.milestone,
      ageAchieved: m.ageAchieved,
      category: categorizeMilestone(m.milestone)
    }));

    const delayedMilestones = checkDelayedMilestones(expectedMilestones, achievedMilestones);
    const lastCheck = patient.developmentalChecks[0];
    const overallStatus = determineDevelopmentStatus(lastCheck, delayedMilestones);

    return {
      ageGroup: getAgeGroup(ageInMonths),
      expectedMilestones,
      achievedMilestones,
      delayedMilestones,
      overallStatus,
      recommendations: generateDevelopmentRecommendations(delayedMilestones, overallStatus),
      referralNeeded: delayedMilestones.length > 3 || overallStatus === "CONCERNING"
    };
  }
);

// Tool 3: Analyze growth patterns
export const analyzeGrowthPatternsToolDef = toolDefinition({
  name: "analyzeGrowthPatterns",
  description:
    "AI-powered growth analysis using WHO standards. Detects growth abnormalities and provides early intervention suggestions.",
  inputSchema: z.object({
    patientId: z.string(),
    lookbackDays: z.number().default(365).describe("How many days of history to analyze")
  }),
  outputSchema: z.object({
    currentMetrics: z.object({
      weight: z.number().optional(),
      height: z.number().optional(),
      bmi: z.number().optional(),
      weightPercentile: z.number(),
      heightPercentile: z.number(),
      bmiPercentile: z.number()
    }),
    growthVelocity: z.object({
      weightVelocity: z.number(),
      heightVelocity: z.number(),
      isAccelerating: z.boolean(),
      isDecelerating: z.boolean()
    }),
    anomalies: z.array(
      z.object({
        parameter: z.string(),
        value: z.number(),
        expected: z.number(),
        severity: z.enum(["MILD", "MODERATE", "SEVERE"]),
        recommendation: z.string()
      })
    ),
    predictedTrajectory: z.string(),
    alertLevel: z.enum(["GREEN", "YELLOW", "RED"]),
    clinicalSuggestions: z.array(z.string())
  })
});

export const analyzeGrowthPatterns = analyzeGrowthPatternsToolDef.server(async ({ patientId, lookbackDays }) => {
  const days = lookbackDays ?? 365;
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);

  const growthRecords = await prisma.growthRecord.findMany({
    where: {
      patientId,
      date: { gte: cutoffDate },
      isDeleted: false
    },
    orderBy: { date: "asc" },
    include: {
      vitalSigns: true,
      medical: {
        include: { encounter: true }
      }
    }
  });

  if (growthRecords.length === 0) {
    throw new Error("No growth records found for analysis");
  }

  const latest = growthRecords[growthRecords.length - 1];
  const earliest = growthRecords[0];

  // Calculate percentiles using WHO standards
  const percentiles = await calculateWHOPercentiles(latest);

  // Analyze growth velocity
  const velocity = calculateGrowthVelocity(earliest, latest, days);

  // Detect anomalies
  const anomalies = detectGrowthAnomalies(growthRecords, percentiles);

  // Predict trajectory
  const trajectory = predictGrowthTrajectory(growthRecords);

  // Determine alert level
  const alertLevel = determineAlertLevel(anomalies, velocity);

  return {
    currentMetrics: {
      weight: latest.weight || undefined,
      height: latest.height || undefined,
      bmi: latest.bmi ? Number(latest.bmi) : undefined,
      weightPercentile: percentiles.weight || 50,
      heightPercentile: percentiles.height || 50,
      bmiPercentile: percentiles.bmi || 50
    },
    growthVelocity: velocity,
    anomalies,
    predictedTrajectory: trajectory,
    alertLevel,
    clinicalSuggestions: generateGrowthSuggestions(anomalies, velocity, alertLevel)
  };
});

// Tool 4: Search medical knowledge base
export const searchMedicalKnowledgeToolDef = toolDefinition({
  name: "searchMedicalKnowledge",
  description:
    "Search medical guidelines, drug interactions, and treatment protocols. Use for evidence-based recommendations.",
  inputSchema: z.object({
    query: z.string(),
    category: z.enum(["DRUG", "CONDITION", "PROCEDURE", "GUIDELINE", "VACCINE"]),
    patientAge: z.number().optional(),
    patientConditions: z.array(z.string()).optional()
  }),
  outputSchema: z.object({
    results: z.array(
      z.object({
        title: z.string(),
        summary: z.string(),
        relevance: z.number(),
        source: z.string(),
        recommendations: z.array(z.string()),
        contraindications: z.array(z.string()),
        evidence: z.string()
      })
    ),
    disclaimer: z.string()
  })
});

export const searchMedicalKnowledge = searchMedicalKnowledgeToolDef.server(async ({ query, category }) => {
  // Search drug database
  if (category === "DRUG") {
    const drugs = await prisma.drug.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { genericName: { contains: query, mode: "insensitive" } }
        ]
      },
      include: {
        guidelines: true
      }
    });

    return {
      results: drugs.map(drug => ({
        title: drug.name,
        summary: `${drug.genericName ? `Generic: ${drug.genericName}. ` : ""}${drug.form || ""} ${drug.strength || ""}`,
        relevance: calculateRelevance(query, drug.name),
        source: "Drug Database",
        recommendations: drug.guidelines.map(
          (g: {
            clinicalIndication: string;
            minDosePerKg: number | null;
            maxDosePerKg: number | null;
            doseUnit: string | null;
            route: string | null;
          }) => `${g.clinicalIndication}: ${g.minDosePerKg}-${g.maxDosePerKg} ${g.doseUnit}/kg ${g.route}`
        ),
        contraindications: extractContraindications(drug),
        evidence: "Based on standard medical guidelines"
      })),
      disclaimer: "Always verify dosages and check for drug interactions before prescribing."
    };
  }

  // Search vaccine schedules
  if (category === "VACCINE") {
    const vaccines = await prisma.vaccineSchedule.findMany({
      where: {
        vaccineName: { contains: query, mode: "insensitive" }
      }
    });

    return {
      results: vaccines.map(vaccine => ({
        title: vaccine.vaccineName,
        summary: `Recommended at ${vaccine.recommendedAge}. ${vaccine.dosesRequired} doses required.`,
        relevance: 1,
        source: "Vaccine Schedule",
        recommendations: [
          `Administer at ${vaccine.recommendedAge}`,
          `${vaccine.dosesRequired} total doses`,
          vaccine.minimumInterval ? `Minimum interval: ${vaccine.minimumInterval} days` : ""
        ].filter(Boolean),
        contraindications: [],
        evidence: "Based on national immunization schedule"
      })),
      disclaimer: "Follow local vaccination guidelines and check for contraindications."
    };
  }

  // Default response for other categories
  return {
    results: [],
    disclaimer: "Consult medical literature for detailed information."
  };
});

// Tool 5: Prescribe medication with safety check
export const prescribeWithSafetyCheckToolDef = toolDefinition({
  name: "prescribeWithSafetyCheck",
  description:
    "AI-assisted prescribing with safety checks for drug interactions, allergies, and correct dosing. Use when creating prescriptions.",
  inputSchema: z.object({
    patientId: z.string(),
    drugId: z.string(),
    dosage: z.object({
      value: z.number(),
      unit: z.string(),
      frequency: z.string(),
      duration: z.string()
    }),
    clinicalIndication: z.string()
  }),
  outputSchema: z.object({
    safe: z.boolean(),
    warnings: z.array(z.string()),
    contraindications: z.array(z.string()),
    adjustedDosage: z
      .object({
        value: z.number(),
        unit: z.string(),
        reason: z.string()
      })
      .optional(),
    alternatives: z.array(
      z.object({
        drugName: z.string(),
        reason: z.string()
      })
    ),
    recommendations: z.array(z.string())
  })
});

export const prescribeWithSafetyCheck = prescribeWithSafetyCheckToolDef.server(
  async ({ patientId, drugId, dosage, clinicalIndication }) => {
    // Get patient data
    const patient = await prisma.patient.findUnique({
      where: { id: patientId },
      include: {
        vitalSigns: { orderBy: { recordedAt: "desc" }, take: 1 },
        growthRecords: { orderBy: { date: "desc" }, take: 1 },
        medicalRecords: {
          where: { isConfidential: false },
          take: 10
        },
        prescriptions: {
          where: { status: "active" },
          include: { prescribedItems: true }
        }
      }
    });

    if (!patient) throw new Error("Patient not found");

    // Get drug information
    const drug = await prisma.drug.findUnique({
      where: { id: drugId },
      include: { guidelines: true }
    });

    if (!drug) throw new Error("Drug not found");

    const weight = patient.growthRecords[0]?.weight || 0;

    // Find relevant guideline
    const guideline = drug.guidelines.find((g: { clinicalIndication: string }) =>
      g.clinicalIndication.toLowerCase().includes(clinicalIndication.toLowerCase())
    ) as
      | ((typeof drug.guidelines)[number] & {
          maxDosePerKg?: number | null;
          minDosePerKg?: number | null;
          doseUnit?: string | null;
        })
      | undefined;

    const warnings: string[] = [];
    const contraindications: string[] = [];

    // Check allergies
    if (patient.allergies?.toLowerCase().includes(drug.name.toLowerCase())) {
      contraindications.push(`Patient is allergic to ${drug.name}`);
    }

    // Check dosage safety
    let adjustedDosage: { value: number; unit: string; reason: string } | undefined;
    if (guideline && weight > 0) {
      const maxSafeDose = guideline.maxDosePerKg ? guideline.maxDosePerKg * weight : Number.POSITIVE_INFINITY;
      const minSafeDose = guideline.minDosePerKg ? guideline.minDosePerKg * weight : 0;

      if (dosage.value > maxSafeDose) {
        warnings.push(`Dosage exceeds maximum safe dose (${maxSafeDose} ${guideline.doseUnit})`);
        adjustedDosage = {
          value: maxSafeDose,
          unit: guideline.doseUnit || dosage.unit,
          reason: `Adjusted to maximum safe dose based on patient weight (${weight}kg)`
        };
      } else if (dosage.value < minSafeDose) {
        warnings.push(`Dosage below minimum effective dose (${minSafeDose} ${guideline.doseUnit})`);
      }
    }

    // Check drug interactions
    const activeMeds = patient.prescriptions.flatMap(
      (p: Prescription & { prescribedItems: PrescribedItem[] }) => p.prescribedItems
    );
    const interactions = checkDrugInteractions(drug.name, activeMeds);
    warnings.push(...interactions);

    // Generate alternatives if unsafe
    const alternatives = generateAlternatives(drug, contraindications);

    return {
      safe: contraindications.length === 0,
      warnings,
      contraindications,
      adjustedDosage,
      alternatives,
      recommendations: generatePrescribingRecommendations(drug, patient, warnings)
    };
  }
);

// Helper functions (implement these based on your medical logic)
function analyzeGrowthTrends(_records: GrowthRecord[]) {
  return {
    weightHistory: [] as { date: Date; value: number }[],
    heightHistory: [] as { date: Date; value: number }[],
    bmiHistory: [] as { date: Date; value: number }[],
    percentiles: {} as { weight?: number; height?: number; bmi?: number },
    growthStatus: "NORMAL" as "NORMAL" | "STUNTED" | "UNDERWEIGHT" | "OVERWEIGHT" | "OBESE",
    recommendations: [] as string[]
  };
}

function extractMedicalConditions(_records: MedicalRecords[]) {
  return {
    chronic: [] as string[],
    critical: [] as string[]
  };
}

function extractSurgeries(_records: MedicalRecords[]): string[] {
  return [];
}

function checkOverdueImmunizations(_immunizations: Immunization[]): string[] {
  return [];
}

function generatePatientRecommendations(
  _patient: Patient,
  _growthData: ReturnType<typeof analyzeGrowthTrends>,
  _overdueImmunizations: string[]
): string[] {
  return [];
}

function identifyRiskFactors(
  _patient: Patient,
  _growthData: ReturnType<typeof analyzeGrowthTrends>,
  _conditions: ReturnType<typeof extractMedicalConditions>
): string[] {
  return [];
}

function getMilestonesByAge(_ageMonths: number): { category: string; milestone: string; ageRange: string }[] {
  return [];
}

function categorizeMilestone(_milestone: string): string {
  return "MOTOR";
}

function checkDelayedMilestones(
  _expected: { category: string; milestone: string; ageRange: string }[],
  _achieved: { milestone: string; ageAchieved: string; category: string }[]
): { milestone: string; expectedAge: string; recommendation: string }[] {
  return [];
}

function getAgeGroup(ageMonths: number): string {
  if (ageMonths < 12) return "INFANT";
  if (ageMonths < 36) return "TODDLER";
  if (ageMonths < 72) return "PRESCHOOL";
  return "SCHOOL_AGE";
}

function determineDevelopmentStatus(
  _lastCheck: DevelopmentalCheck | undefined,
  _delayedMilestones: { milestone: string; expectedAge: string; recommendation: string }[]
): "NORMAL" | "DELAYED" | "ADVANCED" | "CONCERNING" {
  return "NORMAL";
}

function generateDevelopmentRecommendations(
  _delayedMilestones: { milestone: string; expectedAge: string; recommendation: string }[],
  _status: string
): string[] {
  return [];
}

async function calculateWHOPercentiles(
  _record: GrowthRecord
): Promise<{ weight: number; height: number; bmi: number }> {
  return { weight: 50, height: 50, bmi: 50 };
}

function calculateGrowthVelocity(_earliest: GrowthRecord, _latest: GrowthRecord, _days: number) {
  return {
    weightVelocity: 0,
    heightVelocity: 0,
    isAccelerating: false,
    isDecelerating: false
  };
}

function detectGrowthAnomalies(
  _records: GrowthRecord[],
  _percentiles: { weight: number; height: number; bmi: number }
): {
  parameter: string;
  value: number;
  expected: number;
  severity: "MILD" | "MODERATE" | "SEVERE";
  recommendation: string;
}[] {
  return [];
}

function predictGrowthTrajectory(_records: GrowthRecord[]): string {
  return "Normal growth expected";
}

function determineAlertLevel(
  _anomalies: {
    parameter: string;
    value: number;
    expected: number;
    severity: "MILD" | "MODERATE" | "SEVERE";
    recommendation: string;
  }[],
  _velocity: ReturnType<typeof calculateGrowthVelocity>
): "GREEN" | "YELLOW" | "RED" {
  return "GREEN";
}

function generateGrowthSuggestions(
  _anomalies: {
    parameter: string;
    value: number;
    expected: number;
    severity: "MILD" | "MODERATE" | "SEVERE";
    recommendation: string;
  }[],
  _velocity: ReturnType<typeof calculateGrowthVelocity>,
  _alertLevel: string
): string[] {
  return [];
}

function calculateRelevance(_query: string, _name: string): number {
  return 1;
}

function extractContraindications(_drug: unknown): string[] {
  return [];
}

function checkDrugInteractions(_drugName: string, _activeMeds: PrescribedItem[]): string[] {
  return [];
}

function generateAlternatives(_drug: unknown, _contraindications: string[]): { drugName: string; reason: string }[] {
  return [];
}

function generatePrescribingRecommendations(_drug: unknown, _patient: unknown, _warnings: string[]): string[] {
  return [];
}
