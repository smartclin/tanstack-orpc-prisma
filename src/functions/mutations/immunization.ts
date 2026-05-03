// src/mutations/immunization.ts

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { orpc } from "@/orpc/client";
import type {
  BulkRecordImmunizationInput,
  CreateVaccineScheduleInput,
  RecordImmunizationInput,
  UpdateImmunizationInput,
  UpdateVaccineScheduleInput
} from "@/schemas/immunization";

// ============================================
// Types
// ============================================

type MutationOptions<TData = unknown, TVariables = void> = Omit<
  import("@tanstack/react-query").UseMutationOptions<TData, Error, TVariables>,
  "mutationFn"
>;

// ============================================
// Helper Functions
// ============================================

const handleSuccess = (message: string) => {
  toast.success(message);
};

const handleError = (error: Error, defaultMessage: string) => {
  console.error(error);
  toast.error(error.message || defaultMessage);
};

// ============================================
// Core Immunization Mutations
// ============================================

export const useRecordImmunization = (options?: MutationOptions<unknown, RecordImmunizationInput>) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: RecordImmunizationInput) => orpc.immunization.record.call(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: orpc.immunization.listPatient.key({ input: { patientId: variables.patientId } })
      });
      queryClient.invalidateQueries({
        queryKey: orpc.immunization.getSchedule.key({ input: { patientId: variables.patientId } })
      });
      queryClient.invalidateQueries({ queryKey: orpc.immunization.getStatistics.key() });
      queryClient.invalidateQueries({ queryKey: orpc.immunization.getDueReport.key() });
      handleSuccess("Immunization recorded successfully");
    },
    onError: error => handleError(error, "Failed to record immunization"),
    ...options
  });
};

export const useUpdateImmunization = (options?: MutationOptions<unknown, UpdateImmunizationInput>) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateImmunizationInput) => orpc.immunization.update.call(data),
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({ queryKey: orpc.immunization.getById.key({ input: { id: variables.id } }) });
      queryClient.invalidateQueries({
        queryKey: orpc.immunization.listPatient.key({
          input: { patientId: (result as { patientId: string }).patientId }
        })
      });
      queryClient.invalidateQueries({
        queryKey: orpc.immunization.getSchedule.key({
          input: { patientId: (result as { patientId: string }).patientId }
        })
      });
      queryClient.invalidateQueries({ queryKey: orpc.immunization.getStatistics.key() });
      handleSuccess("Immunization updated successfully");
    },
    onError: error => handleError(error, "Failed to update immunization"),
    ...options
  });
};

export const useDeleteImmunization = (options?: MutationOptions<unknown, { id: string; reason?: string }>) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { id: string; reason?: string }) => orpc.immunization.delete.call(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: orpc.immunization.listPatient.key() });
      queryClient.invalidateQueries({ queryKey: orpc.immunization.getSchedule.key() });
      queryClient.invalidateQueries({ queryKey: orpc.immunization.getStatistics.key() });
      handleSuccess(`Immunization deleted successfully${variables.reason ? `: ${variables.reason}` : ""}`);
    },
    onError: error => handleError(error, "Failed to delete immunization"),
    ...options
  });
};

// ============================================
// Patient Immunization Hooks
// ============================================

export const useGetImmunizationSchedule = () => {
  return useMutation({
    mutationFn: (data: {
      patientId: string;
      includeCompleted?: boolean;
      upcomingDays?: number;
      onlyOverdue?: boolean;
      getCompliance?: boolean;
    }) => orpc.immunization.getSchedule.call(data)
  });
};

// ============================================
// Vaccine Schedule Mutations (Admin Only)
// ============================================

export const useCreateVaccineSchedule = (options?: MutationOptions<unknown, CreateVaccineScheduleInput>) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateVaccineScheduleInput) => orpc.immunization.createVaccineSchedule.call(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orpc.immunization.listVaccineSchedules.key() });
      queryClient.invalidateQueries({ queryKey: orpc.immunization.listVaccines.key() });
      handleSuccess("Vaccine schedule created successfully");
    },
    onError: error => handleError(error, "Failed to create vaccine schedule"),
    ...options
  });
};

export const useUpdateVaccineSchedule = (options?: MutationOptions<unknown, UpdateVaccineScheduleInput>) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateVaccineScheduleInput) => orpc.immunization.updateVaccineSchedule.call(data),
    onSuccess: _ => {
      queryClient.invalidateQueries({ queryKey: orpc.immunization.listVaccineSchedules.key() });
      queryClient.invalidateQueries({ queryKey: orpc.immunization.listVaccines.key() });
      handleSuccess("Vaccine schedule updated successfully");
    },
    onError: error => handleError(error, "Failed to update vaccine schedule"),
    ...options
  });
};

export const useDeleteVaccineSchedule = (options?: MutationOptions<unknown, { id: number }>) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { id: number }) => orpc.immunization.deleteVaccineSchedule.call(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orpc.immunization.listVaccineSchedules.key() });
      queryClient.invalidateQueries({ queryKey: orpc.immunization.listVaccines.key() });
      handleSuccess("Vaccine schedule deleted successfully");
    },
    onError: error => handleError(error, "Failed to delete vaccine schedule"),
    ...options
  });
};

// ============================================
// Bulk Operations
// ============================================

