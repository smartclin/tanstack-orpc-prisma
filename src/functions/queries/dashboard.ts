import { queryOptions } from "@tanstack/react-query";

import { orpc } from "@/orpc/client";

export const getDashboardStatsQueryOptions = () =>
  queryOptions({
    queryKey: orpc.dashboard.getStats.key(),
    queryFn: async () => {
      const stats = await orpc.dashboard.getStats.call({});

      return {
        ...stats,
        // Map nested data to the flat keys your UI expects
        revenueToday: stats.today.revenue,
        revenueThisMonth: stats.monthly.revenue,
        activePatients: stats.overview.totalPatients,
        pendingPrescriptions: stats.overview.pendingPrescriptionsCount,
        lowInventoryItems: stats.overview.lowStockItemsCount
      };
    }
  });

export const getRecentAppointmentsQueryOptions = (data?: {
  limit?: number;
  status?: "SCHEDULED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
}) =>
  queryOptions({
    queryKey: orpc.dashboard.getRecentAppointments.key({ input: data }),
    queryFn: () => orpc.dashboard.getRecentAppointments.call(data || {})
  });

export const getRevenueOverviewQueryOptions = (data: {
  startDate: Date;
  endDate: Date;
  groupBy?: "day" | "week" | "month";
}) =>
  queryOptions({
    queryKey: orpc.dashboard.getRevenueOverview.key({ input: data }),
    queryFn: () => orpc.dashboard.getRevenueOverview.call(data)
  });

export const getPatientDemographicsQueryOptions = () =>
  queryOptions({
    queryKey: orpc.dashboard.getPatientDemographics.key(),
    queryFn: () => orpc.dashboard.getPatientDemographics.call({})
  });

export const getDoctorPerformanceQueryOptions = (data?: { period?: "week" | "month" | "year"; doctorId?: string }) =>
  queryOptions({
    queryKey: orpc.dashboard.getDoctorPerformance.key({ input: data }),
    queryFn: () => orpc.dashboard.getDoctorPerformance.call(data || {})
  });
