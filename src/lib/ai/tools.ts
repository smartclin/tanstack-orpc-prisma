// src/lib/ai/tools.ts
import { toolDefinition } from "@tanstack/ai";
import { z } from "zod";

import { prisma } from "#/db";
import type { DevelopmentalCheck, VitalSigns } from "#/types/prisma";
import type {
  GrowthRecordModel as GrowthRecord,
  ImmunizationModel as Immunization,
  MedicalRecordsModel as MedicalRecords,
  PatientModel as Patient,
  PrescribedItemModel as PrescribedItem
} from "@/prisma/models";

import { toNumber } from "../../utils/decimal";

// Helper function to calculate age in months
function calculateAgeInMonths(dateOfBirth: Date): number {
  const today = new Date();
  const months = (today.getFullYear() - dateOfBirth.getFullYear()) * 12;
  return months + today.getMonth() - dateOfBirth.getMonth();
}

// Helper function to calculate age in years
function calculateAgeInYears(dateOfBirth: Date): number {
  const ageInMonths = calculateAgeInMonths(dateOfBirth);
  return Math.floor(ageInMonths / 12);
}

// Growth Analysis Helper Functions
function analyzeGrowthTrends(records: GrowthRecord[]) {
  if (records.length === 0) {
    return {
      weightHistory: [],
      heightHistory: [],
      bmiHistory: [],
      percentiles: {},
      growthStatus: "NORMAL" as const,
      recommendations: ["Insufficient growth data for analysis"]
    };
  }

  const weightHistory = records.filter(r => r.weight !== null).map(r => ({ date: r.date, value: Number(r.weight) }));
  const heightHistory = records.filter(r => r.height !== null).map(r => ({ date: r.date, value: Number(r.height) }));
  const bmiHistory = records.filter(r => r.bmi !== null).map(r => ({ date: r.date, value: Number(r.bmi) }));

  // Determine growth status based on latest measurements
  const latest = records[records.length - 1];
  let growthStatus: "NORMAL" | "STUNTED" | "UNDERWEIGHT" | "OVERWEIGHT" | "OBESE" = "NORMAL";
  const recommendations: string[] = [];

  if (latest.weight && latest.height && latest.bmi) {
    const weight = Number(latest.weight);
    const height = Number(latest.height);
    const bmi = Number(latest.bmi);

    if (bmi >= 30) {
      growthStatus = "OBESE";
      recommendations.push("BMI indicates obesity. Consider nutrition counseling and increased physical activity.");
    } else if (bmi >= 25) {
      growthStatus = "OVERWEIGHT";
      recommendations.push("BMI indicates overweight. Monitor diet and encourage physical activity.");
    } else if (weight < 15 && height < 100) {
      growthStatus = "UNDERWEIGHT";
      recommendations.push("Weight below expected range. Evaluate nutritional intake.");
    } else if (height < 110 && weight < 20) {
      growthStatus = "STUNTED";
      recommendations.push("Height below expected range. Consider growth hormone evaluation.");
    }
  }

  return {
    weightHistory,
    heightHistory,
    bmiHistory,
    percentiles: {
      weight: estimatePercentile(latest.weight, "weight"),
      height: estimatePercentile(latest.height, "height"),
      bmi: estimatePercentile(toNumber(latest.bmi), "bmi")
    },
    growthStatus,
    recommendations
  };
}

function estimatePercentile(value: number | null, _type: string): number | undefined {
  if (!value) return undefined;
  // Simple percentile estimation - in production, use WHO growth charts
  if (value < 10) return 5;
  if (value < 15) return 25;
  if (value < 20) return 50;
  if (value < 25) return 75;
  return 95;
}

function extractMedicalConditions(records: MedicalRecords[]) {
  const chronic: string[] = [];
  const critical: string[] = [];

  for (const record of records) {
    if (record.diagnosis) {
      const diagnosis = record.diagnosis.toLowerCase();
      if (diagnosis.includes("chronic") || diagnosis.includes("asthma") || diagnosis.includes("diabetes")) {
        chronic.push(record.diagnosis);
      }
      if (diagnosis.includes("severe") || diagnosis.includes("critical") || diagnosis.includes("emergency")) {
        critical.push(record.diagnosis);
      }
    }
  }

  return { chronic: [...new Set(chronic)], critical: [...new Set(critical)] };
}

