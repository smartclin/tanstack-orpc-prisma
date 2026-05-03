// lib/orpc/vital-signs-router.ts

import {
  createDiagnosis,
  deleteDiagnosis,
  getDiagnosisById,
  listDiagnoses,
  updateDiagnosis
} from "../procedures/medicalRecord.procedure";
import {
  createMeasurement,
  createVitalSigns,
  deleteMeasurement,
  deleteVitalSigns,
  getDiagnosisStatistics,
  getGrowthChartData,
  getLatestVitalSigns,
  getMeasurementById,
  getPatientHistory,
  getVitalSignsById,
  getVitalSignsTrend,
  listMeasurementsByPatient,
  listVitalSignsByPatient,
  updateMeasurement,
  updateVitalSigns
} from "../procedures/vital-signs-procedure";

export const vitalSignsRouter = {
  // Core operations
  create: createVitalSigns,
  update: updateVitalSigns,
  getById: getVitalSignsById,
  listByPatient: listVitalSignsByPatient,
  getLatest: getLatestVitalSigns,
  delete: deleteVitalSigns,
  getHistory: getPatientHistory,
  // Analytics & trends
  getTrend: getVitalSignsTrend
};

export type VitalSignsRouter = typeof vitalSignsRouter;

export const diagnosisRouter = {
  // Core operations
  create: createDiagnosis,
  update: updateDiagnosis,
  getById: getDiagnosisById,
  list: listDiagnoses,
  delete: deleteDiagnosis,

  // Analytics
  getStatistics: getDiagnosisStatistics
};

export type DiagnosisRouter = typeof diagnosisRouter;

export const measurementRouter = {
  // Core operations
  create: createMeasurement,
  update: updateMeasurement,
  getById: getMeasurementById,
  listByPatient: listMeasurementsByPatient,
  delete: deleteMeasurement,

  // Growth tracking
  getGrowthChart: getGrowthChartData
};

export type MeasurementRouter = typeof measurementRouter;
