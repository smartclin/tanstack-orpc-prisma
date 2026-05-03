// lib/orpc/payment-procedures.ts

import { ORPCError } from "@orpc/client";
import { endOfDay, format as formatDate, startOfDay, subDays } from "date-fns";
import z from "zod";

import type { AppDb } from "@/db";
import {
  BulkCreatePaymentsSchema,
  CreatePaymentSchema,
  GetPaymentStatisticsSchema,
  GetRevenueReportSchema,
  GetUnpaidInvoicesSchema,
  ListPaymentsSchema,
  RefundPaymentSchema,
  UpdatePaymentSchema
} from "@/schemas/payment";

import type { Prisma } from "../../generated/prisma/client";
import type { PaymentStatus } from "../../schemas";
import { toNumber } from "../../utils/decimal";
import type { OrpcContext } from "../context";
import { adminProcedure, authProcedure, resilientAuthProcedure } from "../init";

// Base payment procedure (requires auth)
export const paymentProcedure = authProcedure;
export const adminPaymentProcedure = adminProcedure;
export const resilientPaymentProcedure = resilientAuthProcedure;

// ============================================
// Core Payment Operations
// ============================================

async function executeCreatePayment({
  context,
  input
}: {
  context: OrpcContext;
  input: z.infer<typeof CreatePaymentSchema>;
}) {
  const { clinic, db, logger, user } = context;
  const { appointmentId, patientId, amount, discount, paymentMethod, notes, insuranceId } = input;

  logger.info("Creating payment", {
    appointmentId,
    patientId,
    amount,
    discount,
    paymentMethod
  });

  // Verify appointment exists and get details
  const appointment = await db.appointment.findFirst({
    where: { id: appointmentId, clinicId: clinic?.id, isDeleted: false },
    include: {
      service: true,
      doctor: { include: { user: { select: { name: true } } } },
      patient: { include: { user: { select: { name: true, email: true } } } }
    }
  });

  if (!appointment) {
    throw new ORPCError("NOT_FOUND", { message: "Appointment not found" });
  }

  // Check if payment already exists for this appointment
  const existingPayment = await db.payment.findFirst({
    where: { appointmentId, clinicId: clinic?.id, isDeleted: false }
  });

  if (existingPayment) {
    throw new ORPCError("CONFLICT", {
      message: "Payment already exists for this appointment"
    });
  }

  // Calculate amounts
  const totalAmount = toNumber(appointment.appointmentPrice) || amount;
  const finalAmount = totalAmount - (discount || 0);
  const discountAmount = discount || 0;

  // Create payment
  const payment = await db.payment.create({
    data: {
      clinicId: clinic?.id ?? "",
      appointmentId,
      patientId,
      amount: finalAmount,
      totalAmount,
      discount: discountAmount,
      amountPaid: finalAmount,
      billDate: new Date(),
      paymentDate: new Date(),
      paymentMethod,
      status: "PAID",
      notes,
      insuranceId,
      receiptNumber: await generateReceiptNumber(db, clinic?.id ?? "")
    },
    include: {
      appointment: {
        include: {
          doctor: { include: { user: { select: { name: true } } } },
          service: true
        }
      },
      patient: { include: { user: { select: { name: true, email: true, phone: true } } } }
    }
  });

  // Update appointment status if needed
  await db.appointment.update({
    where: { id: appointmentId },
    data: { status: "COMPLETED" }
  });

  // Create notification for patient
  await db.notification.create({
    data: {
      clinicId: clinic?.id ?? "",
      userId: appointment.patient.userId!,
      title: "Payment Received",
      message: `Payment of ${finalAmount} for appointment on ${formatDate(appointment.appointmentDate, "PPP")} has been received. Receipt #${payment.receiptNumber}`,
      type: "success"
    }
  });

  // Create audit log
  await db.auditLog.create({
    data: {
      clinicId: clinic?.id ?? "",
      userId: user!.id,
      action: "CREATE",
      model: "Payment",
      recordId: payment.id,
      details: `Created payment of ${finalAmount} for appointment ${appointmentId}`,
      level: "INFO"
    }
  });

  logger.info("Payment created successfully", {
    paymentId: payment.id,
    receiptNumber: payment.receiptNumber,
    amount: finalAmount
  });

  return JSON.parse(JSON.stringify(payment));
}

