// lib/orpc/payment-router.ts

import {
  bulkCreatePayments,
  createPayment,
  deletePayment,
  exportPayments,
  getPatientBillingHistory,
  getPaymentById,
  getPaymentStatistics,
  getRevenueReport,
  getUnpaidInvoices,
  listPayments,
  refundPayment,
  updatePaymentStatus
} from "../procedures/payment.procedure";

export const paymentRouter = {
  // Core operations
  create: createPayment,
  list: listPayments,
  getById: getPaymentById,
  updateStatus: updatePaymentStatus,
  delete: deletePayment,

  // Patient billing
  getPatientHistory: getPatientBillingHistory,

  // Refunds
  refund: refundPayment,

  // Analytics & reports
  getStatistics: getPaymentStatistics,
  getRevenueReport: getRevenueReport,
  getUnpaidInvoices: getUnpaidInvoices,

  // Bulk operations & export
  bulkCreate: bulkCreatePayments,
  export: exportPayments
};

export type PaymentRouter = typeof paymentRouter;
