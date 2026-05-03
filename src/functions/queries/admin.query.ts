import { queryOptions } from "@tanstack/react-query";

import { client } from "@/orpc/client"; // Ensure this points to your ORPC client instance

// System Health & Monitoring
export const getSystemHealthQueryOptions = () =>
  queryOptions({
    queryFn: () => client.admin.getSystemHealth(),
    queryKey: ["system_health"]
  });

// User Management
export const listAllUsersWithRolesQueryOptions = (data: {
  page?: number;
  pageSize?: number;
  role?: "admin" | "staff" | "doctor" | "patient";
  search?: string;
}) =>
  queryOptions({
    // ORPC client methods take the input object directly
    queryFn: () => client.admin.listUsers(data),
    queryKey: ["admin_users_with_roles", data]
  });

// Analytics
export const getClinicAnalyticsQueryOptions = (data: {
  period?: "day" | "week" | "month" | "year";
  startDate?: Date;
  endDate?: Date;
}) =>
  queryOptions({
    queryFn: () => client.admin.getClinicAnalytics(data),
    queryKey: ["clinic_analytics", data]
  });

// Rate Limiting
export const getRateLimitsQueryOptions = (data: { limit?: number; offset?: number } = {}) =>
  queryOptions({
    queryFn: () => client.admin.getRateLimits(data),
    queryKey: ["rate_limits", data]
  });