export const createPayment = paymentProcedure.input(CreatePaymentSchema).handler(executeCreatePayment);

export const listPayments = paymentProcedure.input(ListPaymentsSchema).handler(async ({ context, input }) => {
  const { clinic, db, logger, user } = context;
  const { page, pageSize, status, paymentMethod, fromDate, toDate, patientId, doctorId, minAmount, maxAmount, search } =
    input;

  logger.debug("Listing payments", { page, pageSize, filters: { status, paymentMethod, patientId, doctorId } });

  const where: Prisma.PaymentWhereInput = {
    clinicId: clinic?.id,
    isDeleted: false
  };

  if (status) where.status = status;
  if (status) where.status = status as PaymentStatus;
  if (paymentMethod) where.paymentMethod = paymentMethod;
  if (patientId) where.patientId = patientId;
  if (doctorId) where.appointment = { doctorId };

  if (fromDate && toDate) {
    where.paymentDate = { gte: startOfDay(fromDate), lte: endOfDay(toDate) };
  }

  if (minAmount !== undefined || maxAmount !== undefined) {
    where.amountPaid = {};
    if (minAmount !== undefined) where.amountPaid.gte = minAmount;
    if (maxAmount !== undefined) where.amountPaid.lte = maxAmount;
  }

  if (search) {
    where.OR = [
      { patient: { user: { name: { contains: search, mode: "insensitive" } } } },
      { appointment: { doctor: { user: { name: { contains: search, mode: "insensitive" } } } } },
      { receiptNumber: { equals: Number.parseInt(search, 10) || undefined } }
    ];
  }

  // Role-based filtering
  if (user?.role === "patient") {
    const patient = await db.patient.findFirst({ where: { userId: user.id } });
    if (patient) {
      where.patientId = patient.id;
    }
  } else if (user?.role === "doctor") {
    const doctor = await db.doctor.findFirst({ where: { userId: user.id } });
    if (doctor) {
      where.appointment = { doctorId: doctor.id };
    }
  }

  const [payments, total] = await Promise.all([
    db.payment.findMany({
      where,
      include: {
        patient: { include: { user: { select: { name: true, email: true, phone: true } } } },
        appointment: {
          include: {
            doctor: { include: { user: { select: { name: true } } } },
            service: true
          }
        },
        bills: { include: { service: true } }
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { paymentDate: "desc" }
    }),
    db.payment.count({ where })
  ]);

  // Calculate summary
  const summary = {
    totalAmount: payments.reduce((sum, p) => sum + toNumber(p.amountPaid), 0),
    totalDiscount: payments.reduce((sum, p) => sum + toNumber(p.discount), 0),
    averageAmount:
      payments.length > 0 ? payments.reduce((sum, p) => sum + toNumber(p.amountPaid), 0) / payments.length : 0,
    count: payments.length
  };

  return {
    payments: JSON.parse(JSON.stringify(payments)),
    summary,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    }
  };
});

export const getPaymentById = paymentProcedure
  .input(z.object({ id: z.string() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id } = input;
    const clinicId = clinic?.id;
    const payment = await db.payment.findFirst({
      where: { id, clinicId, isDeleted: false },
      include: {
        patient: {
          include: {
            user: { select: { name: true, email: true, phone: true } },
            guardians: { include: { user: true } }
          }
        },
        appointment: {
          include: {
            doctor: { include: { user: { select: { name: true } } } },
            service: true
          }
        },
        bills: {
          include: {
            service: true
          }
        }
      }
    });

    if (!payment) {
      throw new ORPCError("NOT_FOUND", { message: "Payment not found" });
    }

    // Check access permissions
    const hasAccess = await checkPaymentAccess(db, user!.id, {
      appointmentId: payment.appointmentId,
      patientId: payment.patientId ?? ""
    });

    if (!hasAccess) {
      throw new ORPCError("FORBIDDEN", { message: "You don't have access to this payment" });
    }

    logger.debug("Retrieved payment details", { paymentId: id });
    return JSON.parse(JSON.stringify(payment));
  });

