// lib/query-config.ts
import { QueryClient } from "@tanstack/react-query";

// Stale times for different data types (in milliseconds)
export const STALE_TIMES = {
  // Patient data - changes infrequently, but should be fresh
  PATIENT_DETAIL: 1000 * 60 * 5, // 5 minutes
  PATIENT_LIST: 1000 * 60 * 2, // 2 minutes

  // Appointment data - changes frequently
  APPOINTMENT: 1000 * 30, // 30 seconds
  TODAY_APPOINTMENTS: 1000 * 15, // 15 seconds

  // Clinical data - can be moderate
  VITAL_SIGNS: 1000 * 60, // 1 minute
  GROWTH_RECORDS: 1000 * 60 * 5, // 5 minutes
  IMMUNIZATIONS: 1000 * 60 * 10, // 10 minutes
  PRESCRIPTIONS: 1000 * 60 * 2, // 2 minutes

  // Reference data (rarely changes)
  DOCTORS: 1000 * 60 * 30, // 30 minutes
  SERVICES: 1000 * 60 * 30, // 30 minutes
  DRUGS: 1000 * 60 * 15, // 15 minutes

  // Dashboard/analytics (can be cached longer)
  DASHBOARD_STATS: 1000 * 60 // 1 minute
};

export function createAppQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIMES.PATIENT_LIST,
        gcTime: 1000 * 60 * 10, // 10 minutes - keep in cache
        retry: 1,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true
      },
      mutations: {
        retry: 0 // Don't retry mutations by default
      }
    }
  });
}

// Utility for optimistic updates
export function createOptimisticUpdate<T>(
  queryClient: QueryClient,
  queryKey: unknown[],
  updater: (old: T | undefined) => T
) {
  return {
    onMutate: async (_newData: T) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey });

      // Snapshot the previous value
      const previous = queryClient.getQueryData<T>(queryKey);

      // Optimistically update
      queryClient.setQueryData(queryKey, updater);

      // Return context with the snapshotted value
      return { previous };
    },
    onError: (_err: Error, _newData: T, context: { previous?: T } | undefined) => {
      // Rollback on error
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous);
      }
    },
    onSettled: () => {
      // Always refetch after error or success
      queryClient.invalidateQueries({ queryKey });
    }
  };
}
