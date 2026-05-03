// src/lib/logger.ts
import { configure, getConsoleSink, getLogger, type LogLevel } from "@logtape/logtape";
import { getSentrySink } from "@logtape/sentry"; // Import the sink
import { defu } from "defu";

// Environment detection
const isDev = process.env.NODE_ENV === "development";
const isTest = process.env.NODE_ENV === "test";
const isProd = process.env.NODE_ENV === "production";

// Logger Categories - Organized by domain (mutable arrays for logtape compatibility)
export const LOGGER_CATEGORIES = {
  // Meta
  META: ["logtape", "meta"],
  CORE: ["core"],

  // Server categories
  SERVER: ["server"],
  SERVER_DB: ["server", "db"],
  SERVER_API: ["server", "api"],

  // Application domains
  APP: ["app"],
  ORPC: ["orpc"],
  ORPC_DB: ["orpc", "db"],
  ORPC_AUTH: ["orpc", "auth"],
  ORPC_RETRY: ["orpc", "retry"],

  // Clinical domains
  CLINICAL: ["clinical"],
  CLINICAL_PATIENT: ["clinical", "patient"],
  CLINICAL_APPOINTMENT: ["clinical", "appointment"],
  CLINICAL_PRESCRIPTION: ["clinical", "prescription"],
  CLINICAL_IMMUNIZATION: ["clinical", "immunization"],
  CLINICAL_GROWTH: ["clinical", "growth"],

  // Database
  PRISMA: ["prisma"],
  PRISMA_QUERY: ["prisma", "query"],
  PRISMA_ERROR: ["prisma", "error"],

  // HTTP
  HTTP: ["http"],
  HTTP_REQUEST: ["http", "request"],
  HTTP_RESPONSE: ["http", "response"],
  HTTP_ERROR: ["http", "error"],

  // Auth
  AUTH: ["auth"],
  BETTER_AUTH: ["better-auth"],
  AUTH_SESSION: ["auth", "session"],
  AUTH_USER: ["auth", "user"],

  // Security
  SECURITY: ["security"],
  SECURITY_AUDIT: ["security", "audit"],

  // Performance
  PERFORMANCE: ["performance"],
  PERFORMANCE_QUERY: ["performance", "query"],

  // Error tracking
  ERROR: ["error"],
  SENTRY: ["sentry"]
} as const;

// Sink names
export const LOGGER_SINKS = {
  CONSOLE: "console",
  FILE: "file",
  ERROR_FILE: "errorFile",
  AUDIT_FILE: "auditFile",
  PERF_FILE: "perfFile"
} as const;

// Log level configuration by environment
const getLogLevel = (categoryLevel: string): LogLevel => {
  if (isTest) return "error";
  if (isDev) {
    const devLevels: Record<string, LogLevel> = {
      trace: "debug",
      debug: "debug",
      info: "info"
    };
    return devLevels[categoryLevel] || "debug";
  }
  const prodLevels: Record<string, LogLevel> = {
    trace: "debug",
    debug: "info",
    info: "info",
    warn: "warning"
  };
  return prodLevels[categoryLevel] || "info";
};

// Get appropriate sinks based on environment
const getSinks = (sinkTypes: string[]): string[] => {
  const sinks: string[] = [];

  for (const type of sinkTypes) {
    switch (type) {
      case "console":
        sinks.push(LOGGER_SINKS.CONSOLE);
        break;
      case "file":
        if (isProd) sinks.push(LOGGER_SINKS.FILE);
        break;
      case "error":
        if (isProd) sinks.push(LOGGER_SINKS.ERROR_FILE);
        else if (isDev) sinks.push(LOGGER_SINKS.CONSOLE);
        break;
      case "audit":
        if (isProd) sinks.push(LOGGER_SINKS.AUDIT_FILE);
        break;
      case "perf":
        if (isProd) sinks.push(LOGGER_SINKS.PERF_FILE);
        break;
    }
  }

  // Always include console in development
  if (isDev && !sinks.includes(LOGGER_SINKS.CONSOLE) && sinkTypes.length > 0) {
    sinks.push(LOGGER_SINKS.CONSOLE);
  }

  return sinks;
};