export const updatePaymentStatus = paymentProcedure.input(UpdatePaymentSchema).handler(async ({ context, input }) => {
  const { clinic, db, logger, user } = context;
  const { id, status, paymentMethod, notes, discount, refundAmount, refundReason } = input;

  logger.info("Updating payment", { paymentId: id, status });

  const existing = await db.payment.findFirst({
    where: { id, clinicId: clinic?.id, isDeleted: false },
    include: {
      patient: { include: { user: { select: { name: true, email: true } } } },
      appointment: true
    }
  });

  if (!existing) {
    throw new ORPCError("NOT_FOUND", { message: "Payment not found" });
  }

  const updateData: Prisma.PaymentUpdateInput = {};
  if (status) updateData.status = status;
  if (paymentMethod) updateData.paymentMethod = paymentMethod;
  if (notes) updateData.notes = notes;
  if (discount !== undefined) {
    updateData.discount = discount;
    updateData.amountPaid = toNumber(existing.totalAmount) - discount;
    updateData.amount = toNumber(existing.totalAmount) - discount;
  }

  if (status === "REFUNDED" && refundAmount) {
    updateData.amount = refundAmount;
    updateData.updatedAt = new Date();
  }

  if (status === "PAID" && existing.status !== "PAID") {
    updateData.paymentDate = new Date();
  }

  const updated = await db.payment.update({
    where: { id },
    data: updateData,
    include: {
      patient: { include: { user: { select: { name: true } } } },
      appointment: { include: { doctor: { include: { user: { select: { name: true } } } } } }
    }
  });

  // Send notification for status change
  if (status === "REFUNDED") {
    await db.notification.create({
      data: {
        clinicId: clinic?.id ?? "",
        userId: existing.patient?.userId ?? "",
        title: "Payment Refunded",
        message: `A refund of ${refundAmount} has been processed for your payment. ${refundReason ? `Reason: ${refundReason}` : ""}`,
        type: "info"
      }
    });
  }

  await db.auditLog.create({
    data: {
      clinicId: clinic?.id ?? "",
      userId: user!.id,
      action: "UPDATE",
      model: "Payment",
      recordId: id,
      details: `Updated payment status to ${status}`,
      level: status === "REFUNDED" ? "WARNING" : "INFO"
    }
  });

  logger.info("Payment updated", { paymentId: id, status });
  return JSON.parse(JSON.stringify(updated));
});

export const deletePayment = resilientPaymentProcedure
  .input(z.object({ id: z.string(), reason: z.string().optional() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { id, reason } = input;

    logger.warn("Soft deleting payment", { paymentId: id, reason });

    const existing = await db.payment.findFirst({
      where: { id, clinicId: clinic?.id ?? "", isDeleted: false },
      include: { patient: { include: { user: true } } }
    });

    if (!existing) {
      throw new ORPCError("NOT_FOUND", { message: "Payment not found" });
    }

    await db.payment.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        status: "UNPAID"
      }
    });

    await db.notification.create({
      data: {
        clinicId: clinic?.id ?? "",
        userId: existing.patient?.userId ?? "",
        title: "Payment Record Removed",
        message: `A payment record of ${existing.amountPaid} has been removed${reason ? `: ${reason}` : ""}`,
        type: "warning"
      }
    });

    await db.auditLog.create({
      data: {
        clinicId: clinic?.id ?? "",
        userId: user!.id,
        action: "DELETE",
        model: "Payment",
        recordId: id,
        details: `Deleted payment${reason ? `: ${reason}` : ""}`,
        level: "WARNING"
      }
    });

    return { success: true, message: "Payment deleted successfully" };
  });

// ============================================
// Patient Billing
// ============================================

