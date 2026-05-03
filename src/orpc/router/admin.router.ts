// lib/orpc/admin-router.ts
import { o } from "../init";
import {
  bulkDeletePatients,
  bulkUpdatePatientStatus,
  cleanupOldData,
  exportClinicData,
  getClinicAnalytics,
  getRateLimits,
  getSystemHealth,
  getSystemSettings,
  listAllUsersWithRoles,
  resetRateLimits,
  updateSystemSettings,
  updateUserRoleAdmin
} from "../procedures/admin.procedure";
export const adminRouter = o.router({
  // Bulk operations
  bulkDeletePatients: bulkDeletePatients,
  bulkUpdatePatientStatus: bulkUpdatePatientStatus,

  // System maintenance
  getSystemHealth: getSystemHealth,
  getSystemSettings: getSystemSettings,
  updateSystemSettings: updateSystemSettings,

  // Data operations
  exportClinicData: exportClinicData,
  cleanupOldData: cleanupOldData,

  // User management
  listUsers: listAllUsersWithRoles,
  updateUserRoleAdmin: updateUserRoleAdmin,

  // Analytics
  getClinicAnalytics: getClinicAnalytics,

  // Rate limiting
  getRateLimits: getRateLimits,
  resetRateLimits: resetRateLimits
});

export type AdminRouter = typeof adminRouter;