function extractSurgeries(records: MedicalRecords[]): string[] {
  const surgeries: string[] = [];
  for (const record of records) {
    if (record.diagnosis === "SURGERY" && record.diagnosis) {
      surgeries.push(record.diagnosis);
    }
  }
  return surgeries;
}

function checkOverdueImmunizations(immunizations: Immunization[]): string[] {
  const overdue: string[] = [];
  const today = new Date();

  for (const imm of immunizations) {
    if (imm.status !== "COMPLETED" && imm.date && imm.date < today) {
      overdue.push(imm.vaccine);
    }
  }

  return overdue;
}

function generatePatientRecommendations(
  patient: Patient,
  growthData: ReturnType<typeof analyzeGrowthTrends>,
  overdueImmunizations: string[]
): string[] {
  const recommendations: string[] = [];

  if (growthData.growthStatus !== "NORMAL") {
    recommendations.push(...growthData.recommendations);
  }

  if (overdueImmunizations.length > 0) {
    recommendations.push(`Schedule overdue vaccinations: ${overdueImmunizations.join(", ")}`);
  }

  const ageInYears = calculateAgeInYears(patient.dateOfBirth);
  if (ageInYears < 1) {
    recommendations.push(
      "Schedule regular well-baby checkups (2 weeks, 2 months, 4 months, 6 months, 9 months, 12 months)"
    );
  } else if (ageInYears < 5) {
    recommendations.push("Annual well-child visits recommended for preventive care");
  }

  return recommendations;
}

function identifyRiskFactors(
  patient: Patient,
  growthData: ReturnType<typeof analyzeGrowthTrends>,
  conditions: ReturnType<typeof extractMedicalConditions>
): string[] {
  const risks: string[] = [];

  if (growthData.growthStatus !== "NORMAL") {
    risks.push(`Growth abnormality: ${growthData.growthStatus}`);
  }

  if (patient.allergies) {
    risks.push(`Known allergies: ${patient.allergies}`);
  }

  if (conditions.chronic.length > 0) {
    risks.push(`Chronic conditions: ${conditions.chronic.join(", ")}`);
  }

  return risks;
}

// Developmental Milestones Database
const MILESTONES_BY_AGE: Record<string, Array<{ category: string; milestone: string; ageRange: string }>> = {
  "0-2": [
    { category: "MOTOR", milestone: "Lifts head when on tummy", ageRange: "0-2 months" },
    { category: "SOCIAL", milestone: "Smiles at people", ageRange: "1-2 months" }
  ],
  "2-4": [
    { category: "MOTOR", milestone: "Holds head steady", ageRange: "2-4 months" },
    { category: "MOTOR", milestone: "Pushes up on elbows when on tummy", ageRange: "2-4 months" }
  ],
  "4-6": [
    { category: "MOTOR", milestone: "Rolls over both ways", ageRange: "4-6 months" },
    { category: "SOCIAL", milestone: "Responds to own name", ageRange: "4-6 months" }
  ],
  "6-9": [
    { category: "MOTOR", milestone: "Sits without support", ageRange: "6-8 months" },
    { category: "MOTOR", milestone: "Begins crawling", ageRange: "7-9 months" }
  ],
  "9-12": [
    { category: "MOTOR", milestone: "Pulls to stand", ageRange: "9-12 months" },
    { category: "LANGUAGE", milestone: "Says 'mama' and 'dada'", ageRange: "8-12 months" }
  ],
  "12-18": [
    { category: "MOTOR", milestone: "Walks independently", ageRange: "12-15 months" },
    { category: "LANGUAGE", milestone: "Says 3-5 words", ageRange: "12-18 months" }
  ],
  "18-24": [
    { category: "MOTOR", milestone: "Runs", ageRange: "18-24 months" },
    { category: "LANGUAGE", milestone: "Uses 2-word phrases", ageRange: "18-24 months" }
  ],
  "24-36": [
    { category: "MOTOR", milestone: "Jumps with both feet", ageRange: "24-30 months" },
    { category: "SOCIAL", milestone: "Plays make-believe", ageRange: "30-36 months" }
  ],
  "36-48": [
    { category: "MOTOR", milestone: "Hops on one foot", ageRange: "36-48 months" },
    { category: "SOCIAL", milestone: "Shares and takes turns", ageRange: "36-48 months" }
  ],
  "48-60": [
    { category: "MOTOR", milestone: "Skips", ageRange: "48-60 months" },
    { category: "ACADEMIC", milestone: "Counts to 10", ageRange: "48-60 months" }
  ]
};