// Default configuration - using only console sink for compatibility
const DEFAULT_CONFIG = {
  sinks: {
    [LOGGER_SINKS.CONSOLE]: getConsoleSink(),
    sentry: getSentrySink()
  },
  loggers: [
    // Meta logger - silent except warnings
    {
      category: [...LOGGER_CATEGORIES.META],
      lowestLevel: "warning" as LogLevel,
      sinks: [LOGGER_SINKS.CONSOLE]
    },
    // Core application logger
    {
      category: [...LOGGER_CATEGORIES.CORE],
      lowestLevel: getLogLevel("debug"),
      sinks: getSinks(["console"])
    },
    // Server logger
    {
      category: [...LOGGER_CATEGORIES.SERVER],
      lowestLevel: getLogLevel("debug"),
      sinks: getSinks(["console"])
    },
    // ORPC logger
    {
      category: [...LOGGER_CATEGORIES.ORPC],
      lowestLevel: getLogLevel("debug"),
      sinks: getSinks(["console"])
    },
    // ORPC Database operations
    {
      category: [...LOGGER_CATEGORIES.ORPC_DB],
      lowestLevel: getLogLevel("debug"),
      sinks: getSinks(["console"])
    },
    // ORPC Auth operations
    {
      category: [...LOGGER_CATEGORIES.ORPC_AUTH],
      lowestLevel: getLogLevel("info"),
      sinks: getSinks(["console"])
    },
    // Clinical operations
    {
      category: [...LOGGER_CATEGORIES.CLINICAL],
      lowestLevel: getLogLevel("info"),
      sinks: getSinks(["console"])
    },
    // Patient operations
    {
      category: [...LOGGER_CATEGORIES.CLINICAL_PATIENT],
      lowestLevel: getLogLevel("info"),
      sinks: getSinks(["console"])
    },
    // Appointment operations
    {
      category: [...LOGGER_CATEGORIES.CLINICAL_APPOINTMENT],
      lowestLevel: getLogLevel("info"),
      sinks: getSinks(["console"])
    },
    // Prescription operations
    {
      category: [...LOGGER_CATEGORIES.CLINICAL_PRESCRIPTION],
      lowestLevel: getLogLevel("info"),
      sinks: getSinks(["console"])
    },
    // Immunization operations
    {
      category: [...LOGGER_CATEGORIES.CLINICAL_IMMUNIZATION],
      lowestLevel: getLogLevel("info"),
      sinks: getSinks(["console"])
    },
    // Growth operations
    {
      category: [...LOGGER_CATEGORIES.CLINICAL_GROWTH],
      lowestLevel: getLogLevel("info"),
      sinks: getSinks(["console"])
    },
    // Prisma logger
    {
      category: [...LOGGER_CATEGORIES.PRISMA],
      lowestLevel: getLogLevel("warn"),
      sinks: getSinks(["console"])
    },
    // Prisma query logger (only in dev)
    {
      category: [...LOGGER_CATEGORIES.PRISMA_QUERY],
      lowestLevel: isDev ? ("debug" as LogLevel) : ("error" as LogLevel),
      sinks: getSinks(isDev ? ["console"] : [])
    },
    // Prisma error logger
    {
      category: [...LOGGER_CATEGORIES.PRISMA_ERROR],
      lowestLevel: "error" as LogLevel,
      sinks: getSinks(["console"])
    },
    // HTTP logger
    {
      category: [...LOGGER_CATEGORIES.HTTP],
      lowestLevel: getLogLevel("info"),
      sinks: getSinks(["console"])
    },
    // HTTP request logger
    {
      category: [...LOGGER_CATEGORIES.HTTP_REQUEST],
      lowestLevel: isDev ? ("debug" as LogLevel) : ("info" as LogLevel),
      sinks: getSinks(["console"])
    },
    // HTTP error logger
    {
      category: [...LOGGER_CATEGORIES.HTTP_ERROR],
      lowestLevel: "error" as LogLevel,
      sinks: getSinks(["console"])
    },
    // Auth logger
    {
      category: [...LOGGER_CATEGORIES.AUTH],
      lowestLevel: getLogLevel("info"),
      sinks: getSinks(["console"])
    },
    // Better Auth logger
    {
      category: [...LOGGER_CATEGORIES.BETTER_AUTH],
      lowestLevel: getLogLevel("info"),
      sinks: getSinks(["console"])
    },
    // Security logger
    {
      category: [...LOGGER_CATEGORIES.SECURITY],
      lowestLevel: "warn" as LogLevel,
      sinks: getSinks(["console"])
    },
    // Performance logger
    {
      category: [...LOGGER_CATEGORIES.PERFORMANCE],
      lowestLevel: isDev ? ("debug" as LogLevel) : ("info" as LogLevel),
      sinks: getSinks(["console"])
    },
    // Error logger
    {
      category: [...LOGGER_CATEGORIES.ERROR],
      lowestLevel: "error" as LogLevel,
      sinks: getSinks(["console"])
    }
  ],
  reset: true
};

let isConfigured = false;
let configPromise: Promise<void> | null = null;

/**
 * Configure the logger with optional user configuration
 * This is idempotent - can be called multiple times safely
 */
