import { useMutation, useQueryClient } from "@tanstack/react-query";

import { client } from "@/orpc/client";

// Appointment CRUD Operations
export const useCreateAppointment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      patientId: string;
      doctorId: string;
      serviceId?: string;
      appointmentDate: Date;
      time: string;
      type:
        | "CONSULTATION"
        | "VACCINATION"
        | "PROCEDURE"
        | "EMERGENCY"
        | "CHECKUP"
        | "FOLLOW_UP"
        | "FEEDING_SESSION"
        | "OTHER";
      reason?: string;
      note?: string;
      duration?: number;
    }) => client.appointment.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["today_appointments"] });
    }
  });
};

export const useUpdateAppointment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      id: string;
      doctorId?: string;
      serviceId?: string;
      appointmentDate?: Date;
      time?: string;
      type?:
        | "CONSULTATION"
        | "VACCINATION"
        | "PROCEDURE"
        | "EMERGENCY"
        | "CHECKUP"
        | "FOLLOW_UP"
        | "FEEDING_SESSION"
        | "OTHER";
      reason?: string;
      note?: string;
      duration?: number;
    }) => client.appointment.update(data),
    onSuccess: data => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["appointment", data.id] });
      queryClient.invalidateQueries({ queryKey: ["today_appointments"] });
    }
  });
};

export const useUpdateAppointmentStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      id: string;
      status: "PENDING" | "SCHEDULED" | "CHECKED_IN" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
      note?: string;
    }) => client.appointment.updateStatus(data),
    onSuccess: data => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["appointment", data.id] });
      queryClient.invalidateQueries({ queryKey: ["today_appointments"] });
    }
  });
};

export const useDeleteAppointment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: { id: string }) => client.appointment.delete(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      queryClient.invalidateQueries({ queryKey: ["appointment", variables.id] });
      queryClient.invalidateQueries({ queryKey: ["today_appointments"] });
    }
  });
};
