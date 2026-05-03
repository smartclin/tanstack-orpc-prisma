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
import { authStore, initialAuthState } from "./auth.store";
import {
  activePatientsCountStore,
  appointmentsFiltersStore,
  appointmentsPaginationStore,
  appointmentsStore,
  developmentalChecksStore,
  diagnosesPaginationStore,
  diagnosesStore,
  doctorsPaginationStore,
  doctorsStore,
  feedingLogsStore,
  type FilterState,
  growthRecordsStore,
  guardiansStore,
  type ImmunizationRecord,
  immunizationsStore,
  initialUIState,
  medicalRecordsPaginationStore,
  medicalRecordsStore,
  monthlyRevenueStore,
  type Notification,
  notificationsStore,
  overdueImmunizationsCountStore,
  type PaginationState,
  patientsFiltersStore,
  patientsPaginationStore,
  patientsStore,
  paymentsStore,
  pendingGrowthChecksCountStore,
  prescriptionsStore,
  selectedAppointmentStore,
  selectedDiagnosisStore,
  selectedDoctorStore,
  selectedImmunizationStore,
  selectedMedicalRecordStore,
  selectedPatientImmunizationsStore,
  selectedPatientRecentDiagnosesStore,
  selectedPatientStore,
  selectedPatientUpcomingAppointmentsStore,
  selectedPaymentStore,
  selectedPrescriptionStore,
  selectedServiceStore,
  selectedStaffStore,
  selectedVitalSignStore,
  servicesStore,
  staffStore,
  todaysAppointmentsCountStore,
  totalPatientsCountStore,
  uiStore,
  upcomingAppointmentsCountStore,
  vitalSignsPaginationStore,
  vitalSignsStore
} from "./clinic-store";

// UI Actions
export const uiActions = {
  toggleSidebar: () => {
    uiStore.setState(state => ({ ...state, sidebarOpen: !state.sidebarOpen }));
  },
  setSidebarOpen: (open: boolean) => {
    uiStore.setState(state => ({ ...state, sidebarOpen: open }));
  },
  toggleDarkMode: () => {
    uiStore.setState(state => ({ ...state, darkMode: !state.darkMode }));
  },
  setDarkMode: (darkMode: boolean) => {
    uiStore.setState(state => ({ ...state, darkMode }));
  },
  openModal: (modalName: string, data: Record<string, unknown>) => {
    uiStore.setState(state => ({ ...state, activeModal: modalName, modalData: data }));
  },
  closeModal: () => {
    uiStore.setState(state => ({ ...state, activeModal: null, modalData: null }));
  },
  showToast: (message: string, type = "info") => {
    uiStore.setState(state => ({ ...state, toast: { message, type, visible: true } }));
    setTimeout(() => {
      uiStore.setState(state => ({ ...state, toast: null }));
    }, 3000);
  },
  hideToast: () => {
    uiStore.setState(state => ({ ...state, toast: null }));
  },
  setLoading: (key: string, isLoading: boolean) => {
    uiStore.setState(state => ({
      ...state,
      isLoading: { ...state.isLoading, [key]: isLoading }
    }));
  },
  isLoading: (key: string): boolean => {
    return uiStore.state.isLoading[key] || false;
  }
};

// Patient Actions
export const patientActions = {
  setPatients: (patients: Patient[]) => {
    patientsStore.setState(() => patients);
  },
  addPatient: (patient: Patient) => {
    patientsStore.setState(state => [patient, ...state]);
  },
  updatePatient: (id: string, updates: Partial<Patient>) => {
    patientsStore.setState(state => state.map(p => (p.id === id ? { ...p, ...updates } : p)));
    if (selectedPatientStore.state?.id === id) {
      selectedPatientStore.setState(state => (state ? { ...state, ...updates } : null));
    }
  },
  deletePatient: (id: string) => {
    patientsStore.setState(state => state.filter(p => p.id !== id));
    if (selectedPatientStore.state?.id === id) {
      selectedPatientStore.setState(() => null);
    }
  },
  setSelectedPatient: (patient: Patient | null) => {
    selectedPatientStore.setState(() => patient);
  },
  setPagination: (pagination: PaginationState) => {
    patientsPaginationStore.setState(() => pagination);
  },
  setFilters: (filters: Partial<FilterState>) => {
    patientsFiltersStore.setState(state => ({ ...state, ...filters, page: 1 }));
  },
  clearFilters: () => {
    patientsFiltersStore.setState(() => ({ search: "", status: "ACTIVE", clinicId: undefined }));
  }
};

