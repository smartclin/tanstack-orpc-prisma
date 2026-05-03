import type { RouterClient } from "@orpc/server";

import { o } from "../init";
import { adminRouter } from "./admin.router";
import { aiRouter } from "./ai-router";
import { appointmentRouter } from "./appointment-router";
import { authRouter } from "./auth";
import { chatRouter } from "./chat-router";
import { dashboardRouter } from "./dashboard-router";
import { doctorRouter } from "./doctor.router";
import { growthRouter } from "./growth-router";
import { immunizationRouter } from "./immunization-router";
import { medicalRecordRouter } from "./medicalRecord-router";
import { patientRouter } from "./patient-router";
import { paymentRouter } from "./payment-router";
import { prescriptionRouter } from "./prescription-router";
import { sse } from "./sse";
import { addTodo, listTodos } from "./todos";
import { userRouter } from "./user-router";
import { diagnosisRouter, vitalSignsRouter } from "./vital-signs-router";

export const appRouter = o.router({
  auth: authRouter,
  admin: adminRouter,
  dashboard: dashboardRouter,
  appointment: appointmentRouter,
  medicalRecord: medicalRecordRouter,
  payment: paymentRouter,
  growth: growthRouter,
  prescription: prescriptionRouter,
  immunization: immunizationRouter,
  patient: patientRouter,
  doctor: doctorRouter, // Use the imported doctorRouter
  user: userRouter,
  ai: aiRouter,
  chat: chatRouter,
  vitalSigns: vitalSignsRouter,
  diagnosis: diagnosisRouter,
  sse,
  listTodos,
  addTodo
});

export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