export const useBulkRecordImmunization = (options?: MutationOptions<unknown, BulkRecordImmunizationInput>) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: BulkRecordImmunizationInput) => orpc.immunization.bulkRecord.call(data),
    onSuccess: (result, variables) => {
      if (variables.patientId) {
        queryClient.invalidateQueries({
          queryKey: orpc.immunization.listPatient.key({ input: { patientId: variables.patientId } })
        });
        queryClient.invalidateQueries({
          queryKey: orpc.immunization.getSchedule.key({ input: { patientId: variables.patientId } })
        });
      } else {
        queryClient.invalidateQueries({ queryKey: orpc.immunization.listPatient.key() });
        queryClient.invalidateQueries({ queryKey: orpc.immunization.getSchedule.key() });
      }
      queryClient.invalidateQueries({ queryKey: orpc.immunization.getStatistics.key() });

      const successfulCount = (result as { successful?: number })?.successful || 0;
      const failedCount = (result as { failed?: number })?.failed || 0;

      if (failedCount > 0) {
        toast.warning(`Bulk immunization: ${successfulCount} successful, ${failedCount} failed`);
      } else {
        handleSuccess(`Successfully recorded ${successfulCount} immunizations`);
      }
    },
    onError: error => handleError(error, "Failed to bulk record immunizations"),
    ...options
  });
};

// ============================================
// Admin Analytics Hooks
// ============================================

export const useGetClinicImmunizationCoverage = () => {
  return useMutation({
    mutationFn: (data: {
      clinicId: string;
      fromDate: Date;
      toDate: Date;
      vaccine?: string;
      ageGroup?: "0-1" | "1-5" | "5-18" | "18+";
    }) => orpc.immunization.getClinicCoverage.call(data)
  });
};

export const useGetImmunizationDueReport = () => {
  return useMutation({
    mutationFn: (data: {
      clinicId: string;
      asOfDate: Date;
      daysAhead?: number;
      vaccineFilter?: string;
      ageGroup?: "0-1" | "1-5" | "5-18" | "18+";
    }) => orpc.immunization.getDueReport.call(data)
  });
};

export const useGetImmunizationStatistics = () => {
  return useMutation({
    mutationFn: (data: {
      clinicId: string;
      startDate: Date;
      endDate: Date;
      groupBy: "vaccine" | "ageGroup" | "week" | "month";
    }) => orpc.immunization.getStatistics.call(data)
  });
};

// ============================================
// Export Operations
// ============================================

export const useExportImmunizationData = () => {
  return useMutation({
    mutationFn: (data: {
      startDate: Date;
      endDate: Date;
      format: "json" | "csv";
      vaccine?: string;
      status: "PENDING" | "COMPLETED" | "OVERDUE" | "DELAYED" | "EXEMPTED";
    }) => orpc.immunization.export.call(data),
    onSuccess: result => {
      if (result?.format === "csv") {
        // Handle CSV download
        const blob = new Blob([result.data as string], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `immunization_export_${new Date().toISOString().split("T")[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success("Immunization data exported successfully");
      } else {
        toast.success("Immunization data exported successfully");
      }
    },
    onError: error => handleError(error, "Failed to export immunization data")
  });
};

// ============================================
// Query Hooks (for data fetching)
// ============================================

export const useListPatientImmunizations = (params: {
  patientId: string;
  status: "PENDING" | "COMPLETED" | "OVERDUE" | "DELAYED" | "EXEMPTED";
  page?: number;
  pageSize?: number;
}) => {
  return () => orpc.immunization.listPatient.call(params);
};

export const useListVaccineSchedules = (params?: {
  page?: number;
  pageSize?: number;
  isMandatory?: boolean;
  search?: string;
}) => {
  return () => orpc.immunization.listVaccineSchedules.call(params || {});
};

// ============================================
// Type Exports
// ============================================

export type UseRecordImmunizationReturn = ReturnType<typeof useRecordImmunization>;
export type UseUpdateImmunizationReturn = ReturnType<typeof useUpdateImmunization>;
export type UseDeleteImmunizationReturn = ReturnType<typeof useDeleteImmunization>;
export type UseCreateVaccineScheduleReturn = ReturnType<typeof useCreateVaccineSchedule>;
export type UseUpdateVaccineScheduleReturn = ReturnType<typeof useUpdateVaccineSchedule>;
export type UseDeleteVaccineScheduleReturn = ReturnType<typeof useDeleteVaccineSchedule>;
export type UseBulkRecordImmunizationReturn = ReturnType<typeof useBulkRecordImmunization>;
export type UseExportImmunizationDataReturn = ReturnType<typeof useExportImmunizationData>;

// ============================================
// Combined Export for Convenience
// ============================================

export const immunizationMutations = {
  // Core
  useRecordImmunization,
  useUpdateImmunization,
  useDeleteImmunization,

  // Vaccine Schedule
  useCreateVaccineSchedule,
  useUpdateVaccineSchedule,
  useDeleteVaccineSchedule,

  // Bulk
  useBulkRecordImmunization,

  // Export
  useExportImmunizationData,

  // Analytics (Admin)
  useGetClinicImmunizationCoverage,
  useGetImmunizationDueReport,
  useGetImmunizationStatistics,

  // Queries
  useGetImmunizationSchedule,
  useListPatientImmunizations,
  useListVaccineSchedules
};
