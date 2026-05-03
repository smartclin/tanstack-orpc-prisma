// growth-queries.ts
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { client } from "@/orpc/client";
import type { GrowthStatus } from "@/schemas";

// ============================================================================
// QUERY OPTIONS (for useQuery)
// ============================================================================

// Compare growth between two patients
export const useCompareGrowth = () => {
  return useMutation({
    mutationFn: (data: { patientId1: string; patientId2: string }) => client.growth.compare(data)
  });
};

// Calculate Z-score using WHO standards
export const useCalculateZScore = () => {
  return useMutation({
    mutationFn: (data: {
      patientId: string;
      measurementType: "Weight" | "Height" | "HeadCircumference";
      value: number;
      ageDays: number;
    }) => client.growth.calculateZScore(data)
  });
};

// Export growth data
export const useExportGrowthData = () => {
  return useMutation({
    mutationFn: (data: { patientId: string; format: "json" | "csv"; fromDate?: Date; toDate?: Date }) =>
      client.growth.export(data)
  });
};

// ============================================================================
// MUTATION HOOKS (for useMutation)
// ============================================================================

// Record new growth measurement
export const useRecordGrowth = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      patientId: string;
      weight?: number;
      height?: number;
      headCircumference?: number;
      date: Date;
      notes?: string;
      measurementType?: "Weight" | "Height" | "HeadCircumference";
    }) => client.growth.record(data),
    onSuccess: (_data, variables) => {
      // Invalidate relevant queries
      queryClient.invalidateQueries({ queryKey: ["growth_records", variables.patientId] });
      queryClient.invalidateQueries({ queryKey: ["growth_chart", variables.patientId] });
      queryClient.invalidateQueries({ queryKey: ["latest_growth", variables.patientId] });
      queryClient.invalidateQueries({ queryKey: ["growth_statistics", variables.patientId] });
      queryClient.invalidateQueries({ queryKey: ["growth_alerts", variables.patientId] });
    }
  });
};

// Update growth record
export const useUpdateGrowthRecord = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      id: string;
      weight?: number;
      height?: number;
      headCircumference?: number;
      date?: Date;
      growthStatus: GrowthStatus;
      notes?: string;
      measurementType?: "Weight" | "Height" | "HeadCircumference";
    }) => client.growth.update(data),
    onSuccess: data => {
      // Invalidate queries
      queryClient.invalidateQueries({ queryKey: ["growth_record", data.id] });
      queryClient.invalidateQueries({ queryKey: ["growth_records"] });
      if (data.patientId) {
        queryClient.invalidateQueries({ queryKey: ["growth_chart", data.patientId] });
        queryClient.invalidateQueries({ queryKey: ["growth_statistics", data.patientId] });
      }
    }
  });
};

// Delete (soft delete) growth record
export const useDeleteGrowthRecord = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { id: string }) => client.growth.delete(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["growth_record", variables.id] });
      queryClient.invalidateQueries({ queryKey: ["growth_records"] });
      queryClient.invalidateQueries({ queryKey: ["growth_statistics"] });
    }
  });
};

// Bulk import growth records
export const useBulkImportGrowthRecords = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      patientId: string;
      records: Array<{
        weight?: number;
        height?: number;
        headCircumference?: number;
        date: Date;
        notes?: string;
        measurementType?: "Weight" | "Height" | "HeadCircumference";
      }>;
    }) => client.growth.bulkImport(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["growth_records", variables.patientId] });
      queryClient.invalidateQueries({ queryKey: ["growth_chart", variables.patientId] });
      queryClient.invalidateQueries({ queryKey: ["growth_statistics", variables.patientId] });
    }
  });
};
