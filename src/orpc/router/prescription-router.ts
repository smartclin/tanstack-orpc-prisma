// lib/orpc/prescription-router.ts

import {
  calculatePediatricDose,
  checkDrugInteractions,
  createDoseGuideline,
  createDrug,
  createPrescription,
  deleteDrug,
  discontinuePrescription,
  exportPrescriptions,
  getActivePrescriptions,
  getDrugById,
  getPrescriptionAnalytics,
  getPrescriptionById,
  listDoseGuidelines,
  listDrugs,
  listPrescriptions,
  updateDrug,
  updatePrescription
} from "../procedures/prescription-procedure";

export const prescriptionRouter = {
  // Prescription management
  create: createPrescription,
  update: updatePrescription,
  getById: getPrescriptionById,
  list: listPrescriptions,
  getActive: getActivePrescriptions,
  discontinue: discontinuePrescription,

  // Drug management
  createDrug,
  updateDrug,
  listDrugs,
  getDrugById: getDrugById,
  deleteDrug,

  // Dose guidelines
  createDoseGuideline,
  listDoseGuidelines,

  // Clinical tools
  calculatePediatricDose,
  checkInteractions: checkDrugInteractions,

  // Analytics & export
  getAnalytics: getPrescriptionAnalytics,
  export: exportPrescriptions
};

export type PrescriptionRouter = typeof prescriptionRouter;
