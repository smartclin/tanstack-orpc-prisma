import * as Sentry from "@sentry/tanstackstart-react";

import { prisma } from "../../db";

export async function monitorMedicalOperation<T>(
  operationName: string,
  patientId: string,
  operation: () => Promise<T>
): Promise<T> {
  const span = Sentry.startSpan(
    {
      name: operationName,
      op: "medical.operation",
      attributes: {
        patientId,
        timestamp: new Date().toISOString()
      }
    },
    span => span
  );

  const startTime = performance.now();

  try {
    const result = await operation();
    const duration = performance.now() - startTime;

    // Track medical operation duration
    Sentry.addBreadcrumb({
      category: "medical-performance",
      message: `${operationName} completed in ${duration.toFixed(2)}ms`,
      level: "info",
      data: { patientId, duration }
    });

    // Alert on slow operations (over 2 seconds)
    if (duration > 2000) {
      Sentry.captureMessage(`Slow medical operation: ${operationName} took ${duration.toFixed(2)}ms`, "warning");
    }

    span.setStatus({ code: 1 }); // 1 = Ok
    return result;
  } catch (error) {
    span.setStatus({ code: 2 }); // 2 = Error
    Sentry.captureException(error, {
      tags: { operation: operationName, patientId },
      extra: { duration: performance.now() - startTime }
    });
    throw error;
  } finally {
    span.end();
  }
}

// Example usage in patient data fetch
export async function fetchPatientMedicalHistory(patientId: string) {
  return monitorMedicalOperation("fetch-medical-history", patientId, async () => {
    // Your database query here
    const history = await prisma.patient.findUnique({
      where: { id: patientId },
      include: { appointments: true, vitals: true }
    });
    return history;
  });
}