// Doctor Actions
export const doctorActions = {
  setDoctors: (doctors: Doctor[]) => {
    doctorsStore.setState(() => doctors);
  },
  addDoctor: (doctor: Doctor) => {
    doctorsStore.setState(state => [doctor, ...state]);
  },
  updateDoctor: (id: string, updates: Partial<Doctor>) => {
    doctorsStore.setState(state => state.map(d => (d.id === id ? { ...d, ...updates } : d)));
    if (selectedDoctorStore.state?.id === id) {
      selectedDoctorStore.setState(state => (state ? { ...state, ...updates } : null));
    }
  },
  deleteDoctor: (id: string) => {
    doctorsStore.setState(state => state.filter(d => d.id !== id));
    if (selectedDoctorStore.state?.id === id) {
      selectedDoctorStore.setState(() => null);
    }
  },
  setSelectedDoctor: (doctor: Doctor | null) => {
    selectedDoctorStore.setState(() => doctor);
  },
  setPagination: (pagination: PaginationState) => {
    doctorsPaginationStore.setState(() => pagination);
  }
};

// Appointment Actions
export const appointmentActions = {
  setAppointments: (appointments: Appointment[]) => {
    appointmentsStore.setState(() => appointments);
  },
  addAppointment: (appointment: Appointment) => {
    appointmentsStore.setState(state => [appointment, ...state]);
    // Update counts
    updateAppointmentCounts();
  },
  updateAppointment: (id: string, updates: Partial<Appointment>) => {
    appointmentsStore.setState(state => state.map(a => (a.id === id ? { ...a, ...updates } : a)));
    if (selectedAppointmentStore.state?.id === id) {
      selectedAppointmentStore.setState(state => (state ? { ...state, ...updates } : null));
    }
    updateAppointmentCounts();
  },
  deleteAppointment: (id: string) => {
    appointmentsStore.setState(state => state.filter(a => a.id !== id));
    if (selectedAppointmentStore.state?.id === id) {
      selectedAppointmentStore.setState(() => null);
    }
    updateAppointmentCounts();
  },
  setSelectedAppointment: (appointment: Appointment | null) => {
    selectedAppointmentStore.setState(() => appointment);
  },
  setPagination: (pagination: PaginationState) => {
    appointmentsPaginationStore.setState(() => pagination);
  },
  setFilters: (filters: Partial<FilterState>) => {
    appointmentsFiltersStore.setState(state => ({ ...state, ...filters, page: 1 }));
  }
};

// Helper to update appointment counts
function updateAppointmentCounts() {
  const appointments = appointmentsStore.state;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const todaysCount = appointments.filter(a => {
    const aptDate = new Date(a.appointmentDate);
    aptDate.setHours(0, 0, 0, 0);
    return aptDate.getTime() === today.getTime();
  }).length;

  const upcomingCount = appointments.filter(a => {
    const aptDate = new Date(a.appointmentDate);
    return aptDate > new Date() && (a.status === "SCHEDULED" || a.status === "PENDING");
  }).length;

  todaysAppointmentsCountStore.setState(() => todaysCount);
  upcomingAppointmentsCountStore.setState(() => upcomingCount);
}

// Medical Record Actions
export const medicalRecordActions = {
  setMedicalRecords: (records: MedicalRecords[]) => {
    medicalRecordsStore.setState(() => records);
  },
  addMedicalRecord: (record: MedicalRecords) => {
    medicalRecordsStore.setState(state => [record, ...state]);
  },
  updateMedicalRecord: (id: string, updates: Partial<MedicalRecords>) => {
    medicalRecordsStore.setState(state => state.map(r => (r.id === id ? { ...r, ...updates } : r)));
    if (selectedMedicalRecordStore.state?.id === id) {
      selectedMedicalRecordStore.setState(state => (state ? { ...state, ...updates } : null));
    }
  },
  deleteMedicalRecord: (id: string) => {
    medicalRecordsStore.setState(state => state.filter(r => r.id !== id));
    if (selectedMedicalRecordStore.state?.id === id) {
      selectedMedicalRecordStore.setState(() => null);
    }
  },
  setSelectedMedicalRecord: (record: MedicalRecords | null) => {
    selectedMedicalRecordStore.setState(() => record);
  },
  setPagination: (pagination: PaginationState) => {
    medicalRecordsPaginationStore.setState(() => pagination);
  }
};