export async function configureLogger(userConfig: Partial<typeof DEFAULT_CONFIG> = {}): Promise<void> {
  // Return existing promise if configuration is in progress
  if (configPromise) {
    await configPromise;
    return;
  }

  // Skip if already configured
  if (isConfigured) {
    return;
  }

  // Skip configuration in browser environment
  if (typeof window !== "undefined") {
    isConfigured = true;
    return;
  }

  // Start configuration
  configPromise = (async () => {
    try {
      const mergedConfig = defu(userConfig, DEFAULT_CONFIG);
      await configure(mergedConfig);
      isConfigured = true;

      // Log successful initialization (only in dev/prod, not test)
      if (!isTest && isConfigured) {
        const logger = getLogger([...LOGGER_CATEGORIES.CORE]);
        logger.info("Logger initialized", {
          environment: process.env.NODE_ENV,
          isDev,
          isProd,
          timestamp: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error("Failed to initialize logger:", error);
      // Fallback to console logger
      isConfigured = true;
    } finally {
      configPromise = null;
    }
  })();

  await configPromise;
}

/**
 * Get a logger instance for a specific category
 */
export function createLogger(category: string[]): ReturnType<typeof getLogger> {
  if (!isConfigured && !isTest && typeof window === "undefined") {
    // Sync initialization for immediate use
    configureLogger().catch(console.error);
  }
  return getLogger(category);
}

// Re-export getLogger for direct use
export { getLogger };

// Default logger instance
export const logger = createLogger([...LOGGER_CATEGORIES.APP]);

// Convenience logging functions with structured logging support
export const log = {
  /**
   * Debug level logging - detailed information for debugging
   */
  debug: (message: string, context?: Record<string, unknown>): void => {
    logger.debug(message, context);
  },

  /**
   * Info level logging - general application events
   */
  info: (message: string, context?: Record<string, unknown>): void => {
    logger.info(message, context);
  },

  /**
   * Warn level logging - warning conditions
   */
  warn: (message: string, context?: Record<string, unknown>): void => {
    logger.warn(message, context);
  },

  /**
   * Error level logging - error conditions
   */
  error: (message: string, context?: Record<string, unknown>): void => {
    logger.error(message, context);
  },

  /**
   * Trace level logging - very detailed tracing
   */
  trace: (message: string, context?: Record<string, unknown>): void => {
    logger.debug(`[TRACE] ${message}`, context);
  },

  /**
   * Fatal level logging - critical errors that may cause application exit
   */
  fatal: (message: string, context?: Record<string, unknown>): void => {
    logger.error(`[FATAL] ${message}`, context);
  }
};

// Domain-specific loggers for better organization
export const domainLoggers = {
  /**
   * Clinical operations logger
   */
  clinical: {
    debug: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.CLINICAL]).debug(message, context),
    info: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.CLINICAL]).info(message, context),
    warn: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.CLINICAL]).warn(message, context),
    error: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.CLINICAL]).error(message, context)
  },

  /**
   * Security operations logger
   */
  security: {
    info: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.SECURITY]).info(message, context),
    warn: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.SECURITY]).warn(message, context),
    error: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.SECURITY]).error(message, context)
  },

  /**
   * Performance monitoring logger
   */
  performance: {
    debug: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.PERFORMANCE]).debug(message, context),
    info: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.PERFORMANCE]).info(message, context),
    warn: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.PERFORMANCE]).warn(message, context)
  },

  /**
   * Database operations logger
   */
  database: {
    debug: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.PRISMA]).debug(message, context),
    info: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.PRISMA]).info(message, context),
    error: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.PRISMA_ERROR]).error(message, context)
  },

  /**
   * Authentication logger
   */
  auth: {
    info: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.AUTH]).info(message, context),
    warn: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.AUTH]).warn(message, context),
    error: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.AUTH]).error(message, context)
  },

  /**
   * HTTP request logger
   */
  http: {
    debug: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.HTTP_REQUEST]).debug(message, context),
    info: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.HTTP]).info(message, context),
    error: (message: string, context?: Record<string, unknown>) =>
      createLogger([...LOGGER_CATEGORIES.HTTP_ERROR]).error(message, context)
  }
};

// Performance monitoring helper
export function measurePerformance<T>(
  operationName: string,
  fn: () => Promise<T> | T,
  context?: Record<string, unknown>
): Promise<T> | T {
  const startTime = performance.now();
  const perfLogger = createLogger([...LOGGER_CATEGORIES.PERFORMANCE]);

  const logResult = (duration: number, success: boolean, error?: Error) => {
    const logContext = {
      operation: operationName,
      durationMs: Math.round(duration * 100) / 100,
      success,
      ...context
    };

    if (error) {
      perfLogger.warn(`Performance issue - ${operationName} took ${logContext.durationMs}ms`, {
        ...logContext,
        error: error.message
      });
    } else {
      if (duration > 1000) {
        perfLogger.warn(`Slow operation - ${operationName} took ${logContext.durationMs}ms`, logContext);
      } else if (duration > 100) {
        perfLogger.debug(`Moderate operation - ${operationName} took ${logContext.durationMs}ms`, logContext);
      } else {
        perfLogger.debug(`${operationName} completed in ${logContext.durationMs}ms`, logContext);
      }
    }
  };

  try {
    const result = fn();
    if (result instanceof Promise) {
      return result
        .then(value => {
          const duration = performance.now() - startTime;
          logResult(duration, true);
          return value;
        })
        .catch(error => {
          const duration = performance.now() - startTime;
          logResult(duration, false, error);
          throw error;
        });
    }

    const duration = performance.now() - startTime;
    logResult(duration, true);
    return result;
  } catch (error) {
    const duration = performance.now() - startTime;
    logResult(duration, false, error as Error);
    throw error;
  }
}

// Initialize logger on import in non-test environments
if (!isTest && typeof window === "undefined") {
  configureLogger().catch(console.error);
}

export type { LogLevel };
export type Logger = ReturnType<typeof getLogger>;
