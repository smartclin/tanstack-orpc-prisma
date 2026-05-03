// growth-queries.ts
import { queryOptions } from "@tanstack/react-query";

import { client } from "../../orpc/client";

// ============================================================================
// QUERY OPTIONS (for useQuery)
// ============================================================================

// List growth records with pagination and filters
export const listGrowthRecordsQueryOptions = (data: {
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
      "growth_records",
      data.patientId,
      data.page,
      data.pageSize,
      data.fromDate,
      data.toDate,
      data.growthStatus
    ]
  });

// Get growth chart data for visualization
export const getGrowthChartQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.growth.getChart(data),
    queryKey: ["growth_chart", data.patientId]
  });

// Get single growth record by ID
export const getGrowthRecordByIdQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.growth.getById(data),
    queryKey: ["growth_record", data.id]
  });

// Get latest growth record for a patient
export const getLatestGrowthQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.growth.getLatest(data),
    queryKey: ["latest_growth", data.patientId]
  });

// Get growth statistics summary
export const getGrowthStatisticsQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.growth.getStatistics(data),
    queryKey: ["growth_statistics", data.patientId]
  });

// Get WHO growth standards
export const getWHOGrowthStandardsQueryOptions = (data: {
  gender: "MALE" | "FEMALE";
  ageDays?: number;
  ageMonths?: number;
  chartType?: "WFA" | "HFA" | "HcFA";
  measurementType?: "Weight" | "Height" | "HeadCircumference";
}) =>
  queryOptions({
    queryFn: () => client.growth.getWHOStandards(data),
    queryKey: ["who_standards", data.gender, data.ageDays, data.ageMonths, data.chartType, data.measurementType]
  });

// Check growth alerts for a patient
export const checkGrowthAlertsQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.growth.checkAlerts(data),
    queryKey: ["growth_alerts", data.patientId]
  });

// Get clinic-wide growth percentiles
export const getClinicGrowthPercentilesQueryOptions = (data: {
  ageGroup?: "infant" | "toddler" | "child" | "adolescent";
  gender?: "MALE" | "FEMALE";
  measurement?: "weight" | "height" | "bmi";
}) =>
  queryOptions({
    queryFn: () => client.growth.getClinicPercentiles(data),
    queryKey: ["clinic_percentiles", data.ageGroup, data.gender, data.measurement]
  });