export const getPatientBillingHistory = paymentProcedure
  .input(z.object({ patientId: z.string(), limit: z.number().int().min(1).max(100).optional() }))
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { patientId, limit } = input;

    logger.debug("Getting patient billing history", { patientId });

    // Check access
    const hasAccess = await checkPatientBillingAccess(db, user!.id, patientId);
    if (!hasAccess) {
      throw new ORPCError("FORBIDDEN", { message: "You don't have access to this patient's billing history" });
    }

    const where = {
      clinicId: clinic?.id ?? "",
      patientId,
      isDeleted: false
    };

    const [payments, summary] = await Promise.all([
      db.payment.findMany({
        where,
        include: {
          appointment: {
            include: {
              doctor: { include: { user: { select: { name: true } } } },
              service: true
            }
          },
          bills: { include: { service: true } }
        },
        orderBy: { paymentDate: "desc" },
        ...(limit && { take: limit })
      }),
      db.payment.aggregate({
        where: {
          ...where,
          status: "PAID"
        },
        _sum: {
          amountPaid: true,
          discount: true
        },
        _count: true
      })
    ]);

    return {
      payments: JSON.parse(JSON.stringify(payments)),
      summary: {
        totalPaid: toNumber(summary._sum.amountPaid),
        totalDiscount: toNumber(summary._sum.discount),
        totalTransactions: summary._count
      }
    };
  });

// ============================================
// Revenue & Analytics
// ============================================

export const getPaymentStatistics = adminPaymentProcedure
  .input(GetPaymentStatisticsSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const { startDate, endDate, groupBy, compareWithPrevious } = input;

    logger.info("Generating payment statistics", { startDate, endDate, groupBy });
    const clinicId = clinic?.id ?? "";
    const where: Prisma.PaymentWhereInput = {
      clinicId: clinic?.id ?? "",
      isDeleted: false,
      status: "PAID" as const,
      paymentDate: { gte: startDate, lte: endDate }
    };

    // Get overall statistics
    const overall = await db.payment.aggregate({
      where,
      _sum: {
        amountPaid: true,
        discount: true
      },
      _count: true,
      _avg: {
        amountPaid: true
      }
    });

    // Get statistics by payment method
    const byPaymentMethod = await db.payment.groupBy({
      by: ["paymentMethod"],
      where,
      _sum: { amountPaid: true },
      _count: true
    });

    // Get daily/weekly/monthly breakdown
    let groupByFormat: string;
    switch (groupBy) {
      case "week":
        groupByFormat = "DATE_TRUNC('week', payment_date)";
        break;
      case "month":
        groupByFormat = "DATE_TRUNC('month', payment_date)";
        break;
      case "year":
        groupByFormat = "DATE_TRUNC('year', payment_date)";
        break;
      default:
        groupByFormat = "DATE(payment_date)";
    }

    const timeline = await db.$queryRaw`
      SELECT
        ${groupByFormat} as period,
        COUNT(*) as count,
        SUM(amount_paid) as revenue,
        AVG(amount_paid) as average
      FROM payment
      WHERE clinic_id = ${clinicId}
        AND is_deleted = false
        AND status = 'PAID'
        AND payment_date >= ${startDate}
        AND payment_date <= ${endDate}
      GROUP BY period
      ORDER BY period ASC
    `;

    let comparison = null;
    if (compareWithPrevious) {
      const previousPeriodStart = subDays(
        startDate,
        Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
      );
      const previousPeriodEnd = subDays(
        endDate,
        Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
      );

      const previous = await db.payment.aggregate({
        where: {
          clinicId,
          isDeleted: false,
          status: "PAID" as const,
          paymentDate: { gte: previousPeriodStart, lte: previousPeriodEnd }
        },
        _sum: { amountPaid: true },
        _count: true
      });

      comparison = {
        period: { start: previousPeriodStart, end: previousPeriodEnd },
        revenue: toNumber(previous._sum.amountPaid),
        count: previous._count,
        revenueChange: previous._sum.amountPaid
          ? ((toNumber(overall._sum.amountPaid) - toNumber(previous._sum.amountPaid)) /
              toNumber(previous._sum.amountPaid)) *
            100
          : 0
      };
    }

    const stats = {
      period: { startDate, endDate, groupBy },
      overall: {
        totalRevenue: toNumber(overall._sum.amountPaid),
        totalDiscount: toNumber(overall._sum.discount),
        transactionCount: overall._count,
        averageTransaction: overall._avg.amountPaid || 0
      },
      byPaymentMethod: byPaymentMethod.map(m => ({
        method: m.paymentMethod,
        revenue: toNumber(m._sum.amountPaid),
        count: m._count
      })),
      timeline: JSON.parse(JSON.stringify(timeline)),
      ...(comparison && { comparison })
    };

    logger.info("Payment statistics generated", stats.overall);
    return stats;
  });