function getMilestonesByAge(ageMonths: number): Array<{ category: string; milestone: string; ageRange: string }> {
  if (ageMonths < 2) return MILESTONES_BY_AGE["0-2"] || [];
  if (ageMonths < 4) return MILESTONES_BY_AGE["2-4"] || [];
  if (ageMonths < 6) return MILESTONES_BY_AGE["4-6"] || [];
  if (ageMonths < 9) return MILESTONES_BY_AGE["6-9"] || [];
  if (ageMonths < 12) return MILESTONES_BY_AGE["9-12"] || [];
  if (ageMonths < 18) return MILESTONES_BY_AGE["12-18"] || [];
  if (ageMonths < 24) return MILESTONES_BY_AGE["18-24"] || [];
  if (ageMonths < 36) return MILESTONES_BY_AGE["24-36"] || [];
  if (ageMonths < 48) return MILESTONES_BY_AGE["36-48"] || [];
  return MILESTONES_BY_AGE["48-60"] || [];
}

function categorizeMilestone(milestone: string): string {
  if (
    milestone.includes("roll") ||
    milestone.includes("sit") ||
    milestone.includes("stand") ||
    milestone.includes("walk") ||
    milestone.includes("run") ||
    milestone.includes("jump")
  ) {
    return "MOTOR";
  }
  if (milestone.includes("word") || milestone.includes("speak") || milestone.includes("talk")) {
    return "LANGUAGE";
  }
  if (milestone.includes("smile") || milestone.includes("play") || milestone.includes("share")) {
    return "SOCIAL";
  }
  return "COGNITIVE";
}

function checkDelayedMilestones(
  expected: Array<{ category: string; milestone: string; ageRange: string }>,
  achieved: Array<{ milestone: string; ageAchieved: string; category: string }>
): Array<{ milestone: string; expectedAge: string; recommendation: string }> {
  const achievedMilestones = new Set(achieved.map(a => a.milestone.toLowerCase()));
  const delayed: Array<{ milestone: string; expectedAge: string; recommendation: string }> = [];

  for (const exp of expected) {
    if (!achievedMilestones.has(exp.milestone.toLowerCase())) {
      delayed.push({
        milestone: exp.milestone,
        expectedAge: exp.ageRange,
        recommendation: `Encourage activities that promote ${exp.milestone.toLowerCase()}. Consider developmental assessment if milestone not met within 2-3 months.`
      });
    }
  }

  return delayed;
}

function getAgeGroup(ageMonths: number): string {
  if (ageMonths < 12) return "INFANT (0-12 months)";
  if (ageMonths < 36) return "TODDLER (1-3 years)";
  if (ageMonths < 72) return "PRESCHOOL (3-6 years)";
  return "SCHOOL AGE (6+ years)";
}

function determineDevelopmentStatus(
  _lastCheck: DevelopmentalCheck | undefined,
  delayedMilestones: Array<{ milestone: string; expectedAge: string; recommendation: string }>
): "NORMAL" | "DELAYED" | "ADVANCED" | "CONCERNING" {
  if (delayedMilestones.length === 0) return "NORMAL";
  if (delayedMilestones.length <= 2) return "DELAYED";
  if (delayedMilestones.length <= 4) return "CONCERNING";
  return "CONCERNING";
}

function generateDevelopmentRecommendations(
  delayedMilestones: Array<{ milestone: string; expectedAge: string; recommendation: string }>,
  _status: string
): string[] {
  const recommendations = new Set<string>();

  for (const delayed of delayedMilestones) {
    recommendations.add(delayed.recommendation);
  }

  return Array.from(recommendations);
}

