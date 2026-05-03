// lib/orpc/routers/patient-router.ts
import { getPatientSummary } from "../procedures/medicalRecord.procedure";
import {
  addGuardian,
  bulkUpdatePatients,
  createPatient,
  deletePatient,
  exportPatients,
  getPatientById,
  getPatientGrowthTrends,
  getPatientStatistics,
  listPatientGuardians,
  listPatients,
  removeGuardian,
  updateGuardian,
  updatePatient
} from "../procedures/patient.procedure";

export const patientRouter = {
  // Core operations
  create: createPatient,
  list: listPatients,
  getById: getPatientById,
  update: updatePatient,
  delete: deletePatient,
  medicalSummary: getPatientSummary,

  // Statistics & analytics
  getStatistics: getPatientStatistics,
  getGrowthTrends: getPatientGrowthTrends,

  // Guardian operations
  addGuardian,
  updateGuardian,
  removeGuardian,
  listGuardians: listPatientGuardians,

  // Bulk operations
  bulkUpdate: bulkUpdatePatients,

  // Export
  export: exportPatients
};

export type PatientRouter = typeof patientRouter;