// Replace the previous implementation with this
export const getRevenueReport = adminPaymentProcedure
  .input(GetRevenueReportSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const { period, startDate, endDate, groupBy, includeBreakdown } = input;

    // Use a defined Date logic
    const now = new Date();
    const finalStartDate =
      startDate ??
      (period === "day"
        ? startOfDay(now)
        : period === "week"
          ? subDays(now, 7)
          : period === "month"
            ? subDays(now, 30)
            : subDays(now, 365));
    const finalEndDate = endDate ?? now;

    const clinicId = clinic?.id ?? "";

    logger.info("Generating revenue report", { period, startDate: finalStartDate, endDate: finalEndDate });

    // Ensure status uses the Prisma Enum (assuming PaymentStatus)
    const where = {
      clinicId,
      isDeleted: false,
      status: "PAID", // If this fails, use: PaymentStatus.PAID
      paymentDate: { gte: finalStartDate, lte: finalEndDate }
    } as const;

    // Get total revenue
    const totalRevenue = await db.payment.aggregate({
      where,
      _sum: { amountPaid: true },
      _count: true
    });

    // Helper for safe number conversion
    const totalAmount = typeof totalRevenue._sum?.amountPaid === "number" ? totalRevenue._sum.amountPaid : 0;

    const report: {
      period: { start: Date; end: Date };
      summary: { totalRevenue: number; transactionCount: number };
      breakdown?: Record<string, unknown>; // Relaxed only for the breakdown object
    } = {
      period: { start: finalStartDate, end: finalEndDate },
      summary: {
        totalRevenue: totalAmount,
        transactionCount: totalRevenue._count
      }
    };

    if (includeBreakdown) {
      if (groupBy === "paymentMethod") {
        const byMethod = await db.payment.groupBy({
          by: ["paymentMethod"],
          where,
          _sum: { amountPaid: true },
          _count: true
        });
        report.breakdown = {
          byPaymentMethod: byMethod.map(m => ({
            method: m.paymentMethod,
            revenue: typeof m._sum?.amountPaid === "number" ? m._sum.amountPaid : 0,
            count: m._count,
            percentage:
              totalAmount > 0
                ? ((typeof m._sum?.amountPaid === "number" ? m._sum.amountPaid : 0) / totalAmount) * 100
                : 0
          }))
        };
      }

      // Fix: Group by Doctor or Service
      else if (groupBy === "doctor" || groupBy === "service") {
        // Explicitly include relations so TS knows they exist
        const records = await db.payment.findMany({
          where,
          include: {
            appointment: {
              include: {
                doctor: { include: { user: { select: { name: true } } } },
                service: true
              }
            }
          }
        });

        const map = new Map<string, { revenue: number; count: number }>();

        for (const payment of records) {
          // Use optional chaining carefully
          const label =
            groupBy === "doctor"
              ? (payment.appointment?.doctor?.user?.name ?? "Unknown")
              : (payment.appointment?.service?.serviceName ?? "Unknown");

          const current = map.get(label) || { revenue: 0, count: 0 };
          const amount = typeof payment.amountPaid === "number" ? payment.amountPaid : 0;

          current.revenue += amount;
          current.count++;
          map.set(label, current);
        }

        report.breakdown = {
          [groupBy === "doctor" ? "byDoctor" : "byService"]: Array.from(map.entries()).map(([name, data]) => ({
            [groupBy]: name,
            revenue: data.revenue,
            count: data.count,
            percentage: totalAmount > 0 ? (data.revenue / totalAmount) * 100 : 0
          }))
        };
      }
    }

    return report;
  });
