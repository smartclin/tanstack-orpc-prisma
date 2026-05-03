// src/stores/medicalRecordStore.ts
import { createStore } from "@tanstack/react-store";

interface MedicalRecordStore {
  // Form state
  formDirty: Record<string, boolean>;
  formErrors: Record<string, string>;

  // UI state
  isLoading: boolean;
  isSaving: boolean;
  activeTab: "soap" | "vitals" | "diagnosis" | "prescriptions";

  // Data state
  draftRecord: Partial<MedicalRecordFormData>;
  recentRecords: Array<{ id: string; createdAt: Date; diagnosis: string }>;

  // Filter/Search state
  filters: {
    dateRange: { start: Date | null; end: Date | null };
    diagnosis: string;
    showConfidential: boolean;
  };

  // Pagination
  pagination: {
    page: number;
    pageSize: number;
    total: number;
  };
}

export const medicalRecordStore = createStore<MedicalRecordStore>({
  formDirty: {},
  formErrors: {},
  isLoading: false,
  isSaving: false,
  activeTab: "soap",
  draftRecord: {},
  recentRecords: [],
  filters: {
    dateRange: { start: null, end: null },
    diagnosis: "",
    showConfidential: false
  },
  pagination: {
    page: 1,
    pageSize: 10,
    total: 0
  }
});

// Store actions
export const medicalRecordActions = {
  setFormField: (field: keyof MedicalRecordFormData, value: MedicalRecordFormData[keyof MedicalRecordFormData]) => {
    medicalRecordStore.setState(prev => ({
      ...prev,
      draftRecord: { ...prev.draftRecord, [field]: value },
      formDirty: { ...prev.formDirty, [field]: true }
    }));
  },

  setNestedFormField: <T extends keyof MedicalRecordFormData>(parent: T, child: string, value: unknown) => {
    medicalRecordStore.setState(prev => ({
      ...prev,
      draftRecord: {
        ...prev.draftRecord,
        [parent]: {
          ...((prev.draftRecord[parent as keyof MedicalRecordFormData] as object) || {}),
          [child]: value
        }
      },
      formDirty: { ...prev.formDirty, [`${parent}.${child}`]: true }
    }));
  },

  setFormError: (field: string, error: string) => {
    medicalRecordStore.setState(prev => ({
      ...prev,
      formErrors: { ...prev.formErrors, [field]: error }
    }));
  },

  clearFormErrors: () => {
    medicalRecordStore.setState(prev => ({
      ...prev,
      formErrors: {}
    }));
  },

  setActiveTab: (tab: MedicalRecordStore["activeTab"]) => {
    medicalRecordStore.setState(prev => ({
      ...prev,
      activeTab: tab
    }));
  },

  setLoading: (isLoading: boolean) => {
    medicalRecordStore.setState(prev => ({
      ...prev,
      isLoading
    }));
  },

  setSaving: (isSaving: boolean) => {
    medicalRecordStore.setState(prev => ({
      ...prev,
      isSaving
    }));
  },

  resetForm: () => {
    medicalRecordStore.setState(prev => ({
      ...prev,
      draftRecord: {},
      formDirty: {},
      formErrors: {},
      activeTab: "soap"
    }));
  },

  updateFilters: (filters: Partial<MedicalRecordStore["filters"]>) => {
    medicalRecordStore.setState(prev => ({
      ...prev,
      filters: { ...prev.filters, ...filters }
    }));
  },

  setPagination: (pagination: Partial<MedicalRecordStore["pagination"]>) => {
    medicalRecordStore.setState(prev => ({
      ...prev,
      pagination: { ...prev.pagination, ...pagination }
    }));
  }
};

// Types
interface MedicalRecordFormData {
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
  diagnosis: string;
  symptoms: string[];
  treatmentPlan: string;
  notes: string;
  isConfidential: boolean;
  vitalSigns: {
    bodyTemperature?: number;
    systolic?: number;
    diastolic?: number;
    heartRate?: number;
    respiratoryRate?: number;
    oxygenSaturation?: number;
    weight?: number;
    height?: number;
    headCircumference?: number;
  };
}
