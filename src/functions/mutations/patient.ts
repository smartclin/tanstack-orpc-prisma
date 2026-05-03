import { queryOptions, useQueryClient } from "@tanstack/react-query";
import type { z } from "zod";

import { client } from "@/orpc/client";
import type { ListAppointmentsSchema } from "@/schemas/appointment";
import type {
  AddGuardianSchema,
  CreatePatientSchema,
  ListPatientsSchema,
  UpdatePatientSchema
} from "@/schemas/patient";

// Patient CRUD Operations
export const listPatientsQueryOptions = (data: z.infer<typeof ListPatientsSchema>) =>
  queryOptions({
    queryFn: () => client.patient.list(data),
    queryKey: [
      "patients",
      data.page,
      data.pageSize,
      data.search,
      data.status,
      data.doctorId,
      data.fromDate,
      data.toDate
    ]
  });

export const getPatientByIdQueryOptions = (id: string) =>
  queryOptions({
    queryFn: () => client.patient.getById({ id }),
    queryKey: ["patient", id]
  });

export const getPatientPrescriptionsQueryOptions = (data: {
  patientId: string;
  status?: "active" | "completed" | "discontinued" | "expired";
  page?: number;
  pageSize?: number;
  fromDate?: Date;
  toDate?: Date;
}) =>
  queryOptions({
    queryFn: () => client.prescription.list(data),
    queryKey: [
      "patient_prescriptions",
      data.patientId,
      data.status,
      data.page,
      data.pageSize,
      data.fromDate,
      data.toDate
    ]
  });

export const getPatientAppointmentsQueryOptions = (data: z.infer<typeof ListAppointmentsSchema>) =>
  queryOptions({
    queryFn: () => client.appointment.list(data),
    queryKey: [
      "patient_appointments",
      data.patientId,
      data.page,
      data.pageSize,
      data.date,
      data.startDate,
      data.endDate,
      data.status,
      data.doctorId,
      data.type
    ]
  });

export const getPatientBillingQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.payment.getPatientHistory(data),
    queryKey: ["patient_billing_history", data.patientId]
  });

export const getPatientMedicalRecordsQueryOptions = (data: {
  patientId: string;
  page?: number;
  pageSize?: number;
  fromDate?: Date;
  toDate?: Date;
}) =>
  queryOptions({
    queryFn: () => client.medicalRecord.list(data),
    queryKey: ["patient_medical_records", data.patientId, data.page, data.pageSize, data.fromDate, data.toDate]
  });

export const getPatientImmunizationsQueryOptions = (data: {
  patientId: string;
  status: "PENDING" | "COMPLETED" | "OVERDUE" | "DELAYED" | "EXEMPTED";
  fromDate?: Date;
  toDate?: Date;
  includeDeleted?: boolean;
}) =>
  queryOptions({
    queryFn: async () => {
      const [immunizations, schedule] = await Promise.all([
        client.immunization.listPatient(data),
        client.immunization.getSchedule({ patientId: data.patientId, includeCompleted: true })
      ]);
      return {
        immunizations,
        dueVaccines: schedule.dueVaccines
      };
    },
    queryKey: ["patient_immunizations", data.patientId, data.status, data.fromDate, data.toDate, data.includeDeleted]
  });

export const getPatientGrowthDataQueryOptions = (data: {
  patientId: string;
  page?: number;
  pageSize?: number;
  fromDate?: Date;
  toDate?: Date;
  growthStatus?: "NORMAL" | "OBESE" | "OVERWEIGHT" | "UNDERWEIGHT" | "STUNTED";
}) =>
  queryOptions({
    queryFn: () => client.growth.list(data),
    queryKey: [
      "patient_growth_data",
      data.patientId,
      data.page,
      data.pageSize,
      data.fromDate,
      data.toDate,
      data.growthStatus
    ]
  });

export const getPatientVitalSignsQueryOptions = (data: {
  patientId: string;
  limit?: number;
  fromDate?: Date;
  toDate?: Date;
}) =>
  queryOptions({
    queryFn: () => client.medicalRecord.getVitalSignsByPatient(data),
    queryKey: ["patient_vital_signs", data.patientId, data.limit, data.fromDate, data.toDate]
  });

export const createPatientMutation = () => {
  const queryClient = useQueryClient();

  return {
    mutationFn: (data: z.infer<typeof CreatePatientSchema>) => client.patient.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
    }
  };
};

export const updatePatientMutation = () => {
  const queryClient = useQueryClient();

  return {
    mutationFn: (data: z.infer<typeof UpdatePatientSchema>) => client.patient.update(data),
    onSuccess: (_data: unknown, variables: { id: string }) => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      queryClient.invalidateQueries({ queryKey: ["patient", variables.id] });
    }
  };
};

export const deletePatientMutation = () => {
  const queryClient = useQueryClient();
  return {
    mutationFn: (data: { id: string; reason?: string }) => client.patient.delete(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
    }
  };
};

// Patient Statistics
export const getPatientStatisticsQueryOptions = () =>
  queryOptions({
    queryFn: () => client.patient.getStatistics({}),
    queryKey: ["patient_statistics"]
  });

// Guardian Management
export const addGuardianMutation = () => {
  const queryClient = useQueryClient();
  return {
    mutationFn: (data: z.infer<typeof AddGuardianSchema>) => client.patient.addGuardian(data),
    onSuccess: (_data: unknown, variables: z.infer<typeof AddGuardianSchema>) => {
      queryClient.invalidateQueries({ queryKey: ["patient_guardians", variables.patientId] });
    }
  };
};

export const listPatientGuardiansQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.patient.listGuardians(data),
    queryKey: ["patient_guardians", data.patientId]
  });
