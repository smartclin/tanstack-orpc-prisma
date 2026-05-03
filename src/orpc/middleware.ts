// src/orpc/middleware.ts

import { ORPCError } from "@orpc/client";
import { type Context, type MiddlewareNextFn, type MiddlewareResult, os } from "@orpc/server";

import { LOGGER_CATEGORIES } from "../lib/logger";
import { sanitizeForLogging } from "../lib/logger/logger-sanitizer";
import type { OrpcContext } from "./context";

const o = os.$context<OrpcContext>();

const getLogger = (context: OrpcContext) => context.logger;

// Generate unique request ID
function generateRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Create oRPC logging middleware with sanitization
 */
export const loggingMiddleware = o.middleware(async ({ context, next, path }, input) => {
  const requestId = generateRequestId();
  const startTime = performance.now();
  const procedureName = path?.join(".") || "unknown";
  const logger = getLogger(context);
  // Your logic remains the same...
  // TS will now recognize 'input' as 'unknown'
  const sanitizedInput = sanitizeForLogging(input, {
    redactFreeText: true,
    allowedFields: ["icd10Code", "diagnosisCode", "appointmentType"]
  });

  // Log request start
  logger.debug(`[${requestId}] Procedure started: ${procedureName}`, {
    procedure: procedureName,
    inputType: typeof input,
    hasInput: !!input,
    timestamp: new Date().toISOString()
  });

  // For debug level, log sanitized input (but never in production)
  if (process.env.NODE_ENV === "development" && process.env.LOG_PROCEDURE_INPUT === "true") {
    logger.debug(`[${requestId}] Input payload`, { input: sanitizedInput });
  }

  try {
    // Execute the actual procedure
    const result = await next({
      context: {
        ...context,
        requestId,
        startTime
      }
    });

    const duration = performance.now() - startTime;

    // Log successful completion
    logger.info(`[${requestId}] Procedure completed: ${procedureName}`, {
      procedure: procedureName,
      durationMs: Math.round(duration),
      status: "success",
      timestamp: new Date().toISOString()
    });

    // Track performance metrics
    if (duration > 1000) {
      logger.warn(`[${requestId}] Slow procedure detected: ${procedureName}`, {
        procedure: procedureName,
        durationMs: Math.round(duration),
        threshold: 1000
      });
    }

    return result;
  } catch (error) {
    const duration = performance.now() - startTime;

    // Log error with sanitized error details
    logger.error(`[${requestId}] Procedure failed: ${procedureName}`, {
      procedure: procedureName,
      durationMs: Math.round(duration),
      error:
        error instanceof Error
          ? {
              name: error.name,
              message: error.message,
              // Don't log stack traces in production
              stack: process.env.NODE_ENV === "development" ? error.stack : undefined
            }
          : error,
      timestamp: new Date().toISOString()
    });

    // Re-throw the error
    throw error;
  }
});

/**
 * Security audit middleware for sensitive operations
 */
export const securityAuditMiddleware = o.middleware(async ({ context, next }) => {
  const procedureName = context.operation?.name || "unknown";
  const logger = getLogger(context);

  const sensitiveProcedures = [
    "patient.create",
    "patient.update",
    "patient.delete",
    "medicalRecord.create",
    "medicalRecord.update",
    "payment.create",
    "user.impersonate"
  ];

  const isSensitive = sensitiveProcedures.some(p => procedureName.includes(p));

  if (isSensitive) {
    // Use the core logger with security category via meta
    logger.info(`🔒 Sensitive operation: ${procedureName}`, {
      category: "security",
      procedure: procedureName,
      userId: context.user?.id,
      clinicId: context.user?.clinic?.id,
      timestamp: new Date().toISOString(),
      context: sanitizeForLogging(
        {
          userId: context.user?.id,
          clinicId: context.user?.clinic?.id
        },
        { preserveIds: true }
      )
    });
  }

  return next();
});

/**
 * Logger + Metrics middleware (combined to avoid double timing)
 */
export const loggerMiddleware = o.middleware(async ({ context, next }) => {
  const logger = getLogger(context);
  const operationName = context.operation?.name ?? "unknown";
  const startTime = performance.now();

  const meta = {
    userId: context.user?.id,
    clinicId: context.user?.clinic?.id,
    operation: operationName,
    requestId: context.requestId,
    ip: context.ip
  };

  logger.debug(`→ ${operationName}`, meta);

  try {
    const result = await next();
    const durationMs = Math.round(performance.now() - startTime);
    logger.info(`✓ ${operationName}`, { ...meta, durationMs });
    return result;
  } catch (error) {
    const durationMs = Math.round(performance.now() - startTime);
    logger.error(`✗ ${operationName}`, {
      ...meta,
      durationMs,
      error: {
        name: error instanceof Error ? error.name : "Unknown",
        message: error instanceof Error ? error.message : String(error),
        code: error instanceof ORPCError ? error.code : undefined
      }
    });
    throw error;
  }
});

