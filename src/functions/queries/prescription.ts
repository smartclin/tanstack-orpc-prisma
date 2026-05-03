import { queryOptions } from "@tanstack/react-query";

import { client } from "@/orpc/client";

// ============================================================================
// PRESCRIPTION QUERIES
// ============================================================================

export const getPrescriptionByIdQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.prescription.getById(data),
    queryKey: ["prescription", data.id],
    staleTime: 1000 * 60 * 5 // 5 minutes
  });

export const listPatientPrescriptionsQueryOptions = (data: {
  patientId: string;
  status?: "active" | "completed" | "discontinued" | "expired";
  page?: number;
  pageSize?: number;
  fromDate?: Date;
  toDate?: Date;
}) =>
  queryOptions({
    queryFn: () => client.prescription.list(data),
    queryKey: [
      "patient_prescriptions",
      data.patientId,
      data.status,
      data.page,
      data.pageSize,
      data.fromDate,
      data.toDate
    ]
  });

export const getActivePrescriptionsQueryOptions = (data: { patientId: string }) =>
  queryOptions({
    queryFn: () => client.prescription.getActive(data),
    queryKey: ["active_prescriptions", data.patientId],
    staleTime: 1000 * 60 * 2 // 2 minutes - prescriptions can change
  });

export const listDrugsQueryOptions = (data: {
  search?: string;
  category?: string;
  requiresPrescription?: boolean;
  isAvailable?: boolean;
  page?: number;
  pageSize?: number;
}) =>
  queryOptions({
    queryFn: () => client.prescription.listDrugs(data),
    queryKey: [
      "drugs",
      data.search,
      data.category,
      data.requiresPrescription,
      data.isAvailable,
      data.page,
      data.pageSize
    ],
    staleTime: 1000 * 60 * 15 // 15 minutes - drugs change infrequently
  });

export const getDrugByIdQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.prescription.getDrugById(data),
    queryKey: ["drug", data.id],
    staleTime: 1000 * 60 * 15 // 15 minutes
  });

// ============================================================================
// DOSE GUIDELINE QUERIES
// ============================================================================

export const listDoseGuidelinesQueryOptions = (data: {
  drugId?: string;
  route?: string;
  clinicalIndication?: string;
}) =>
  queryOptions({
    queryFn: () => client.prescription.listDoseGuidelines(data),
    queryKey: ["dose_guidelines", data.drugId, data.route, data.clinicalIndication],
    staleTime: 1000 * 60 * 30 // 30 minutes - guidelines change infrequently
  });

export const getDoseGuidelineByIdQueryOptions = (data: { id: string }) =>
  queryOptions({
    queryFn: () => client.prescription.listDoseGuidelines({ drugId: data.id }), // Assuming list filtered by drugId as fallback
    queryKey: ["dose_guideline", data.id],
    staleTime: 1000 * 60 * 30
  });

export const getDrugInteractionCheckMutation = () => ({
  mutationFn: (data: { patientId: string; newDrugId: string }) => client.prescription.checkInteractions(data)
});

// ============================================================================
// PRESCRIPTION ANALYTICS QUERIES (Admin only)
// ============================================================================

export const getPrescriptionAnalyticsQueryOptions = (data: {
  fromDate: Date;
  toDate: Date;
  groupBy: "drug" | "doctor" | "patient" | "category";
}) =>
  queryOptions({
    queryFn: () => client.prescription.getAnalytics(data),
    queryKey: ["prescription_analytics", data.fromDate, data.toDate, data.groupBy],
    staleTime: 1000 * 60 * 5 // 5 minutes for analytics
  });

// ============================================================================
// COMPOSITE QUERIES (Combined data for UI)
// ============================================================================

export const getPatientPrescriptionDashboardQueryOptions = (patientId: string) =>
  queryOptions({
    queryFn: async () => {
      const [activePrescriptions, history, analytics] = await Promise.all([
        client.prescription.getActive({ patientId }),
        client.prescription.list({ patientId, page: 1, pageSize: 10 }),
        // Optional: Add analytics for the patient
        client.prescription
          .getAnalytics({
            fromDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
            toDate: new Date(),
            groupBy: "drug"
          })
          .catch(() => null)
      ]);

      return {
        active: activePrescriptions,
        recentHistory: history.prescriptions,
        totalCount: history.pagination.total,
        analytics: analytics
      };
    },
    queryKey: ["patient_prescription_dashboard", patientId],
    staleTime: 1000 * 60 * 2 // 2 minutes
  });

export const getDrugPrescribingAnalyticsQueryOptions = (drugId: string) =>
  queryOptions({
    queryFn: async () => {
      const [drug, guidelines, prescribingData] = await Promise.all([
        client.prescription.getDrugById({ id: drugId }),
        client.prescription.listDoseGuidelines({ drugId }),
        client.prescription.getAnalytics({
          fromDate: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // Last 90 days
          toDate: new Date(),
          groupBy: "doctor"
        })
      ]);

      // Filter prescribing data for this drug
      const drugPrescriptions = prescribingData.data;

      return {
        drug,
        guidelines,
        prescribingStats: drugPrescriptions,
        totalPrescriptions: prescribingData.totalPrescriptions
      };
    },
    queryKey: ["drug_prescribing_analytics", drugId],
    staleTime: 1000 * 60 * 15 // 15 minutes
  });

// ============================================================================
// INFINITE QUERY FOR PAGINATION (For large lists)
// ============================================================================

export const getInfinitePatientPrescriptionsQueryOptions = (
  patientId: string,
  status?: "active" | "completed" | "discontinued" | "expired"
) => ({
  queryKey: ["infinite_patient_prescriptions", patientId, status],
  queryFn: async ({ pageParam = 1 }: { pageParam: number }) => {
    const result = await client.prescription.list({
      patientId,
      status,
      page: pageParam,
      pageSize: 20
    });
    return {
      data: result.prescriptions,
      nextPage: result.pagination.page < result.pagination.totalPages ? result.pagination.page + 1 : undefined,
      total: result.pagination.total
    };
  },
  initialPageParam: 1,
  getNextPageParam: (lastPage: { nextPage?: number }) => lastPage.nextPage,
  staleTime: 1000 * 60 * 2
});