export const getUnpaidInvoices = adminPaymentProcedure
  .input(GetUnpaidInvoicesSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const { patientId, daysOverdue, page, pageSize } = input;

    logger.debug("Getting unpaid invoices", { patientId, daysOverdue });

    const where: Prisma.PaymentWhereInput = {
      clinicId: clinic?.id,
      isDeleted: false,
      status: { in: ["UNPAID", "PARTIAL"] }
    };

    if (patientId) where.patientId = patientId;

    if (daysOverdue) {
      const overdueDate = subDays(new Date(), daysOverdue);
      where.paymentDate = { lt: overdueDate };
    }

    const [invoices, total] = await Promise.all([
      db.payment.findMany({
        where,
        include: {
          patient: { include: { user: { select: { name: true, email: true, phone: true } } } },
          appointment: {
            include: {
              doctor: { include: { user: { select: { name: true } } } },
              service: true
            }
          }
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { paymentDate: "asc" }
      }),
      db.payment.count({ where })
    ]);

    const totalOutstanding = invoices.reduce((sum, inv) => {
      const due = toNumber(inv.totalAmount) - toNumber(inv.amountPaid);
      return sum + Math.max(0, due);
    }, 0);

    return {
      invoices: JSON.parse(JSON.stringify(invoices)),
      summary: {
        totalOutstanding,
        totalInvoices: total,
        averageOutstanding: total > 0 ? totalOutstanding / total : 0
      },
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize)
      }
    };
  });

// ============================================
// Refund Operations
// ============================================

export const refundPayment = adminPaymentProcedure.input(RefundPaymentSchema).handler(async ({ context, input }) => {
  const { clinic, db, logger, user } = context;
  const { id, amount, reason, refundMethod } = input;

  logger.warn("Processing refund", { paymentId: id, amount, reason });

  const payment = await db.payment.findFirst({
    where: { id, clinicId: clinic?.id ?? "", isDeleted: false },
    include: { patient: { include: { user: true } }, appointment: true }
  });

  if (!payment) {
    throw new ORPCError("NOT_FOUND", { message: "Payment not found" });
  }

  if (payment.status !== "PAID") {
    throw new ORPCError("BAD_REQUEST", { message: "Only paid payments can be refunded" });
  }

  const remainingAmount = toNumber(payment.amountPaid) - amount;
  const newStatus = remainingAmount <= 0 ? "REFUNDED" : "PARTIAL";

  const updated = await db.payment.update({
    where: { id },
    data: {
      amountPaid: remainingAmount > 0 ? remainingAmount : 0,
      status: newStatus,
      refundDate: new Date(),
      refundReason: reason,
      refundMethod,
      refundedById: user?.id
    }
  });

  await db.notification.create({
    data: {
      clinicId: clinic?.id ?? "",
      userId: payment.patient?.userId ?? "",
      title: "Payment Refunded",
      message: `A refund of ${amount} has been processed. ${reason ? `Reason: ${reason}` : ""}`,
      type: "info"
    }
  });

  await db.auditLog.create({
    data: {
      clinicId: clinic?.id ?? "",
      userId: user!.id,
      action: "REFUND",
      model: "Payment",
      recordId: id,
      details: `Processed refund of ${amount}${reason ? `: ${reason}` : ""}`,
      level: "WARNING"
    }
  });

  logger.info("Refund processed", { paymentId: id, amount, newStatus });
  return JSON.parse(JSON.stringify(updated));
});

// ============================================
// Bulk Operations
// ============================================

export const bulkCreatePayments = resilientPaymentProcedure
  .input(BulkCreatePaymentsSchema)
  .handler(async ({ context, input }) => {
    const { clinic, db, logger, user } = context;
    const { payments, patientId: defaultPatientId } = input;

    logger.info("Bulk creating payments", { count: payments.length });

    const results = [];
    const errors = [];

    for (const payment of payments) {
      const patientId = payment.patientId || defaultPatientId;
      if (!patientId) {
        errors.push({ payment, error: "Patient ID is required" });
        continue;
      }

      try {
        // Accessing the raw handler for internal procedure calling
        // and ensuring context contains the correct clinic ID reference
        const result = await executeCreatePayment({
          context: { ...context, db, logger, user, clinic },
          input: { ...payment, patientId }
        });
        results.push(result);
      } catch (error) {
        errors.push({ payment, error: error instanceof Error ? error.message : String(error) });
      }
    }

    await db.auditLog.create({
      data: {
        clinicId: clinic?.id ?? "",
        userId: user!.id,
        action: "BULK_CREATE",
        model: "Payment",
        details: `Bulk created ${results.length} payments (${errors.length} errors)`,
        level: results.length > 0 ? "INFO" : "WARNING"
      }
    });

    logger.info("Bulk payment creation completed", {
      successful: results.length,
      failed: errors.length
    });

    return {
      successful: results.length,
      failed: errors.length,
      results: JSON.parse(JSON.stringify(results)),
      errors
    };
  });