// Diagnosis Actions
export const diagnosisActions = {
  setDiagnoses: (diagnoses: Diagnosis[]) => {
    diagnosesStore.setState(() => diagnoses);
    updateRecentDiagnosesForSelectedPatient();
  },
  addDiagnosis: (diagnosis: Diagnosis) => {
    diagnosesStore.setState(state => [diagnosis, ...state]);
    updateRecentDiagnosesForSelectedPatient();
  },
  updateDiagnosis: (id: string, updates: Partial<Diagnosis>) => {
    diagnosesStore.setState(state => state.map(d => (d.id === id ? { ...d, ...updates } : d)));
    if (selectedDiagnosisStore.state?.id === id) {
      selectedDiagnosisStore.setState(state => (state ? { ...state, ...updates } : null));
    }
    updateRecentDiagnosesForSelectedPatient();
  },
  deleteDiagnosis: (id: string) => {
    diagnosesStore.setState(state => state.filter(d => d.id !== id));
    if (selectedDiagnosisStore.state?.id === id) {
      selectedDiagnosisStore.setState(() => null);
    }
    updateRecentDiagnosesForSelectedPatient();
  },
  setSelectedDiagnosis: (diagnosis: Diagnosis | null) => {
    selectedDiagnosisStore.setState(() => diagnosis);
  },
  setPagination: (pagination: PaginationState) => {
    diagnosesPaginationStore.setState(() => pagination);
  }
};

function updateRecentDiagnosesForSelectedPatient() {
  const patient = selectedPatientStore.state;
  if (!patient) return;

  const recentDiagnoses = diagnosesStore.state
    .filter(d => d.patientId === patient.id)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5);

  selectedPatientRecentDiagnosesStore.setState(() => recentDiagnoses);
}

// Vital Sign Actions
export const vitalSignActions = {
  setVitalSigns: (vitals: VitalSigns[]) => {
    vitalSignsStore.setState(() => vitals);
  },
  addVitalSign: (vital: VitalSigns) => {
    vitalSignsStore.setState(state => [vital, ...state]);
  },
  updateVitalSign: (id: string, updates: Partial<VitalSigns>) => {
    vitalSignsStore.setState(state => state.map(v => (v.id === id ? { ...v, ...updates } : v)));
    if (selectedVitalSignStore.state?.id === id) {
      selectedVitalSignStore.setState(state => (state ? { ...state, ...updates } : null));
    }
  },
  deleteVitalSign: (id: string) => {
    vitalSignsStore.setState(state => state.filter(v => v.id !== id));
    if (selectedVitalSignStore.state?.id === id) {
      selectedVitalSignStore.setState(() => null);
    }
  },
  setSelectedVitalSign: (vital: VitalSigns | null) => {
    selectedVitalSignStore.setState(() => vital);
  },
  setPagination: (pagination: PaginationState) => {
    vitalSignsPaginationStore.setState(() => pagination);
  }
};

// Growth Record Actions
export const growthRecordActions = {
  setGrowthRecords: (records: GrowthRecord[]) => {
    growthRecordsStore.setState(() => records);
  },
  addGrowthRecord: (record: GrowthRecord) => {
    growthRecordsStore.setState(state => [...state, record]);
  },
  updateGrowthRecord: (id: string, updates: Partial<GrowthRecord>) => {
    growthRecordsStore.setState(state => state.map(g => (g.id === id ? { ...g, ...updates } : g)));
  },
  deleteGrowthRecord: (id: string) => {
    growthRecordsStore.setState(state => state.filter(g => g.id !== id));
  }
};

// Immunization Actions
export const immunizationActions = {
  setImmunizations: (immunizations: Immunization[]) => {
    immunizationsStore.setState(() => immunizations);
    updateImmunizationSchedule();
  },
  addImmunization: (immunization: Immunization) => {
    immunizationsStore.setState(state => [...state, immunization]);
    updateImmunizationSchedule();
  },
  updateImmunization: (id: string, updates: Partial<Immunization>) => {
    immunizationsStore.setState(state => state.map(i => (i.id === id ? { ...i, ...updates } : i)));
    updateImmunizationSchedule();
  },
  deleteImmunization: (id: string) => {
    immunizationsStore.setState(state => state.filter(i => i.id !== id));
    updateImmunizationSchedule();
  },
  setSelectedImmunization: (immunization: Immunization | null) => {
    selectedImmunizationStore.setState(() => immunization);
  }
};

