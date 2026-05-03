// lib/orpc/medical-record-router.ts

import {
  createDiagnosis,
  createMedicalRecord,
  createVitalSigns,
  deleteDiagnosis,
  deleteMedicalRecord,
  getDiagnosisById,
  getMedicalRecordAccessLogs,
  getMedicalRecordById,
  getPatientSummary,
  getVitalSignsByPatient,
  listDiagnoses,
  listMedicalRecords,
  updateDiagnosis,
  updateMedicalRecord,
  updateVitalSigns
} from "@/orpc/procedures/medicalRecord.procedure";

export const medicalRecordRouter = {
  // Medical Records
  create: createMedicalRecord,
  list: listMedicalRecords,
  find: getMedicalRecordById,
  update: updateMedicalRecord,
  delete: deleteMedicalRecord,
  getPatientSummary,
  getAccessLogs: getMedicalRecordAccessLogs,
  getById: getMedicalRecordById,
  // Vital Signs
  createVitalSigns,
  updateVitalSigns,
  getVitalSignsByPatient,

  // Diagnoses
  createDiagnosis: createDiagnosis,
  listDiagnoses,
  getDiagnosisById,
  updateDiagnosis,
  deleteDiagnosis
};

export type MedicalRecordRouter = typeof medicalRecordRouter;
