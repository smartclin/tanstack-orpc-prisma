import * as Sentry from "@sentry/node";

Sentry.init({
  dsn:
    process.env.VITE_SENTRY_DSN ??
    "https://ffd6996edd04a4748870656de01a8a8a@o4508922438156288.ingest.us.sentry.io/4511324366569472",
  environment: process.env.NODE_ENV ?? "development",

  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,

  // Enable Spotlight for local development
  spotlight: process.env.NODE_ENV === "development",

  // Attach user IP and request headers to events
  sendDefaultPii: true,

  // Enable structured logs
  enableLogs: true,

  integrations: [
    Sentry.onUncaughtExceptionIntegration({ exitEvenIfOtherHandlersAreRegistered: false }),
    Sentry.onUnhandledRejectionIntegration({ mode: "warn" })
  ],

  beforeSend(event, hint) {
    if (hint?.originalException) {
      console.log("[Sentry] Processing error:", hint.originalException);
    }
    // Remove sensitive headers
    if (event.request?.headers) {
      delete event.request.headers.authorization;
      delete event.request.headers["x-api-key"];
    }
    // Sanitize medical PII
    if (event.extra?.patientData) {
      event.extra.patientData = {
        ...event.extra.patientData,
        ssn: "[REDACTED]",
        medicalId: "[REDACTED]",
        parentName: "[REDACTED]"
      };
    }
    return event;
  },

  ignoreErrors: ["Non-Error promise rejection captured"]
});