/**
 * Metrics middleware (kept as alias for backward compatibility)
 */
export const metricsMiddleware = o.middleware(async ({ next }) => next());

/**
 * DB logging middleware (dev only, zero overhead in prod)
 */
export const dbLoggingMiddleware = o.middleware(async ({ context, next }) => {
  // In production pass the db straight through — no proxy overhead
  if (process.env.NODE_ENV === "production") {
    return next({ context: { ...context, db: context.db } });
  }

  const logger = getLogger(context);
  const db = context.db;

  // Tracked Prisma methods
  const TRACKED_METHODS = new Set([
    "findUnique",
    "findFirst",
    "findMany",
    "create",
    "createMany",
    "update",
    "updateMany",
    "upsert",
    "delete",
    "deleteMany",
    "count",
    "aggregate",
    "groupBy"
  ]);

  type PrismaDelegate = Record<string, unknown>;
  type PrismaClient = typeof db;

  const dbProxy = new Proxy(db, {
    get(target: PrismaClient, modelName: string | symbol) {
      const delegate = modelName in target ? target[modelName as keyof PrismaClient] : undefined;
      if (delegate === null || typeof delegate !== "object") return delegate;

      return new Proxy(delegate as PrismaDelegate, {
        get(modelTarget: PrismaDelegate, method: string | symbol) {
          const fn = modelTarget[method as string];
          if (typeof fn !== "function" || !TRACKED_METHODS.has(String(method))) return fn;

          return async (...args: unknown[]) => {
            const start = performance.now();
            const label = `${String(modelName)}.${String(method)}`;

            // Only log args in development with sensitive data sanitized
            if (process.env.NODE_ENV === "development" && process.env.LOG_PRISMA_QUERIES === "true") {
              const sanitizedArgs = sanitizeForLogging(args[0], {
                redactFreeText: true,
                allowedFields: ["where", "data", "select", "include"]
              });
              logger.trace(`⬡ ${label}`, { args: JSON.stringify(sanitizedArgs) });
            } else {
              logger.trace(`⬡ ${label}`);
            }

            try {
              const result = await (fn as (...a: unknown[]) => unknown).apply(modelTarget, args);
              const duration = Math.round(performance.now() - start);

              if (duration > 100) {
                logger.warn(`⬡ ${label} slow query`, { durationMs: duration });
              } else {
                logger.trace(`⬡ ${label} +${duration}ms`);
              }

              return result;
            } catch (err) {
              logger.error(`⬡ ${label} failed`, {
                error: err instanceof Error ? err.message : String(err),
                durationMs: Math.round(performance.now() - start)
              });
              throw err;
            }
          };
        }
      });
    }
  });

  return next({ context: { ...context, db: dbProxy } });
});

/**
 * Auth middleware — reuses session already in context when possible
 */
export const requiredAuthMiddleware = o.middleware(async ({ context, next }) => {
  const logger = getLogger(context);

  // Fast path: session was already resolved in createContext
  if (context.session?.user) {
    return next({
      context: {
        ...context,
        user: context.session.user,
        clinic: context.session.user.clinic ?? null,
        isAuthenticated: true
      }
    });
  }

  // Check for user directly in context
  if (context.user) {
    return next({
      context: {
        ...context,
        isAuthenticated: true
      }
    });
  }

  // Slow path: no session in context (e.g. direct server-fn call without HTTP)
  logger.warn("Auth: no session in context, rejecting", {
    ip: context.ip,
    path: context.request?.url
  });

  throw new ORPCError("UNAUTHORIZED", {
    message: "You must be logged in to access this resource."
  });
});

/**
 * Optional auth middleware (doesn't throw if no user)
 */
export const optionalAuthMiddleware = o.middleware(async ({ context, next }) => {
  const isAuthenticated = !!(context.session?.user || context.user);

  return next({
    context: {
      ...context,
      isAuthenticated,
      user: context.session?.user || context.user || null,
      clinic: context.session?.user?.clinic || context.clinic || null
    }
  });
});

// Non-retryable ORPC error codes
const NO_RETRY_CODES = new Set(["UNAUTHORIZED", "FORBIDDEN", "BAD_REQUEST", "NOT_FOUND"]);

/**
 * Retry middleware with exponential/linear backoff
 */
