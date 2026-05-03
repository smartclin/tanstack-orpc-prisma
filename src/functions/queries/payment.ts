import { queryOptions } from "@tanstack/react-query";

import { client } from "@/orpc/client";

/**
 * List all payments with pagination and filters
 */
export const listPaymentsQueryOptions = (data: {
  page?: number;
  pageSize?: number;
  status?: "PAID" | "UNPAID" | "PARTIAL" | "REFUNDED";
  paymentMethod?: "CASH" | "CARD" | "MOBILE";
  patientId?: string;
  doctorId?: string;
  fromDate?: Date;
  toDate?: Date;
  minAmount?: number;
  maxAmount?: number;
  search?: string;
}) =>
  queryOptions({
    queryFn: () => client.payment.list(data),
    queryKey: [
      "payments",
      data.page,
      data.pageSize,
      data.status,
      data.paymentMethod,
      data.patientId,
      data.doctorId,
      data.search,
      data.fromDate,
      data.toDate
    ]
  });

/**
 * Get a single payment record by ID
 */
export const getPaymentByIdQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.payment.getById(data),
    queryKey: ["payment", data.id]
  });

/**
 * Get billing history for a specific patient
 */
export const getPatientBillingHistoryQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.payment.getPatientHistory(data),
    queryKey: ["patient_billing_history", data.patientId]
  });

/**
 * Get clinic-wide payment statistics
 */
export const getPaymentStatisticsQueryOptions = (data: {
  startDate: Date;
  endDate: Date;
  groupBy?: "day" | "week" | "month" | "year";
  compareWithPrevious?: boolean;
}) =>
  queryOptions({
    queryFn: () => client.payment.getStatistics(data),
    queryKey: ["payment_statistics", data]
  });

/**
 * Get detailed revenue report (Admin only)
 */
export const getClinicRevenueReportQueryOptions = (data: {
  period: "day" | "week" | "month" | "year";
  groupBy?: "paymentMethod" | "doctor" | "service";
  startDate?: Date;
  endDate?: Date;
  includeBreakdown?: boolean;
}) =>
  queryOptions({
    queryFn: () => client.payment.getRevenueReport(data),
    queryKey: ["clinic_revenue_report", data]
  });
