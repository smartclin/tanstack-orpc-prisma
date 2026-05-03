// server/routes/chat.router.ts

import { openai } from "@ai-sdk/openai";
import { streamText } from "ai";
import z from "zod";

import { calculateAge } from "@/utils";

import { o } from "../init";

export const chatRouter = o
  .$route({
    method: "POST",
    path: "/chat",
    summary: "Chat with AI assistant (pediatric focused)"
  })
  .input(
    z.object({
      message: z.string(),
      patientId: z.string().optional(),
      contextType: z.enum(["clinical", "parent", "admin"]).default("clinical")
    })
  )
  .output(
    z.object({
      response: z.string(),
      suggestedActions: z
        .array(
          z.object({
            type: z.string(),
            label: z.string(),
            data: z.any()
          })
        )
        .optional()
    })
  )
  .handler(async ({ input, context }) => {
    // Fetch patient context for personalized responses
    let patientContext = "";
    if (input.patientId) {
      const patient = await context.db.patient.findUnique({
        where: { id: input.patientId },
        include: {
          medicalRecords: {
            orderBy: { createdAt: "desc" },
            take: 5
          },
          growthRecords: {
            orderBy: { date: "desc" },
            take: 3
          },
          immunizations: {
            where: { status: "PENDING" }
          }
        }
      });

      if (patient) {
        patientContext = `
          Patient: ${patient.firstName} ${patient.lastName}
          Age: ${calculateAge(patient.dateOfBirth)} months
          Gender: ${patient.gender}
          Height: ${patient.growthRecords[0]?.height} cm
          Weight: ${patient.growthRecords[0]?.weight} kg
          Head Circumference: ${patient.growthRecords[0]?.headCircumference} cm
          Last visit: ${patient.growthRecords[0]?.updatedAt.toISOString() || "N/A"}
          Pending immunizations: ${patient.immunizations.length}
        `;
      }
    }

    // Create system prompt for pediatric clinical assistant
    const systemPrompt = `You are a pediatric clinical assistant for a medical practice.
      ${patientContext}

      Guidelines:
      - Provide medically accurate information
      - Always recommend consulting with a doctor for serious concerns
      - Use age-appropriate language
      - Never diagnose - only suggest possible conditions to discuss with doctor
      ${input.contextType === "parent" ? "- Communicate in clear, parent-friendly language" : "- Use precise medical terminology"}`;

    const result = await streamText({
      model: openai("gpt-4o-mini"),
      system: systemPrompt,
      messages: [{ role: "user", content: input.message }]
    });

    const response = await result.text;

    // Store chat interaction in audit log
    await context.db.auditLog.create({
      data: {
        clinicId: context.clinic?.id ?? "",
        userId: context.session?.user.id ?? "",
        action: "AI_CHAT",
        model: input.patientId ? "patient" : "general",
        recordId: input.patientId ?? "",
        details: JSON.stringify({
          message: input.message,
          response: response.substring(0, 500)
        }),
        level: "INFO"
      }
    });

    // Generate suggested actions based on conversation
    const suggestedActions = [];
    if (response.includes("vaccine") || response.includes("immunization")) {
      suggestedActions.push({
        type: "VIEW_IMMUNIZATIONS",
        label: "View Immunization Schedule",
        data: { patientId: input.patientId }
      });
    }
    if (response.includes("growth") || response.includes("percentile")) {
      suggestedActions.push({
        type: "VIEW_GROWTH_CHART",
        label: "View Growth Chart",
        data: { patientId: input.patientId }
      });
    }

    return { response, suggestedActions };
  });
