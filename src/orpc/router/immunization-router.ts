// lib/orpc/immunization-router.ts

import {
  bulkRecordImmunization,
  createVaccineSchedule,
  deleteImmunization,
  deleteVaccineSchedule,
  exportImmunizationData,
  getClinicImmunizationCoverage,
  getImmunizationById,
  getImmunizationDueReport,
  getImmunizationSchedule,
  getImmunizationStatistics,
  listPatientImmunizations,
  listVaccineSchedules,
  listVaccines,
  recordImmunization,
  updateImmunization,
  updateVaccineSchedule
} from "../procedures/immunization-procedures";

export const immunizationRouter = {
  // Core immunization operations
  record: recordImmunization,
  update: updateImmunization,
  delete: deleteImmunization,
  getById: getImmunizationById,

  // Patient immunization view
  listPatient: listPatientImmunizations,
  getSchedule: getImmunizationSchedule,

  // Vaccine schedule management
  listVaccineSchedules: listVaccineSchedules,
  listVaccines: listVaccines,
  createVaccineSchedule: createVaccineSchedule,
  updateVaccineSchedule: updateVaccineSchedule,
  deleteVaccineSchedule: deleteVaccineSchedule,

  // Clinic-wide analytics (admin)
  getClinicCoverage: getClinicImmunizationCoverage,
  getDueReport: getImmunizationDueReport,
  getStatistics: getImmunizationStatistics,

  // Bulk operations & export
  bulkRecord: bulkRecordImmunization,
  export: exportImmunizationData
};

export type ImmunizationRouter = typeof immunizationRouter;
