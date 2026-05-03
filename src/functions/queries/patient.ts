import { queryOptions, useQueryClient } from "@tanstack/react-query";

import { client } from "@/orpc/client";

// Patient CRUD Operations
export const createPatientQueryOptions = (data: {
  firstName: string;
  lastName: string;
  dateOfBirth: Date;
  gender: "MALE" | "FEMALE";
  email?: string;
  phone?: string;
  address?: string;
  bloodGroup?: string;
  allergies?: string;
  medicalConditions?: string;
  medicalHistory?: string;
  emergencyContactName?: string;
  emergencyContactNumber?: string;
  doctorId?: string;
}) =>
  queryOptions({
    queryFn: () => client.patient.create(data),
    queryKey: ["create_patient", data.firstName, data.lastName, data.dateOfBirth]
  });

export const listPatientsQueryOptions = (data: {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: "ACTIVE" | "INACTIVE" | "DORMANT";
  doctorId?: string;
  fromDate?: Date;
  toDate?: Date;
}) =>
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

export const getPatientByIdQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.patient.getById(data),
    queryKey: ["patient", data.id]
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

export const getPatientAppointmentsQueryOptions = (data: {
  patientId: string;
  page?: number;
  pageSize?: number;
  date?: Date;
  startDate?: Date;
  endDate?: Date;
  status?: "PENDING" | "SCHEDULED" | "CHECKED_IN" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
  doctorId?: string;
  type?:
    | "CONSULTATION"
    | "VACCINATION"
    | "PROCEDURE"
    | "EMERGENCY"
    | "CHECKUP"
    | "FOLLOW_UP"
    | "FEEDING_SESSION"
    | "OTHER";
}) =>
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
    queryFn: async () => ({ payments: await client.payment.getPatientHistory(data) }),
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
    queryFn: async () => {
      const result = await client.medicalRecord.list(data);
      return { medicalRecords: result.records, ...result };
    },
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
    queryFn: async () => {
      const result = await client.growth.list(data);
      return { growthRecords: result.records, ...result };
    },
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
    queryFn: async () => {
      const result = await client.vitalSigns.getHistory(data);
      return { vitalSigns: result.history, chartData: result.chartData };
    },
    queryKey: ["patient_vital_signs", data.patientId, data.limit, data.fromDate, data.toDate]
  });

// Fixed: createPatientMutation - removed duplicate mutationFn and fixed syntax
export const createPatientMutation = () => {
  const queryClient = useQueryClient();

  return {
    mutationFn: (data: {
      firstName: string;
      lastName: string;
      dateOfBirth: Date;
      gender: "MALE" | "FEMALE";
      email?: string;
      phone?: string;
      address?: string;
      bloodGroup?: string;
      allergies?: string;
      medicalConditions?: string;
      medicalHistory?: string;
      emergencyContactName?: string;
      emergencyContactNumber?: string;
      doctorId?: string;
    }) => client.patient.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
    }
  };
};

// Fixed: updatePatientMutation - proper mutation structure
export const updatePatientMutation = () => {
  const queryClient = useQueryClient();

  return {
    mutationFn: (payload: {
      patientId: string;
      data: {
        firstName?: string;
        lastName?: string;
        dateOfBirth?: Date;
        gender?: "MALE" | "FEMALE";
        email?: string | null;
        phone?: string | null;
        address?: string | null;
        bloodGroup?: string | null;
        allergies?: string | null;
        medicalConditions?: string | null;
        medicalHistory?: string | null;
        doctorId?: string | null;
        status?: "ACTIVE" | "INACTIVE" | "DORMANT";
      };
    }) => client.patient.update({ id: payload.patientId, ...payload.data }),
    onSuccess: (_data: unknown, variables: { patientId: string }) => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      queryClient.invalidateQueries({ queryKey: ["patient", variables.patientId] });
    }
  };
};

export const updatePatientQueryOptions = (data: {
  id: string;
  firstName?: string;
  lastName?: string;
  dateOfBirth?: Date;
  gender?: "MALE" | "FEMALE";
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  bloodGroup?: string | null;
  allergies?: string | null;
  medicalConditions?: string | null;
  medicalHistory?: string | null;
  doctorId?: string | null;
  status?: "ACTIVE" | "INACTIVE" | "DORMANT";
}) =>
  queryOptions({
    queryFn: () => client.patient.update(data),
    queryKey: ["update_patient", data.id]
  });

export const deletePatientQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.patient.delete(data),
    queryKey: ["delete_patient", data.id]
  });

// Patient Statistics
export const getPatientStatisticsQueryOptions = () =>
  queryOptions({
    queryFn: () => client.patient.getStatistics({}),
    queryKey: ["patient_statistics"]
  });

// Guardian Management
export const addGuardianQueryOptions = (data: {
  patientId: string;
  userId: string;
  relation: string;
  isPrimary?: boolean;
  phone?: string;
  email?: string;
}) =>
  queryOptions({
    queryFn: () => client.patient.addGuardian(data),
    queryKey: ["add_guardian", data.patientId, data.userId]
  });

export const removeGuardianQueryOptions = (data: { patientId: string; userId: string }) =>
  queryOptions({
    queryFn: () => client.patient.removeGuardian(data),
    queryKey: ["remove_guardian", data.patientId, data.userId]
  });

export const listPatientGuardiansQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.patient.listGuardians(data),
    queryKey: ["patient_guardians", data.patientId]
  });