function updateImmunizationSchedule() {
  const patient = selectedPatientStore.state;
  if (!patient) return;

  const patientImmunizations = immunizationsStore.state.filter(i => i.patientId === patient.id);

  // Calculate overdue status
  const today = new Date();
  const schedule: ImmunizationRecord[] = patientImmunizations.map(imm => {
    const dateGiven = new Date(imm.date);
    const nextDueDate = new Date(dateGiven);
    nextDueDate.setMonth(
      nextDueDate.getMonth() +
        (imm.vaccine.includes("HEPATITIS")
          ? 1
          : imm.vaccine.includes("DPT")
            ? 2
            : imm.vaccine.includes("MEASLES")
              ? 6
              : 3)
    );

    return {
      id: imm.id || crypto.randomUUID(),
      vaccineName: imm.vaccine,
      doseNumber: imm.dose || "1",
      dateGiven,
      nextDueDate,
      administeredBy: imm.administeredByStaffId || "Unknown",
      notes: imm.notes || undefined,
      isOverdue: nextDueDate < today
    };
  });

  selectedPatientImmunizationsStore.setState(() => schedule);

  // Update overdue count
  const overdueCount = schedule.filter(s => s.isOverdue).length;
  overdueImmunizationsCountStore.setState(() => overdueCount);
}

// Prescription Actions
export const prescriptionActions = {
  setPrescriptions: (prescriptions: Prescription[]) => {
    prescriptionsStore.setState(() => prescriptions);
  },
  addPrescription: (prescription: Prescription) => {
    prescriptionsStore.setState(state => [prescription, ...state]);
  },
  updatePrescription: (id: string, updates: Partial<Prescription>) => {
    prescriptionsStore.setState(state => state.map(p => (p.id === id ? { ...p, ...updates } : p)));
    if (selectedPrescriptionStore.state?.id === id) {
      selectedPrescriptionStore.setState(state => (state ? { ...state, ...updates } : null));
    }
  },
  deletePrescription: (id: string) => {
    prescriptionsStore.setState(state => state.filter(p => p.id !== id));
    if (selectedPrescriptionStore.state?.id === id) {
      selectedPrescriptionStore.setState(() => null);
    }
  },
  setSelectedPrescription: (prescription: Prescription | null) => {
    selectedPrescriptionStore.setState(() => prescription);
  }
};

// Payment Actions
export const paymentActions = {
  setPayments: (payments: Payment[]) => {
    paymentsStore.setState(() => payments);
    updateMonthlyRevenue();
  },
  addPayment: (payment: Payment) => {
    paymentsStore.setState(state => [payment, ...state]);
    updateMonthlyRevenue();
  },
  updatePayment: (id: string, updates: Partial<Payment>) => {
    paymentsStore.setState(state => state.map(p => (p.id === id ? { ...p, ...updates } : p)));
    if (selectedPaymentStore.state?.id === id) {
      selectedPaymentStore.setState(state => (state ? { ...state, ...updates } : null));
    }
    updateMonthlyRevenue();
  },
  deletePayment: (id: string) => {
    paymentsStore.setState(state => state.filter(p => p.id !== id));
    if (selectedPaymentStore.state?.id === id) {
      selectedPaymentStore.setState(() => null);
    }
    updateMonthlyRevenue();
  },
  setSelectedPayment: (payment: Payment | null) => {
    selectedPaymentStore.setState(() => payment);
  }
};

function updateMonthlyRevenue() {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const monthlyTotal = paymentsStore.state
    .filter(p => {
      const paymentDate = p.paymentDate ? new Date(p.paymentDate) : null;
      return (
        paymentDate &&
        paymentDate.getMonth() === currentMonth &&
        paymentDate.getFullYear() === currentYear &&
        p.status === "PAID"
      );
    })
    .reduce((sum, p) => sum + (toNumber(p.totalAmount) || 0), 0);

  monthlyRevenueStore.setState(() => monthlyTotal);
}

