import type { AuthSession as Session } from "@/lib/auth";

export type UserRoles = "admin" | "patient" | "staff" | "doctor";

export const checkRole = (session: Session | null, roleToCheck: UserRoles): boolean => {
  // Ensure session and session.user exist before accessing role
  return session?.user?.role?.toLowerCase() === roleToCheck.toLowerCase();
};

// Client-safe utility functions that work with passed session data
export const getRoleFromSession = (session: Session | null): UserRoles => {
  const role = (session?.user?.role as UserRoles) ?? "patient";
  return role;
};

export const getUserFromSession = (session: Session | null) => {
  return session?.user ?? null;
};

export const getUserIdFromSession = (session: Session | null): string | null => {
  return session?.user?.id ?? null;
};

export const getUserEmailFromSession = (session: Session | null): string | null => {
  return session?.user?.email ?? null;
};

export const getUserNameFromSession = (session: Session | null): string | null => {
  return session?.user?.name ?? null;
};

export const getUserRoleFromSession = (session: Session | null): string | null => {
  return session?.user?.role ?? null;
};
