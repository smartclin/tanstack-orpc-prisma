import { queryOptions } from "@tanstack/react-query";

import { client } from "@/orpc/client";

// List all vaccines available in the clinic
export const listVaccinesQueryOptions = () =>
  queryOptions({
    queryFn: () => client.immunization.listVaccines({}),
    queryKey: ["vaccines"]
  });

// List immunizations for a specific patient
export const listPatientImmunizationsQueryOptions = (data: {
  patientId: string;
  status: "PENDING" | "COMPLETED" | "OVERDUE" | "DELAYED" | "EXEMPTED";
  fromDate?: Date;
  toDate?: Date;
  includeDeleted?: boolean;
  page?: number;
  pageSize?: number;
}) =>
  queryOptions({
    queryFn: () => client.immunization.listPatient(data),
    queryKey: [
      "patient_immunizations",
      data.patientId,
      data.status,
      data.fromDate,
      data.toDate,
      data.includeDeleted,
      data.page,
      data.pageSize
    ]
  });

// Get a single immunization record by ID
export const getImmunizationByIdQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.immunization.getById(data),
    queryKey: ["immunization", data.id]
  });

// Get immunization schedule/due vaccines for a patient
export const getImmunizationScheduleQueryOptions = (data: { patientId: string; includeCompleted?: boolean }) =>
  queryOptions({
    queryFn: () => client.immunization.getSchedule(data),
    queryKey: ["immunization_schedule", data.patientId, data.includeCompleted]
  });

// Get clinic-wide immunization statistics
export const getImmunizationStatisticsQueryOptions = (data: {
  clinicId: string;
  startDate: Date;
  endDate: Date;
  groupBy: "vaccine" | "week" | "ageGroup" | "month";
}) =>
  queryOptions({
    queryFn: () => client.immunization.getStatistics(data),
    queryKey: ["immunization_statistics", data.clinicId, data.startDate, data.endDate, data.groupBy]
  });