// Staff Actions
export const staffActions = {
  setStaff: (staff: Staff[]) => {
    staffStore.setState(() => staff);
  },
  addStaff: (staff: Staff) => {
    staffStore.setState(state => [staff, ...state]);
  },
  updateStaff: (id: string, updates: Partial<Staff>) => {
    staffStore.setState(state => state.map(s => (s.id === id ? { ...s, ...updates } : s)));
    if (selectedStaffStore.state?.id === id) {
      selectedStaffStore.setState(state => (state ? { ...state, ...updates } : null));
    }
  },
  deleteStaff: (id: string) => {
    staffStore.setState(state => state.filter(s => s.id !== id));
    if (selectedStaffStore.state?.id === id) {
      selectedStaffStore.setState(() => null);
    }
  },
  setSelectedStaff: (staff: Staff | null) => {
    selectedStaffStore.setState(() => staff);
  }
};

// Service Actions
export const serviceActions = {
  setServices: (services: Service[]) => {
    servicesStore.setState(() => services);
  },
  addService: (service: Service) => {
    servicesStore.setState(state => [service, ...state]);
  },
  updateService: (id: string, updates: Partial<Service>) => {
    servicesStore.setState(state => state.map(s => (s.id === id ? { ...s, ...updates } : s)));
    if (selectedServiceStore.state?.id === id) {
      selectedServiceStore.setState(state => (state ? { ...state, ...updates } : null));
    }
  },
  deleteService: (id: string) => {
    servicesStore.setState(state => state.filter(s => s.id !== id));
    if (selectedServiceStore.state?.id === id) {
      selectedServiceStore.setState(() => null);
    }
  },
  setSelectedService: (service: Service | null) => {
    selectedServiceStore.setState(() => service);
  }
};

// Guardian Actions
export const guardianActions = {
  setGuardians: (guardians: Guardian[]) => {
    guardiansStore.setState(() => guardians);
  },
  addGuardian: (guardian: Guardian) => {
    guardiansStore.setState(state => [...state, guardian]);
  },
  updateGuardian: (id: string, updates: Partial<Guardian>) => {
    guardiansStore.setState(state => state.map(g => (g.id === id ? { ...g, ...updates } : g)));
  },
  deleteGuardian: (id: string) => {
    guardiansStore.setState(state => state.filter(g => g.id !== id));
  }
};

// Feeding Log Actions
export const feedingLogActions = {
  setFeedingLogs: (logs: FeedingLog[]) => {
    feedingLogsStore.setState(() => logs);
  },
  addFeedingLog: (log: FeedingLog) => {
    feedingLogsStore.setState(state => [log, ...state]);
  },
  updateFeedingLog: (id: string, updates: Partial<FeedingLog>) => {
    feedingLogsStore.setState(state => state.map(l => (l.id === id ? { ...l, ...updates } : l)));
  },
  deleteFeedingLog: (id: string) => {
    feedingLogsStore.setState(state => state.filter(l => l.id !== id));
  }
};

// Developmental Check Actions
export const developmentalCheckActions = {
  setDevelopmentalChecks: (checks: DevelopmentalCheck[]) => {
    developmentalChecksStore.setState(() => checks);
  },
  addDevelopmentalCheck: (check: DevelopmentalCheck) => {
    developmentalChecksStore.setState(state => [check, ...state]);
  },
  updateDevelopmentalCheck: (id: number, updates: Partial<DevelopmentalCheck>) => {
    developmentalChecksStore.setState(state => state.map(c => (c.id === id ? { ...c, ...updates } : c)));
  },
  deleteDevelopmentalCheck: (id: number) => {
    developmentalChecksStore.setState(state => state.filter(c => c.id !== id));
  }
};

// Notification Actions
export const notificationActions = {
  addNotification: (notification: Omit<Notification, "id" | "read" | "createdAt">) => {
    const newNotification: Notification = {
      ...notification,
      id: crypto.randomUUID(),
      read: false,
      createdAt: new Date()
    };
    notificationsStore.setState(state => [newNotification, ...state]);
  },
  markAsRead: (id: string) => {
    notificationsStore.setState(state => state.map(n => (n.id === id ? { ...n, read: true } : n)));
  },
  markAllAsRead: () => {
    notificationsStore.setState(state => state.map(n => ({ ...n, read: true })));
  },
  deleteNotification: (id: string) => {
    notificationsStore.setState(state => state.filter(n => n.id !== id));
  },
  clearAll: () => {
    notificationsStore.setState(() => []);
  }
};

