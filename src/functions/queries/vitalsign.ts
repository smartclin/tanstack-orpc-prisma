import { queryOptions } from "@tanstack/react-query";

import { client } from "@/orpc/client";

/**
 * List vital signs for a specific patient with pagination and filters
 */
export const listPatientVitalSignsQueryOptions = (data: {
  patientId: string;
  page?: number;
  pageSize?: number;
  fromDate?: Date;
  toDate?: Date;
  encounterId?: string;
}) =>
  queryOptions({
    queryFn: () => client.vitalSigns.listByPatient(data),
    queryKey: [
      "vital_signs_list",
      data.patientId,
      data.page,
      data.pageSize,
      data.fromDate,
      data.toDate,
      data.encounterId
    ]
  });

/**
 * Get a single vital signs record by ID
 */
export const getVitalSignsByIdQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.vitalSigns.getById(data),
    queryKey: ["vital_signs", data.id]
  });

/**
 * Get the latest vital signs recorded for a patient
 */
export const getLatestVitalSignsQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.vitalSigns.getLatest(data),
    queryKey: ["latest_vital_signs", data.patientId]
  });

/**
 * Get vital signs history and chart data for a patient
 */
export const getPatientVitalSignsHistoryQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.vitalSigns.getHistory(data),
    queryKey: ["patient_vital_signs_history", data.patientId]
  });

/**
 * Get vital signs trends over a specific period for specific metrics
 */
export const getVitalSignsTrendQueryOptions = (data: {
  patientId: string;
  days: number;
  metrics: ("temperature" | "bloodPressure" | "heartRate" | "oxygen")[];
}) =>
  queryOptions({
    queryFn: () => client.vitalSigns.getTrend(data),
    queryKey: ["vital_signs_trend", data.patientId, data.days, data.metrics]
  });

/**
 * List diagnoses for a specific patient with pagination and filters
 */
export const listPatientDiagnosesQueryOptions = (data: {
  patientId: string;
  page?: number;
  pageSize?: number;
  status?: "COMPLETED" | "CANCELLED" | "PENDING";
  fromDate?: Date;
  toDate?: Date;
}) =>
  queryOptions({
    queryFn: () => client.diagnosis.list(data),
    queryKey: ["diagnoses_list", data.patientId, data.page, data.pageSize, data.status, data.fromDate, data.toDate]
  });

/**
 * Get a single diagnosis record by ID
 */
export const getDiagnosisByIdQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.diagnosis.getById(data),
    queryKey: ["diagnosis", data.id]
  });

/**
 * Get common diagnoses statistics for the clinic
 */
export const getDiagnosisStatisticsQueryOptions = (data: {
  clinicId: string;
  startDate: Date;
  endDate: Date;
  limit?: number;
}) =>
  queryOptions({
    queryFn: () => client.diagnosis.getStatistics(data),
    queryKey: ["diagnosis_statistics", data.clinicId, data.startDate, data.endDate, data.limit]
  });
