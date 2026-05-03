import z from "zod";

export const DashboardStatsSchema = z.object({
  // General Clinic Metrics
  totalPatients: z.number(),
  newPatientsToday: z.number(),

  // Appointments
  appointmentsToday: z.number(),
  pendingAppointments: z.number(),

  // Financial Summary
  monthlyRevenue: z.number(),
  pendingPayments: z.number(),

  // Clinical Specifics (Pediatric Focused)
  immunizationAlerts: z.number(),
  growthChecksDue: z.number(),
  lactationConsultsToday: z.number(),

  // Records (Zod 4 compliant: [KeySchema, ValueSchema])
  byStatus: z.record(z.string(), z.number()),
  byService: z.record(z.string(), z.number()),

  // Last Updated metadata
  lastUpdated: z.date()
});