export function retry({
  times,
  delayMs = 100,
  backoff = "linear"
}: {
  times: number;
  delayMs?: number;
  backoff?: "linear" | "exponential";
}) {
  return os.$context<OrpcContext & { _retryDepth?: number }>().middleware(async ({ context, next }) => {
    // Prevent nested retries from re-wrapping
    if ((context._retryDepth ?? 0) > 0) {
      return next();
    }

    const logger = getLogger(context);
    let attempts = 0;

    // eslint-disable-next-line no-constant-condition
    while (true) {
      try {
        return await next({ context: { ...context, _retryDepth: 1 } });
      } catch (e) {
        attempts++;

        // Don't retry certain error types
        if (e instanceof ORPCError && NO_RETRY_CODES.has(e.code)) {
          throw e;
        }

        // Don't retry if we've exhausted attempts
        if (attempts > times) {
          logger.error(`Retry exhausted after ${times} attempts`, {
            operation: context.operation?.name,
            error: e instanceof Error ? e.message : String(e)
          });
          throw e;
        }

        // Calculate delay
        const delay = backoff === "exponential" ? delayMs * 2 ** (attempts - 1) : delayMs * attempts;

        logger.debug(`Retry ${attempts}/${times} in ${delay}ms`, {
          operation: context.operation?.name,
          error: e instanceof Error ? e.message : String(e)
        });

        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  });
}

/**
 * Rate limiting middleware (configurable)
 */
export function rateLimit({ maxRequests, windowMs }: { maxRequests: number; windowMs: number }) {
  const requests = new Map<string, { count: number; resetTime: number }>();

  return o.middleware(async ({ context, next }) => {
    const identifier = context.user?.id || context.ip || "anonymous";
    const now = Date.now();
    const record = requests.get(identifier);

    if (!record || record.resetTime < now) {
      requests.set(identifier, { count: 1, resetTime: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      const logger = getLogger(context);
      logger.warn(`Rate limit exceeded for ${identifier}`, {
        maxRequests,
        windowMs,
        operation: context.operation?.name
      });

      throw new ORPCError("TOO_MANY_REQUESTS", {
        message: `Rate limit exceeded. Try again in ${Math.ceil((record.resetTime - now) / 1000)} seconds.`
      });
    }

    record.count++;
    requests.set(identifier, record);
    return next();
  });
}

/**
 * Validation middleware for input sanitization
 */
export const inputSanitizationMiddleware = o.middleware(async ({ context, next }, input) => {
  // 1. Sanitize the input
  const sanitizedInput = sanitizeForLogging(input, {
    redactFreeText: true,
    hashPII: true
  });

  // 2. Log if in development
  if (process.env.NODE_ENV === "development") {
    const logger = getLogger(context);
    logger.debug("Input sanitized", {
      operation: context.operation?.name,
      hadInput: !!sanitizedInput
    });
  }

  // 3. oRPC 1.x middlewares return next({ context }).
  // Note: Modifying 'input' for the handler is not supported via middleware next() in this version.
  // Input transformation should be defined at the procedure level using .mapInput() if required.
  return next({
    context
  });
});

/**
 * Combine multiple middlewares into one
 * Simplified version that properly composes middlewares
 */
export function combineMiddlewares(...middlewares: Array<ReturnType<typeof o.middleware>>) {
  return o.middleware(async (options, input, output) => {
    const execute = async (
      index: number,
      currentContext: OrpcContext
    ): Promise<MiddlewareResult<OrpcContext, unknown>> => {
      if (index >= middlewares.length) {
        return options.next({ context: currentContext }) as unknown as MiddlewareResult<OrpcContext, unknown>;
      }

      const middleware = middlewares[index];

      // next must be a generic function to satisfy MiddlewareNextFn
      const next: MiddlewareNextFn<unknown> = <U extends Context = Record<never, never>>(
        ...args: [options?: { context?: U }] | [options: { context: U }]
      ) => {
        const nextOptions = args[0] as { context?: OrpcContext } | undefined;
        const nextContext = nextOptions?.context ?? currentContext;
        return execute(index + 1, nextContext) as unknown as MiddlewareResult<U, unknown>;
      };

      return middleware(
        {
          ...options,
          context: currentContext,
          next
        },
        input,
        output
      ) as Promise<MiddlewareResult<OrpcContext, unknown>>;
    };

    return execute(0, options.context);
  });
}

// Add SECURITY to LOGGER_CATEGORIES if not already there
// Update your logger.ts to include:
export const LOGGER_CATEGORIES_EXTENDED = {
  ...LOGGER_CATEGORIES,
  SECURITY: ["security"]
} as const;
