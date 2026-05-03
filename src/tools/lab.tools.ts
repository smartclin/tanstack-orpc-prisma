import { toolDefinition } from "@tanstack/ai";
import { z } from "zod";

import { prisma } from "../db";

export const interpretLabResultsToolDef = toolDefinition({
  name: "interpretLabResults",
  description: "AI interpretation of laboratory results with clinical decision support.",
  inputSchema: z.object({
    patientId: z.string(),
    labTestId: z.string(),
    includeDifferentialDiagnosis: z.boolean().default(false)
  }),
  outputSchema: z.object({
    interpretation: z.string(),
    abnormalFlags: z.array(
      z.object({
        test: z.string(),
        value: z.string(),
        referenceRange: z.string(),
        severity: z.enum(["MILD", "MODERATE", "SEVERE"])
      })
    ),
    clinicalImplications: z.array(z.string()),
    differentialDiagnosis: z.array(z.string()).optional(),
    followUpRecommendations: z.array(z.string()),
    specialistReferral: z.string().optional()
  })
});

export const interpretLabResults = interpretLabResultsToolDef.server(async ({ labTestId }) => {
  const labTest = await prisma.labTest.findUnique({
    where: { id: labTestId },
    include: {
      medicalRecord: {
        include: {
          patient: true,
          encounter: true
        }
      },
      service: true
    }
  });

  if (!labTest) throw new Error("Lab test not found");

  // Implement lab interpretation logic here
  return {
    interpretation: "Results within normal range",
    abnormalFlags: [],
    clinicalImplications: ["No immediate clinical concerns"],
    followUpRecommendations: ["Repeat as clinically indicated"]
  };
});
