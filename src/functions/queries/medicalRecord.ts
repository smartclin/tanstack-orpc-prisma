import { queryOptions } from "@tanstack/react-query";

import { client } from "@/orpc/client";

// List medical records with pagination and filters
export const listMedicalRecordsQueryOptions = (data: {
  patientId: string;
  doctorId?: string;
  page?: number;
  pageSize?: number;
  fromDate?: Date;
  toDate?: Date;
  isConfidential?: boolean;
}) =>
  queryOptions({
    queryFn: () => client.medicalRecord.list(data),
    queryKey: [
      "medical_records",
      data.patientId,
      data.doctorId,
      data.page,
      data.pageSize,
      data.fromDate,
      data.toDate,
      data.isConfidential
    ]
  });

// Get a single medical record by ID with full details
export const getMedicalRecordByIdQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.medicalRecord.getById(data),
    queryKey: ["medical_record", data.id]
  });

// Get access logs for a specific medical record (Audit Trail)
export const getMedicalRecordAccessLogsQueryOptions = (data: { recordId: string }) =>
  queryOptions({
    queryFn: () => client.medicalRecord.getAccessLogs(data),
    queryKey: ["medical_record_access_logs", data.recordId]
  });

// Get a comprehensive medical summary for a patient
export const getPatientMedicalSummaryQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.medicalRecord.getPatientSummary(data),
    queryKey: ["patient_medical_summary", data.patientId]
  });
