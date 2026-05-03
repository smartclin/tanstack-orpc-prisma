// ============================================================
// Pediatric Clinic Store — TanStack Store Implementation
// ============================================================

import { Store } from "@tanstack/store";

import type {
  Appointment,
  DevelopmentalCheck,
  Diagnosis,
  Doctor,
  FeedingLog,
  GrowthRecord,
  Guardian,
  Immunization,
  MedicalRecords,
  Patient,
  Payment,
  Prescription,
  Service,
  Staff,
  VitalSigns
} from "@/types/prisma";

import { toNumber } from "../utils/decimal";

// ============================================================
// TYPES
// ============================================================

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  clinicId?: string;
  image?: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  read: boolean;
  createdAt: Date;
  link?: string;
}

export interface UIState {
  sidebarOpen: boolean;
  darkMode: boolean;
  activeModal: string | null;
  modalData: Record<string, unknown> | null;
  toast: { message: string; type: string; visible: boolean } | null;
  isLoading: Record<string, boolean>;
}

export interface PaginationState {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface FilterState {
  search: string;
  status?: string;
  dateRange?: { from: Date; to: Date };
  clinicId?: string;
  doctorId?: string;
  patientId?: string;
}

// ============================================================
// CHILD/VITAL STATS
// ============================================================

export interface VitalStats {
  weight: number | null;
  height: number | null;
  headCircumference: number | null;
  bmi: number | null;
  weightForAgeZ: number | null;
  heightForAgeZ: number | null;
  bmiForAgeZ: number | null;
  temperature: number | null;
  heartRate: number | null;
  respiratoryRate: number | null;
  oxygenSaturation: number | null;
  bloodPressure: { systolic: number; diastolic: number } | null;
}

export interface GrowthChartData {
  ageMonths: number;
  weight: number;
  height: number;
  headCircumference: number;
  weightPercentile: number;
  heightPercentile: number;
  hcPercentile: number;
}

export interface ImmunizationRecord {
  id: string;
  vaccineName: string;
  doseNumber: string;
  dateGiven: Date;
  nextDueDate: Date;
  administeredBy: string;
  notes?: string;
  isOverdue: boolean;
}

// ============================================================
// INITIAL STATES
// ============================================================

export const initialUIState: UIState = {
  sidebarOpen: true,
  darkMode: localStorage.getItem("darkMode") === "true",
  activeModal: null,
  modalData: null,
  toast: null,
  isLoading: {}
};

// Main data stores
export const uiStore = new Store<UIState>(initialUIState);

// Patients
export const patientsStore = new Store<Patient[]>([]);
export const selectedPatientStore = new Store<Patient | null>(null);
export const patientsPaginationStore = new Store<PaginationState>({
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0
});
export const patientsFiltersStore = new Store<FilterState>({
  search: "",
  status: "ACTIVE",
  clinicId: undefined
});

// Doctors
export const doctorsStore = new Store<Doctor[]>([]);
export const selectedDoctorStore = new Store<Doctor | null>(null);
export const doctorsPaginationStore = new Store<PaginationState>({
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0
});
export const doctorsFiltersStore = new Store<FilterState>({
  search: "",
  status: "ACTIVE",
  clinicId: undefined
});

// Appointments
export const appointmentsStore = new Store<Appointment[]>([]);
export const selectedAppointmentStore = new Store<Appointment | null>(null);
export const appointmentsPaginationStore = new Store<PaginationState>({
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0
});
export const appointmentsFiltersStore = new Store<FilterState>({
  search: "",
  status: "SCHEDULED",
  dateRange: undefined
});

// Medical Records
export const medicalRecordsStore = new Store<MedicalRecords[]>([]);
export const selectedMedicalRecordStore = new Store<MedicalRecords | null>(null);
export const medicalRecordsPaginationStore = new Store<PaginationState>({
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0
});

// Diagnoses
export const diagnosesStore = new Store<Diagnosis[]>([]);
export const selectedDiagnosisStore = new Store<Diagnosis | null>(null);
export const diagnosesPaginationStore = new Store<PaginationState>({
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0
});

// Vital Signs
export const vitalSignsStore = new Store<VitalSigns[]>([]);
export const selectedVitalSignStore = new Store<VitalSigns | null>(null);
export const vitalSignsPaginationStore = new Store<PaginationState>({
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0
});

// Growth Records
export const growthRecordsStore = new Store<GrowthRecord[]>([]);
export const selectedGrowthRecordStore = new Store<GrowthRecord | null>(null);
export const growthChartDataStore = new Store<GrowthChartData[]>([]);

// Immunizations
export const immunizationsStore = new Store<Immunization[]>([]);
export const immunizationScheduleStore = new Store<ImmunizationRecord[]>([]);
export const selectedImmunizationStore = new Store<Immunization | null>(null);

// Prescriptions
export const prescriptionsStore = new Store<Prescription[]>([]);
export const selectedPrescriptionStore = new Store<Prescription | null>(null);

// Payments
export const paymentsStore = new Store<Payment[]>([]);
export const selectedPaymentStore = new Store<Payment | null>(null);

// Staff
export const staffStore = new Store<Staff[]>([]);
export const selectedStaffStore = new Store<Staff | null>(null);

// Services
export const servicesStore = new Store<Service[]>([]);
export const selectedServiceStore = new Store<Service | null>(null);

// Guardians
export const guardiansStore = new Store<Guardian[]>([]);

// Feeding Logs
export const feedingLogsStore = new Store<FeedingLog[]>([]);

// Developmental Checks
export const developmentalChecksStore = new Store<DevelopmentalCheck[]>([]);

// Notifications
export const notificationsStore = new Store<Notification[]>([]);
export const unreadCountStore = new Store<number>(0);

// Derived stores for dashboard
export const upcomingAppointmentsCountStore = new Store<number>(0);
export const todaysAppointmentsCountStore = new Store<number>(0);
export const overdueImmunizationsCountStore = new Store<number>(0);
export const pendingGrowthChecksCountStore = new Store<number>(0);
export const monthlyRevenueStore = new Store<number>(0);
export const activePatientsCountStore = new Store<number>(0);
export const totalPatientsCountStore = new Store<number>(0);

// Selected patient derived data
export const selectedPatientVitalStatsStore = new Store<VitalStats>({
  weight: null,
  height: null,
  headCircumference: null,
  bmi: null,
  weightForAgeZ: null,
  heightForAgeZ: null,
  bmiForAgeZ: null,
  temperature: null,
  heartRate: null,
  respiratoryRate: null,
  oxygenSaturation: null,
  bloodPressure: null
});

export const selectedPatientImmunizationsStore = new Store<ImmunizationRecord[]>([]);
export const selectedPatientUpcomingAppointmentsStore = new Store<Appointment[]>([]);
export const selectedPatientRecentDiagnosesStore = new Store<Diagnosis[]>([]);
export const selectedPatientGrowthHistoryStore = new Store<GrowthChartData[]>([]);

// Derived patient full name
export const selectedPatientFullNameStore = new Store<string>("");

// ============================================================
// SUBSCRIPTIONS & DERIVED STATE
// ============================================================

// Update selected patient full name when patient changes
selectedPatientStore.subscribe(() => {
  const patient = selectedPatientStore.state;
  if (patient) {
    selectedPatientFullNameStore.setState(() => `${patient.firstName} ${patient.lastName}`);
  } else {
    selectedPatientFullNameStore.setState(() => "");
  }
});

// Update unread count when notifications change
notificationsStore.subscribe(() => {
  const unread = notificationsStore.state.filter(n => !n.read).length;
  unreadCountStore.setState(() => unread);
});

// Update dark mode in localStorage
uiStore.subscribe(() => {
  const { darkMode } = uiStore.state;
  localStorage.setItem("darkMode", String(darkMode));
  if (darkMode) {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
});

// Derived stats for selected patient when vital signs change
vitalSignsStore.subscribe(() => {
  const patient = selectedPatientStore.state;
  if (!patient) return;

  const patientVitals = vitalSignsStore.state
    .filter(v => v.patientId === patient.id)
    .sort((a, b) => new Date(b.recordedAt || 0).getTime() - new Date(a.recordedAt || 0).getTime());

  const latestVitals = patientVitals[0];

  if (latestVitals) {
    selectedPatientVitalStatsStore.setState(() => ({
      weight: null, // Weight comes from growth record
      height: null,
      headCircumference: null,
      bmi: null,
      weightForAgeZ: null,
      heightForAgeZ: null,
      bmiForAgeZ: null,
      temperature: latestVitals.bodyTemperature || null,
      heartRate: latestVitals.heartRate || null,
      respiratoryRate: latestVitals.respiratoryRate || null,
      oxygenSaturation: latestVitals.oxygenSaturation || null,
      bloodPressure:
        latestVitals.systolic && latestVitals.diastolic
          ? { systolic: latestVitals.systolic, diastolic: latestVitals.diastolic }
          : null
    }));
  }
});

// Growth chart data for selected patient
growthRecordsStore.subscribe(() => {
  const patient = selectedPatientStore.state;
  if (!patient) return;

  const patientGrowthRecords = growthRecordsStore.state
    .filter(g => g.patientId === patient.id)
    .sort((a, b) => (a.ageMonths || 0) - (b.ageMonths || 0));

  const chartData: GrowthChartData[] = patientGrowthRecords.map(record => ({
    ageMonths: record.ageMonths || 0,
    weight: record.weight || 0,
    height: record.height || 0,
    headCircumference: Number(record.headCircumference) || 0,
    weightPercentile: calculatePercentileFromZ(toNumber(record.weightForAgeZ)),
    heightPercentile: calculatePercentileFromZ(toNumber(record.heightForAgeZ)),
    hcPercentile: calculatePercentileFromZ(toNumber(record.hcForAgeZ))
  }));

  selectedPatientGrowthHistoryStore.setState(() => chartData);
  growthChartDataStore.setState(() => chartData);
});

// Helper function to convert Z-score to percentile
function calculatePercentileFromZ(zScore: number | null): number {
  if (zScore === null) return 50;
  // Standard normal CDF approximation
  const t = 1 / (1 + 0.2316419 * Math.abs(zScore));
  const d = 0.3989423 * Math.exp((-zScore * zScore) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  const percentile = zScore > 0 ? 1 - p : p;
  return Math.round(percentile * 100);
}
