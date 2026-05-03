import { useMutation, useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/orpc/client";

// Bulk Operations

export const useBulkDeletePatients = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { patientIds: string[] }) => orpc.admin.bulkDeletePatients.call(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orpc.patient.list.key() })
  });
};

export const useBulkUpdatePatientStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { patientIds: string[]; status: "ACTIVE" | "INACTIVE" | "DORMANT" }) =>
      orpc.admin.bulkUpdatePatientStatus.call(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orpc.patient.list.key() })
  });
};

export const useUpdateSystemSettings = () => {
  return useMutation({
    mutationFn: (data: {
      theme?: string;
      maintenanceMode?: boolean;
      maintenanceMessage?: string;
      maintenanceEndTime?: Date;
    }) => orpc.admin.updateSystemSettings.call(data)
  });
};

export const useExportClinicData = () => {
  return useMutation({
    mutationFn: (data: {
      startDate?: Date;
      endDate?: Date;
      includeModels?: (
        | "patient"
        | "appointment"
        | "medicalRecords"
        | "prescription"
        | "payment"
        | "doctor"
        | "staff"
        | "service"
      )[];
      format?: "json" | "csv";
    }) => orpc.admin.exportClinicData.call(data)
  });
};

export const useUpdateUserRole = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { userId: string; role: "admin" | "staff" | "doctor" | "patient" }) =>
      orpc.admin.updateUserRoleAdmin.call(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orpc.user.list.key() })
  });
};

export const useCleanupOldData = () => {
  return useMutation({
    mutationFn: (data: {
      retentionDays?: number;
      softDeleteOnly?: boolean;
      models?: ("auditLogs" | "notifications" | "verifications" | "sessions" | "files")[];
    }) => orpc.admin.cleanupOldData.call(data)
  });
};

export const useResetRateLimits = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { key?: string; userId?: string }) => orpc.admin.resetRateLimits.call(data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orpc.user.key() })
  });
};