// ============================================
// Export Operations
// ============================================

export const exportPayments = adminPaymentProcedure
  .input(
    z.object({
      startDate: z.coerce.date(),
      endDate: z.coerce.date(),
      format: z.enum(["json", "csv"]).default("json"),
      status: z.enum(["PAID", "UNPAID", "PARTIAL", "REFUNDED"]).optional()
    })
  )
  .handler(async ({ context, input }) => {
    const { clinic, db, logger } = context;
    const { startDate, endDate, format, status } = input;

    const where: Prisma.PaymentWhereInput = {
      clinicId: clinic?.id,
      isDeleted: false,
      paymentDate: { gte: startDate, lte: endDate }
    };
    if (status) where.status = status;

    const payments = await db.payment.findMany({
      where,
      include: {
        patient: { include: { user: { select: { name: true, email: true } } } },
        appointment: {
          include: {
            doctor: { include: { user: { select: { name: true } } } },
            service: true
          }
        }
      },
      orderBy: { paymentDate: "asc" }
    });

    if (format === "csv") {
      const headers = [
        "Receipt #",
        "Date",
        "Patient",
        "Doctor",
        "Service",
        "Amount",
        "Discount",
        "Total",
        "Method",
        "Status"
      ];
      const rows = payments.map(p => [
        p.receiptNumber || "",
        formatDate(p.paymentDate!, "yyyy-MM-dd"),
        p.patient?.user?.name || "N/A",
        p.appointment?.doctor?.user?.name || "N/A",
        p.appointment?.service?.serviceName || "N/A",
        toNumber(p.amount),
        toNumber(p.discount),
        toNumber(p.amountPaid),
        p.paymentMethod,
        p.status
      ]);

      const csv = [headers, ...rows].map(row => row.join(",")).join("\n");
      logger.info("Payments exported as CSV", { count: payments.length });
      return { format: "csv", data: csv };
    }

    logger.info("Payments exported as JSON", { count: payments.length });
    return { format: "json", data: JSON.parse(JSON.stringify(payments)) };
  });

// ============================================
// Helper Functions
// ============================================

async function generateReceiptNumber(db: AppDb, clinicId: string): Promise<number> {
  const lastPayment = await db.payment.findFirst({
    where: { clinicId, isDeleted: false },
    orderBy: { receiptNumber: "desc" },
    select: { receiptNumber: true }
  });

  return (lastPayment?.receiptNumber || 0) + 1;
}

async function checkPaymentAccess(
  db: AppDb,
  userId: string,
  payment: { appointmentId: string; patientId: string }
): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { patient: true, doctor: true }
  });

  if (!user) return false;

  // Admin and staff have access
  if (user.role === "admin" || user.role === "staff") return true;

  // Doctor has access to their patient payments via appointmentId
  if (user.role === "doctor" && user.doctor) {
    const appointment = await db.appointment.findUnique({
      where: { id: payment.appointmentId },
      select: { doctorId: true }
    });
    return appointment?.doctorId === user.doctor.id;
  }

  // Patient has access to their own payments
  if (user.role === "patient" && user.patient) {
    return payment.patientId === user.patient.id;
  }

  return false;
}

async function checkPatientBillingAccess(db: AppDb, userId: string, patientId: string): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    include: { patient: true, doctor: true }
  });

  if (!user) return false;

  if (user.role === "admin" || user.role === "staff") return true;
  if (user.role === "doctor" && user.doctor) return true;
  if (user.role === "patient" && user.patient) {
    return user.patient.id === patientId;
  }

  return false;
}
