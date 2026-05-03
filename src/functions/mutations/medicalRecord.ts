// src/mutations/medicalRecord.ts

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { orpc } from "@/orpc/client";
import type { DosageUnit } from "@/schemas";

/**
 * Hook to create a new medical record
 */
export const useCreateMedicalRecord = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      patientId: string;
      appointmentId: string;
      doctorId?: string;
      subjective?: string;
      objective?: string;
      assessment?: string;
      plan?: string;
      diagnosis?: string;
      symptoms?: string;
      treatmentPlan?: string;
      notes?: string;
      isConfidential?: boolean;
      labRequest?: string;
    }) => {
      return orpc.medicalRecord.create.call(data);
    },
    onSuccess: data => {
      queryClient.invalidateQueries({ queryKey: orpc.medicalRecord.list.key() });
      queryClient.invalidateQueries({
        queryKey: orpc.medicalRecord.list.key({ input: { patientId: data.patientId } })
      });
      queryClient.invalidateQueries({
        queryKey: orpc.patient.medicalSummary.key({ input: { patientId: data.patientId } })
      });
      toast.success("Medical record created successfully");
    },
    onError: error => {
      toast.error(error.message || "Failed to create medical record");
      console.error("Medical record creation error:", error);
    }
  });
};

/**
 * Hook to create a complete medical record with vital signs
 */
export const useCreateCompleteMedicalRecord = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      patientId: string;
      doctorId: string;
      appointmentId?: string;
      encounterId?: string;
      subjective?: string;
      objective?: string;
      assessment?: string;
      plan?: string;
      diagnosis?: string;
      symptoms?: string[];
      treatmentPlan?: string;
      notes?: string;
      isConfidential?: boolean;
      vitalSigns?: {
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
      prescriptions?: Array<{
        drugId: string;
        dosageValue: number;
        dosageUnit: DosageUnit;
        frequency: string;
        duration: string;
        instructions?: string;
      }>;
    }) => {
      const medicalRecord = await orpc.medicalRecord.create.call({
        patientId: data.patientId,
        doctorId: data.doctorId,
        appointmentId: data.appointmentId || "",
        subjective: data.subjective,
        objective: data.objective,
        assessment: data.assessment,
        plan: data.plan,
        diagnosis: data.diagnosis,
        symptoms: data.symptoms?.join(", ") || "",
        treatmentPlan: data.treatmentPlan || "",
        notes: data.notes,
        isConfidential: data.isConfidential
      });

      if (data.vitalSigns) {
        await orpc.vitalSigns.create.call({
          medicalId: medicalRecord.id,
          patientId: data.patientId,
          ...data.vitalSigns
        });
      }

      if (data.prescriptions && data.prescriptions.length > 0) {
        await orpc.prescription.create.call({
          medicalRecordId: medicalRecord.id,
          patientId: data.patientId,
          doctorId: data.doctorId,
          prescribedItems: data.prescriptions.map(p => ({
            id: crypto.randomUUID(),
            clinicId: "", // Will be handled by server context
            prescriptionId: "", // Will be linked by server
            createdAt: new Date(),
            updatedAt: new Date(),
            drugId: p.drugId,
            dosageValue: p.dosageValue,
            dosageUnit: p.dosageUnit,
            frequency: p.frequency,
            duration: p.duration,
            instructions: p.instructions,
            drugRoute: "PO" // Defaulting to Oral as it's common, or map from input if available
          })),
          encounterId: data.encounterId || medicalRecord.id
        });
      }

      return medicalRecord;
    },
    onSuccess: variables => {
      queryClient.invalidateQueries({ queryKey: orpc.medicalRecord.list.key() });
      queryClient.invalidateQueries({
        queryKey: orpc.medicalRecord.list.key({ input: { patientId: variables.patientId } })
      });
      queryClient.invalidateQueries({
        queryKey: orpc.patient.medicalSummary.key({ input: { patientId: variables.patientId } })
      });
      toast.success("Complete medical record created successfully");
    },
    onError: error => {
      toast.error(error.message || "Failed to create complete medical record");
      console.error("Complete medical record creation error:", error);
    }
  });
};

/**
 * Hook to update an existing medical record
 */
export const useUpdateMedicalRecord = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { id: string; [key: string]: unknown }) => {
      return orpc.medicalRecord.update.call(data);
    },
    onSuccess: variables => {
      queryClient.invalidateQueries({ queryKey: orpc.medicalRecord.getById.key({ input: { id: variables.id } }) });
      queryClient.invalidateQueries({ queryKey: orpc.medicalRecord.list.key() });
      toast.success("Medical record updated successfully");
    },
    onError: error => {
      toast.error(error.message || "Failed to update medical record");
      console.error("Medical record update error:", error);
    }
  });
};

/**
 * Hook to soft delete a medical record
 */
export const useDeleteMedicalRecord = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { id: string }) => {
      return orpc.medicalRecord.delete.call(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: orpc.medicalRecord.list.key() });
      toast.success("Medical record deleted successfully");
    },
    onError: error => {
      toast.error(error.message || "Failed to delete medical record");
      console.error("Medical record deletion error:", error);
    }
  });
};

/**
 * Hook to add vital signs to a medical record
 */
export const useAddVitalSigns = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { medicalRecordId: string; patientId: string; [key: string]: unknown }) => {
      const { medicalRecordId, ...rest } = data;
      return orpc.vitalSigns.create.call({
        medicalId: medicalRecordId,
        ...rest
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: orpc.medicalRecord.getById.key({ input: { id: variables.medicalRecordId } })
      });
      toast.success("Vital signs added successfully");
    },
    onError: error => {
      toast.error(error.message || "Failed to add vital signs");
      console.error("Add vital signs error:", error);
    }
  });
};

/**
 * Hook to add a prescription to a medical record
 */
export const useAddPrescription = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      medicalRecordId: string;
      patientId: string;
      doctorId: string;
      encounterId: string;
      prescribedItems: Array<{
        drugId: string;
        dosageValue: number;
        dosageUnit: DosageUnit;
        frequency: string;
        duration: string;
        instructions?: string;
      }>;
      [key: string]: unknown;
    }) => {
      const { medicalRecordId, patientId, doctorId, encounterId, prescribedItems } = data;
      return orpc.prescription.create.call({
        medicalRecordId,
        patientId,
        doctorId,
        encounterId,
        prescribedItems: prescribedItems.map(item => ({
          ...item,
          id: crypto.randomUUID(),
          clinicId: "", // Handled by server context
          prescriptionId: "", // Linked by server
          createdAt: new Date(),
          updatedAt: new Date(),
          drugRoute: "PO"
        }))
      });
    },
    onSuccess: variables => {
      queryClient.invalidateQueries({
        queryKey: orpc.medicalRecord.find.key({ input: { id: variables.medicalRecordId } })
      });
      queryClient.invalidateQueries({
        queryKey: orpc.prescription.list.key({ input: { patientId: variables.patientId } })
      });
      toast.success("Prescription added successfully");
    },
    onError: error => {
      toast.error(error.message || "Failed to add prescription");
      console.error("Add prescription error:", error);
    }
  });
};

/**
 * Hook to log access to a medical record (for auditing)
 */
export const useLogMedicalRecordAccess = () => {
  return useMutation({
    mutationFn: async (data: { recordId: string; [key: string]: unknown }) => {
      return orpc.medicalRecord.getAccessLogs.call(data);
    },
    onSuccess: () => {
      console.debug("Medical record access logged");
    },
    onError: error => {
      console.error("Failed to log medical record access:", error);
    }
  });
};
