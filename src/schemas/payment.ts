// lib/schemas/payment.ts
import { z } from "zod";

export const CreatePaymentSchema = z.object({
  appointmentId: z.string(),
  patientId: z.string(),
  amount: z.number().positive(),
  discount: z.number().min(0).optional().default(0),
  paymentMethod: z.enum(["CASH", "CARD", "MOBILE"]).default("CASH"),
  notes: z.string().optional(),
  insuranceId: z.string().optional(),
  insuranceClaimNumber: z.string().optional()
});

export const UpdatePaymentSchema = z.object({
  id: z.string(),
  status: z.enum(["PAID", "UNPAID", "PARTIAL", "REFUNDED"]).optional(),
  paymentMethod: z.enum(["CASH", "CARD", "MOBILE"]).optional(),
  notes: z.string().optional(),
  discount: z.number().min(0).optional(),
  refundAmount: z.number().min(0).optional(),
  refundReason: z.string().optional()
});

export const ListPaymentsSchema = z.object({
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20),
  status: z.enum(["PAID", "UNPAID", "PARTIAL", "REFUNDED"]).optional(),
  paymentMethod: z.enum(["CASH", "CARD", "MOBILE"]).optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  patientId: z.string().optional(),
  doctorId: z.string().optional(),
  minAmount: z.number().min(0).optional(),
  maxAmount: z.number().min(0).optional(),
  search: z.string().optional()
});

export const GetPaymentStatisticsSchema = z.object({
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  groupBy: z.enum(["day", "week", "month", "year"]).default("day"),
  compareWithPrevious: z.boolean().default(false)
});

export const GetRevenueReportSchema = z.object({
  period: z.enum(["day", "week", "month", "year", "custom"]),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  groupBy: z.enum(["paymentMethod", "doctor", "service"]).optional(),
  includeBreakdown: z.boolean().default(true)
});

export const BulkCreatePaymentsSchema = z.object({
  payments: z.array(CreatePaymentSchema),
  patientId: z.string().optional() // optional if each payment has its own patientId
});

export const RefundPaymentSchema = z.object({
  id: z.string(),
  amount: z.number().positive(),
  reason: z.string(),
  refundMethod: z.enum(["CASH", "CARD", "MOBILE", "ORIGINAL"]).default("ORIGINAL")
});

export const GetUnpaidInvoicesSchema = z.object({
  patientId: z.string().optional(),
  daysOverdue: z.number().int().min(0).optional(),
  page: z.number().int().min(1).default(1),
  pageSize: z.number().int().min(1).max(100).default(20)
});

export type CreatePaymentInput = z.infer<typeof CreatePaymentSchema>;
export type UpdatePaymentInput = z.infer<typeof UpdatePaymentSchema>;
export type ListPaymentsInput = z.infer<typeof ListPaymentsSchema>;
export type GetPaymentStatisticsInput = z.infer<typeof GetPaymentStatisticsSchema>;
export type GetRevenueReportInput = z.infer<typeof GetRevenueReportSchema>;
export type BulkCreatePaymentsInput = z.infer<typeof BulkCreatePaymentsSchema>;
export type RefundPaymentInput = z.infer<typeof RefundPaymentSchema>;
export type GetUnpaidInvoicesInput = z.infer<typeof GetUnpaidInvoicesSchema>;