// Dashboard Actions
export const dashboardActions = {
  updateDashboardStats: () => {
    const patients = patientsStore.state;
    const activeCount = patients.filter(p => p.isActive && !p.isDeleted).length;
    const totalCount = patients.filter(p => !p.isDeleted).length;

    activePatientsCountStore.setState(() => activeCount);
    totalPatientsCountStore.setState(() => totalCount);

    // Check pending growth checks (no growth record in last 3 months)
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const pendingGrowthChecks = patients.filter(p => {
      const patientGrowthRecords = growthRecordsStore.state.filter(g => g.patientId === p.id);
      const lastRecord = patientGrowthRecords.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      )[0];
      return !lastRecord || new Date(lastRecord.updatedAt) < threeMonthsAgo;
    }).length;

    pendingGrowthChecksCountStore.setState(() => pendingGrowthChecks);
  }
};

// ============================================================
// RESET ALL STORES
// ============================================================

export const resetAllStores = () => {
  authStore.setState(() => initialAuthState);
  uiStore.setState(() => initialUIState);
  patientsStore.setState(() => []);
  selectedPatientStore.setState(() => null);
  doctorsStore.setState(() => []);
  selectedDoctorStore.setState(() => null);
  appointmentsStore.setState(() => []);
  selectedAppointmentStore.setState(() => null);
  medicalRecordsStore.setState(() => []);
  selectedMedicalRecordStore.setState(() => null);
  diagnosesStore.setState(() => []);
  selectedDiagnosisStore.setState(() => null);
  vitalSignsStore.setState(() => []);
  selectedVitalSignStore.setState(() => null);
  growthRecordsStore.setState(() => []);
  immunizationsStore.setState(() => []);
  prescriptionsStore.setState(() => []);
  selectedPrescriptionStore.setState(() => null);
  paymentsStore.setState(() => []);
  selectedPaymentStore.setState(() => null);
  staffStore.setState(() => []);
  selectedStaffStore.setState(() => null);
  servicesStore.setState(() => []);
  selectedServiceStore.setState(() => null);
  guardiansStore.setState(() => []);
  feedingLogsStore.setState(() => []);
  developmentalChecksStore.setState(() => []);
  notificationsStore.setState(() => []);
};

// ============================================================
// INITIALIZE STORE WITH LOCALSTORAGE DATA
// ============================================================

export const initializeStore = () => {
  // Load dark mode preference
  const savedDarkMode = localStorage.getItem("darkMode");
  if (savedDarkMode === "true") {
    uiStore.setState(state => ({ ...state, darkMode: true }));
    document.documentElement.classList.add("dark");
  }

  // Load auth token
  const token = localStorage.getItem("token");
  if (token) {
    authStore.setState(state => ({ ...state, token }));
  }
};

// Auto-initialize on import
initializeStore();

// Subscribe to patient changes to update dashboard
patientsStore.subscribe(() => {
  dashboardActions.updateDashboardStats();
});

// Subscribe to selected patient to update their upcoming appointments
selectedPatientStore.subscribe(() => {
  const patient = selectedPatientStore.state;
  if (!patient) return;

  const upcomingAppointments = appointmentsStore.state
    .filter(
      a =>
        a.patientId === patient.id &&
        new Date(a.appointmentDate) > new Date() &&
        (a.status === "SCHEDULED" || a.status === "PENDING")
    )
    .sort((a, b) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime())
    .slice(0, 5);

  selectedPatientUpcomingAppointmentsStore.setState(() => upcomingAppointments);
});

// Subscribe to appointments to update patient-specific lists
appointmentsStore.subscribe(() => {
  const patient = selectedPatientStore.state;
  if (!patient) return;

  const upcomingAppointments = appointmentsStore.state
    .filter(
      a =>
        a.patientId === patient.id &&
        new Date(a.appointmentDate) > new Date() &&
        (a.status === "SCHEDULED" || a.status === "PENDING")
    )
    .sort((a, b) => new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime())
    .slice(0, 5);

  selectedPatientUpcomingAppointmentsStore.setState(() => upcomingAppointments);
});
