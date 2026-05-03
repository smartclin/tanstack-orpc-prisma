import {
  bulkImportGrowthRecords,
  calculateZScore,
  checkGrowthAlerts,
  compareGrowth,
  deleteGrowthRecord,
  exportGrowthData,
  getClinicGrowthPercentiles,
  getGrowthChart,
  getGrowthRecordById,
  getGrowthStatistics,
  getLatestGrowth,
  getWHOGrowthStandards,
  listGrowthRecords,
  recordGrowth,
  updateGrowthRecord
} from "../procedures/growth-procedures";

export const growthRouter = {
  // Core operations
  record: recordGrowth,
  getChart: getGrowthChart,

  // Record management
  list: listGrowthRecords,
  getById: getGrowthRecordById,
  update: updateGrowthRecord,
  delete: deleteGrowthRecord,
  getLatest: getLatestGrowth,

  // Analytics & statistics
  getStatistics: getGrowthStatistics,
  checkAlerts: checkGrowthAlerts,
  compare: compareGrowth,

  // WHO Standards & Z-Scores
  getWHOStandards: getWHOGrowthStandards,
  calculateZScore,

  // Bulk operations & export
  bulkImport: bulkImportGrowthRecords,
  export: exportGrowthData,

  // Clinic-wide analytics
  getClinicPercentiles: getClinicGrowthPercentiles
};

export type GrowthRouter = typeof growthRouter;
