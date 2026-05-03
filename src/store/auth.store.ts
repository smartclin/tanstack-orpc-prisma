import { Store } from "@tanstack/store";

import type { AuthSession as Session, User } from "@/lib/auth"; // Import your specific types

export interface AuthState {
  user: User | null;
  session: Session | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export const initialAuthState: AuthState = {
  user: null,
  session: null,
  isAuthenticated: false,
  isLoading: true
};

export const authStore = new Store<AuthState>(initialAuthState);

// Auth Actions
export const authActions = {
  // Syncs the full session object from Better Auth
  setSession: (session: Session | null) => {
    authStore.setState(state => ({
      ...state,
      user: session?.user ?? null,
      session: session,
      isAuthenticated: !!session?.user,
      isLoading: false
    }));
  },

  setLoading: (isLoading: boolean) => {
    authStore.setState(state => ({ ...state, isLoading }));
  },

  // Helper to access clinic data safely
  updatePrimaryClinic: (clinic: User["clinic"]) => {
    authStore.setState(state => ({
      ...state,
      user: state.user ? { ...state.user, primaryClinic: clinic } : null
    }));
  },

  logout: () => {
    authStore.setState(() => ({
      ...initialAuthState,
      isLoading: false
    }));
  }
};