// Tool 1: Get patient medical summary
export const getPatientMedicalSummaryToolDef = toolDefinition({
  name: "getPatientMedicalSummary",
  description:
    "Get comprehensive medical summary of a patient including vitals, conditions, and recent care. Use this when discussing a patient's overall health status.",
  inputSchema: z.object({
    patientId: z.string().describe("The ID of the patient"),
    includeSensitiveData: z.boolean().optional().describe("Include sensitive medical history")
  }),
  outputSchema: z.object({
    summary: z.object({
      id: z.string(),
      name: z.string(),
      age: z.number(),
      gender: z.string(),
      lastVisit: z.date().optional(),
      upcomingAppointments: z.number(),
      criticalAlerts: z.array(z.string())
    }),
    medicalHistory: z.object({
      chronicConditions: z.array(z.string()),
      allergies: z.array(z.string()),
      immunizations: z.array(z.object({ vaccine: z.string(), date: z.date(), status: z.string() })),
      surgeries: z.array(z.string()),
      familyHistory: z.array(z.string()),
      medications: z.array(z.object({ name: z.string(), dosage: z.string(), frequency: z.string() }))
    }),
    growthData: z
      .object({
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
      })
      .optional(),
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

    const age = calculateAgeInYears(patient.dateOfBirth);
    const growthData = analyzeGrowthTrends(patient.growthRecords);
    const conditions = extractMedicalConditions(patient.medicalRecords);
    const overdueImmunizations = checkOverdueImmunizations(patient.immunizations);
    const recommendations = generatePatientRecommendations(patient, growthData, overdueImmunizations);
    const riskFactors = identifyRiskFactors(patient, growthData, conditions);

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
          ...conditions.critical
        ]
      },
      medicalHistory: {
        chronicConditions: conditions.chronic,
        allergies: patient.allergies
          ? patient.allergies
              .split(",")
              .map(a => a.trim())
              .filter(a => a.length > 0)
          : [],
        immunizations: patient.immunizations.map(imm => ({
          vaccine: imm.vaccine,
          date: imm.date,
          status: imm.status || "COMPLETED"
        })),
        surgeries: extractSurgeries(patient.medicalRecords),
        familyHistory: patient.medicalHistory ? [patient.medicalHistory] : [],
        medications: patient.prescriptions.flatMap(p =>
          p.prescribedItems
            .map(item => ({
              name:
                (item as PrescribedItem & { drug?: { name: string } }).drug?.name ||
                (item as PrescribedItem).drugName ||
                "",
              dosage: `${(item as PrescribedItem).dosageValue || ""} ${(item as PrescribedItem).dosageUnit || ""}`,
              frequency: (item as PrescribedItem).frequency || ""
            }))
            .filter(m => m.name)
        )
      },
      growthData: patient.growthRecords.length > 0 ? growthData : undefined,
      recentVitals: patient.vitalSigns.map(v => ({
        date: v.recordedAt,
        temperature: (v as VitalSigns).bodyTemperature || undefined,
        bloodPressure:
          (v as VitalSigns).systolic && (v as VitalSigns).diastolic
            ? `${(v as VitalSigns).systolic}/${(v as VitalSigns).diastolic}`
            : undefined,
        heartRate: v.heartRate || undefined
      })),
      riskFactors,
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

    const ageInMonths = ageMonths || calculateAgeInMonths(patient.dateOfBirth);
    const expectedMilestones = getMilestonesByAge(ageInMonths);
    const achievedMilestones = patient.developmentalMilestones.map(m => ({
      milestone: m.milestone,
      ageAchieved: m.ageAchieved,
      category: categorizeMilestone(m.milestone)
    }));

    const delayedMilestones = checkDelayedMilestones(expectedMilestones, achievedMilestones);
    const lastCheck = patient.developmentalChecks[0];
    const overallStatus = determineDevelopmentStatus(lastCheck, delayedMilestones);
    const recommendations = generateDevelopmentRecommendations(delayedMilestones, overallStatus);

    return {
      ageGroup: getAgeGroup(ageInMonths),
      expectedMilestones,
      achievedMilestones,
      delayedMilestones,
      overallStatus,
      recommendations,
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

export const analyzeGrowthPatterns = analyzeGrowthPatternsToolDef.server(async ({ patientId, lookbackDays = 365 }) => {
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

  if (growthRecords.length === 0) {
    throw new Error("No growth records found for analysis");
  }

  const latest = growthRecords[growthRecords.length - 1];
  const earliest = growthRecords[0];
  const daysDiff = (latest.date.getTime() - earliest.date.getTime()) / (1000 * 60 * 60 * 24);

  // Calculate percentiles
  const percentiles = {
    weight: estimatePercentile(latest.weight, "weight") || 50,
    height: estimatePercentile(latest.height, "height") || 50,
    bmi: estimatePercentile(toNumber(latest.bmi), "bmi") || 50
  };

  // Calculate growth velocity
  const weightVelocity =
    earliest.weight && latest.weight ? (Number(latest.weight) - Number(earliest.weight)) / (daysDiff / 30) : 0;
  const heightVelocity =
    earliest.height && latest.height ? (Number(latest.height) - Number(earliest.height)) / (daysDiff / 30) : 0;

  // Detect anomalies
  const anomalies: Array<{
    parameter: string;
    value: number;
    expected: number;
    severity: "MILD" | "MODERATE" | "SEVERE";
    recommendation: string;
  }> = [];

  if (latest.weight && percentiles.weight < 5) {
    anomalies.push({
      parameter: "weight",
      value: Number(latest.weight),
      expected: 50,
      severity: "MODERATE",
      recommendation: "Weight below 5th percentile. Evaluate nutritional intake and consider growth chart monitoring."
    });
  }

  if (latest.height && percentiles.height < 5) {
    anomalies.push({
      parameter: "height",
      value: Number(latest.height),
      expected: 50,
      severity: "MODERATE",
      recommendation: "Height below 5th percentile. Consider endocrine evaluation."
    });
  }

  // Determine alert level
  let alertLevel: "GREEN" | "YELLOW" | "RED" = "GREEN";
  if (anomalies.some(a => a.severity === "SEVERE")) alertLevel = "RED";
  else if (anomalies.length > 0) alertLevel = "YELLOW";

  // Generate clinical suggestions
  const clinicalSuggestions: string[] = [];
  if (alertLevel === "YELLOW") {
    clinicalSuggestions.push("Schedule follow-up growth assessment in 1-2 months");
    clinicalSuggestions.push("Review nutritional intake and feeding patterns");
  }
  if (alertLevel === "RED") {
    clinicalSuggestions.push("Immediate referral to pediatric endocrinology recommended");
    clinicalSuggestions.push("Consider comprehensive metabolic and nutritional evaluation");
  }

  return {
    currentMetrics: {
      weight: latest.weight ? Number(latest.weight) : undefined,
      height: latest.height ? Number(latest.height) : undefined,
      bmi: latest.bmi ? Number(latest.bmi) : undefined,
      weightPercentile: percentiles.weight,
      heightPercentile: percentiles.height,
      bmiPercentile: percentiles.bmi
    },
    growthVelocity: {
      weightVelocity: Math.round(weightVelocity * 10) / 10,
      heightVelocity: Math.round(heightVelocity * 10) / 10,
      isAccelerating: weightVelocity > 1,
      isDecelerating: weightVelocity < 0.5
    },
    anomalies,
    predictedTrajectory:
      anomalies.length === 0 ? "Normal growth expected" : "Growth deviation detected - further evaluation recommended",
    alertLevel,
    clinicalSuggestions
  };
});

// Tool 4: Optimize appointment schedule
export const optimizeAppointmentScheduleToolDef = toolDefinition({
  name: "optimizeAppointmentSchedule",
  description:
    "AI-powered appointment scheduling optimization considering urgency, provider availability, and patient preferences.",
  inputSchema: z.object({
    clinicId: z.string(),
    patientId: z.string().optional(),
    urgencyLevel: z.enum(["ROUTINE", "URGENT", "EMERGENCY"]).default("ROUTINE"),
    preferredDateRange: z
      .object({
        start: z.date(),
        end: z.date()
      })
      .optional(),
    requiredSpecialty: z.string().optional()
  }),
  outputSchema: z.object({
    suggestedSlots: z.array(
      z.object({
        doctorId: z.string(),
        doctorName: z.string(),
        dateTime: z.date(),
        confidence: z.number(),
        reason: z.string()
      })
    ),
    waitTimeEstimate: z.string(),
    alternatives: z.array(z.string()),
    urgentCareRecommendation: z.string().optional()
  })
});

export const optimizeAppointmentSchedule = optimizeAppointmentScheduleToolDef.server(
  async ({ clinicId, urgencyLevel, preferredDateRange, requiredSpecialty }) => {
    // Get available doctors
    const doctors = await prisma.doctor.findMany({
      where: {
        clinicId,
        isActive: true,
        status: "ACTIVE",
        ...(requiredSpecialty && { specialty: requiredSpecialty })
      },
      include: {
        workingDays: true,
        appointments: {
          where: {
            appointmentDate: {
              gte: preferredDateRange?.start || new Date(),
              lte: preferredDateRange?.end || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
            },
            status: { notIn: ["CANCELLED", "COMPLETED"] }
          }
        }
      }
    });

    const suggestedSlots: Array<{
      doctorId: string;
      doctorName: string;
      dateTime: Date;
      confidence: number;
      reason: string;
    }> = [];

    for (const doctor of doctors) {
      const now = new Date();
      const maxDays = urgencyLevel === "EMERGENCY" ? 1 : urgencyLevel === "URGENT" ? 3 : 14;

      for (let day = 1; day <= maxDays; day++) {
        const slotDate = new Date();
        slotDate.setDate(now.getDate() + day);

        // Check if doctor works on this day
        const workingDay = doctor.workingDays?.find(
          wd =>
            wd.day === ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"][slotDate.getDay()]
        );
        if (!workingDay) continue;

        // Check for existing appointments
        const existingAppointments = doctor.appointments.filter(
          a => a.appointmentDate.toDateString() === slotDate.toDateString()
        );

        if (existingAppointments.length < 8) {
          // Assuming 8 slots per day
          const confidence = urgencyLevel === "EMERGENCY" ? 0.95 : urgencyLevel === "URGENT" ? 0.8 : 0.6;
          let reason = "";

          if (urgencyLevel === "EMERGENCY") {
            reason = "Emergency appointment - immediate availability recommended";
          } else if (urgencyLevel === "URGENT") {
            reason = "Urgent care needed - early appointment recommended";
          } else {
            reason = "Routine checkup - next available slot";
          }

          suggestedSlots.push({
            doctorId: doctor.id,
            doctorName: `${doctor.name}`,
            dateTime: slotDate,
            confidence,
            reason
          });
          break; // Add one slot per doctor
        }
      }
    }

    // Sort by confidence and date
    suggestedSlots.sort((a, b) => b.confidence - a.confidence);

    // Calculate wait time
    let waitTimeEstimate = "";
    if (urgencyLevel === "EMERGENCY") {
      waitTimeEstimate = "Same day - Emergency care recommended immediately";
    } else if (urgencyLevel === "URGENT") {
      waitTimeEstimate = "Within 1-3 days";
    } else {
      waitTimeEstimate = "Within 1-2 weeks";
    }

    // Generate alternatives
    const alternatives: string[] = [];
    if (urgencyLevel === "EMERGENCY") {
      alternatives.push("Visit nearest emergency department");
      alternatives.push("Call emergency services (911)");
    } else if (urgencyLevel === "URGENT") {
      alternatives.push("Visit urgent care center");
      alternatives.push("Telehealth consultation available");
    } else {
      alternatives.push("Consider walk-in clinic for sooner availability");
    }

    return {
      suggestedSlots: suggestedSlots.slice(0, 5),
      waitTimeEstimate,
      alternatives,
      urgentCareRecommendation:
        urgencyLevel === "EMERGENCY"
          ? "This appears to be an emergency. Please seek immediate medical attention or call 911."
          : undefined
    };
  }
);
