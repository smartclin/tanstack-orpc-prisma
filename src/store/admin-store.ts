import { createStore } from "@tanstack/react-store";
import { Store } from "@tanstack/store";

export interface AdminState {
  // System Health
  systemStatus: "healthy" | "degraded" | "down";
  activeUsersCount: number;
  errorRate: number;
  cpuUsage: number;
  memoryUsage: number;

  // Management UI
  selectedClinicId: string | null;
  isConfiguringSystem: boolean;
  auditLogFilters: {
    userId?: string;
    action?: string;
    dateRange: { from: Date | null; to: Date | null };
  };

  // Global Settings
  maintenanceMode: boolean;
  registrationEnabled: boolean;
}

export const initialAdminState: AdminState = {
  systemStatus: "healthy",
  activeUsersCount: 0,
  errorRate: 0,
  cpuUsage: 0,
  memoryUsage: 0,
  selectedClinicId: null,
  isConfiguringSystem: false,
  auditLogFilters: {
    dateRange: { from: null, to: null }
  },
  maintenanceMode: false,
  registrationEnabled: true
};

export const adminStore = new Store<AdminState>(initialAdminState);

// React-specific store hook wrapper if needed
export const useAdminStore = createStore(adminStore);

export const adminActions = {
  // System Monitoring
  updateSystemMetrics: (
    metrics: Partial<Pick<AdminState, "cpuUsage" | "memoryUsage" | "errorRate" | "activeUsersCount">>
  ) => {
    adminStore.setState(state => ({
      ...state,
      ...metrics
    }));
  },

  setSystemStatus: (status: AdminState["systemStatus"]) => {
    adminStore.setState(state => ({ ...state, systemStatus: status }));
  },

  // Clinic Management
  setSelectedClinic: (clinicId: string | null) => {
    adminStore.setState(state => ({ ...state, selectedClinicId: clinicId }));
  },

  // Global Settings
  setMaintenanceMode: (enabled: boolean) => {
    adminStore.setState(state => ({ ...state, maintenanceMode: enabled }));
  },

  setRegistrationEnabled: (enabled: boolean) => {
    adminStore.setState(state => ({ ...state, registrationEnabled: enabled }));
  },

  // Audit Logs
  updateAuditFilters: (filters: Partial<AdminState["auditLogFilters"]>) => {
    adminStore.setState(state => ({
      ...state,
      auditLogFilters: { ...state.auditLogFilters, ...filters }
    }));
  },

  resetAuditFilters: () => {
    adminStore.setState(state => ({
      ...state,
      auditLogFilters: initialAdminState.auditLogFilters
    }));
  },

  // UI State
  setConfigurationMode: (isConfiguring: boolean) => {
    adminStore.setState(state => ({ ...state, isConfiguringSystem: isConfiguring }));
  }
};

// Derived Stores / Selectors
export const systemHealthSelector = () => {
  const state = adminStore.state;
  return {
    isHealthy: state.systemStatus === "healthy",
    isCritical: state.errorRate > 5 || state.cpuUsage > 90,
    status: state.systemStatus
  };
};

// Subscriptions for persistence or side effects
adminStore.subscribe(() => {
  const state = adminStore.state;
  if (state.maintenanceMode) {
    console.warn("System is now in Maintenance Mode");
  }
});

// Reset Action
export const resetAdminStore = () => {
  adminStore.setState(() => ({
    ...initialAdminState
    // Preserve some UI preferences if necessary
  }));
};
