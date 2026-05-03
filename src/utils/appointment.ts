import { prisma } from "@/db";
import type { GrowthRecord } from "@/prisma/client";

import { toNumber } from "./decimal";

export function calculateAgeInMonths(dateOfBirth: Date): number {
  const today = new Date();
  let months = (today.getFullYear() - dateOfBirth.getFullYear()) * 12;
  months += today.getMonth() - dateOfBirth.getMonth();
  return months;
}

export async function checkVaccinationDue(patientId: string): Promise<boolean> {
  // Logic to check if patient has due vaccinations
  const dueVaccinations = await prisma.vaccineSchedule.count({
    where: {
      isMandatory: true,
      immunizations: {
        some: {
          patientId
        }
      }

      // Add logic for due dates based on patient's age
    }
  });
  return dueVaccinations > 0;
}

export function checkGrowthAlert(growthRecord: GrowthRecord | null): boolean {
  if (!growthRecord) return false;
  // Check if growth metrics are outside normal ranges
  const weightForAgeZ = Math.abs(toNumber(growthRecord.weightForAgeZ) || 0);
  return weightForAgeZ > 2; // Z-score > 2 indicates potential concern
}

export function getStartDate(period: "week" | "month" | "year"): Date {
  const date = new Date();
  switch (period) {
    case "week":
      date.setDate(date.getDate() - 7);
      break;
    case "month":
      date.setMonth(date.getMonth() - 1);
      break;
    case "year":
      date.setFullYear(date.getFullYear() - 1);
      break;
  }
  return date;
}
