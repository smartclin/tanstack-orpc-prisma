// src/orpc/init.ts
import { os } from "@orpc/server";

import type { OrpcContext } from "./context";
import { dbLoggingMiddleware, loggerMiddleware, metricsMiddleware, requiredAuthMiddleware, retry } from "./middleware";

// Single base builder — all procedures share the same context type
export const o = os.$context<OrpcContext>();
// export const or = initORPC.context<OrpcContext>().create();

// ─────────────────────────────────────────────
// Public procedures (no auth required)
// ─────────────────────────────────────────────

/** Minimal public procedure — DB only, no logging overhead */
export const pub = o.use(dbLoggingMiddleware);

/** Public procedure with full request logging */
export const publicProcedure = o.use(loggerMiddleware).use(dbLoggingMiddleware);

// ─────────────────────────────────────────────
// Authenticated procedures
// ─────────────────────────────────────────────

/** Standard authenticated procedure */
export const authProcedure = publicProcedure.use(requiredAuthMiddleware).use(metricsMiddleware);

/** Authenticated procedure with automatic retry for transient failures */
export const resilientAuthProcedure = authProcedure.use(retry({ times: 3, backoff: "exponential" }));

// ─────────────────────────────────────────────
// Admin procedures
// ─────────────────────────────────────────────

/** Admin-only procedure — same stack as authProcedure, role check done in handler */
export const adminProcedure = authProcedure;

// ─────────────────────────────────────────────
// Re-exports for convenience in procedure files
// ─────────────────────────────────────────────
export { dbLoggingMiddleware, loggerMiddleware, metricsMiddleware, requiredAuthMiddleware, retry };
