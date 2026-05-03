import {
  getDashboardStats,
  getDoctorPerformance,
  getPatientDemographics,
  getRecentAppointments,
  getRevenueOverview
} from "../procedures/dashboard-procedures";

export const dashboardRouter = {
  // Main dashboard
  getStats: getDashboardStats,

  // Specialized views
  getRecentAppointments,
  getRevenueOverview,
  getPatientDemographics,
  getDoctorPerformance
};

export type DashboardRouter = typeof dashboardRouter;
