import { Store } from "@tanstack/store";

import { authStore } from "./auth.store";
import { patientsStore, selectedPatientStore, uiStore } from "./clinic-store";

// Re-export main stores for easy access
export { patientsStore, selectedPatientStore, uiStore };

// Main app store combining critical state
export const appStore = new Store({
  sidebarOpen: true,
  darkMode: localStorage.getItem("darkMode") === "true",
  activeModal: null as string | null,
  isAuthenticated: false,
  isLoading: true
});

// Derived store for user display name
export const userDisplayName = new Store("");

// Derived store for full patient name (based on selected patient)
export const selectedPatientFullName = new Store("");

// Derived store for app title based on context
export const appTitle = new Store("Dashboard");

// Subscribe to auth changes to update user display name
authStore.subscribe(state => {
  const user = state.user;
  if (user) {
    userDisplayName.setState(() => user.name || user.email || "User");
  } else {
    userDisplayName.setState(() => "");
  }
});

// Subscribe to selected patient changes
selectedPatientStore.subscribe(patient => {
  if (patient) {
    selectedPatientFullName.setState(() => `${patient.firstName} ${patient.lastName}`);
  } else {
    selectedPatientFullName.setState(() => "");
  }
});

// Subscribe to UI store for sidebar and dark mode
uiStore.subscribe(state => {
  appStore.setState(prev => ({
    ...prev,
    sidebarOpen: state.sidebarOpen,
    darkMode: state.darkMode
  }));
});

// Subscribe to auth store for authentication state
authStore.subscribe(state => {
  appStore.setState(prev => ({
    ...prev,
    isAuthenticated: state.isAuthenticated,
    isLoading: state.isLoading
  }));
});

// Helper actions for main store
export const mainActions = {
  setSidebarOpen: (open: boolean) => {
    uiStore.setState(state => ({ ...state, sidebarOpen: open }));
  },

  setDarkMode: (darkMode: boolean) => {
    uiStore.setState(state => ({ ...state, darkMode }));
  },

  setActiveModal: (modal: string | null) => {
    appStore.setState(state => ({ ...state, activeModal: modal }));
  },

  setAppTitle: (title: string) => {
    appTitle.setState(() => title);
  },

  // Toggle dark mode helper
  toggleDarkMode: () => {
    uiStore.setState(state => ({ ...state, darkMode: !state.darkMode }));
  },

  // Toggle sidebar helper
  toggleSidebar: () => {
    uiStore.setState(state => ({ ...state, sidebarOpen: !state.sidebarOpen }));
  }
};

// Initialize store
export const initializeMainStore = () => {
  // Load saved theme
  const savedDarkMode = localStorage.getItem("darkMode");
  if (savedDarkMode === "true") {
    document.documentElement.classList.add("dark");
  }

  // Initial auth state from localStorage
  const token = localStorage.getItem("token");
  if (token) {
    authStore.setState(state => ({ ...state, token: token }));
  }
};

// Auto-initialize
initializeMainStore();
