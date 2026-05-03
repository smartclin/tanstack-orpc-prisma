# Sentry Integration Guide: Smart Clinic

This guide outlines the Sentry instrumentation for the Smart Clinic platform, built with TanStack Start. The implementation is optimized for HIPAA compliance and Bun compatibility.

## 1. Client-Side Instrumentation (`src/router.tsx`)

Client-side Sentry is initialized within `getRouter()` to ensure it has access to the router instance for advanced tracing.

### Key Features:
- **HIPAA Privacy**: Replay integration is configured to mask all text, inputs, and block media.
- **URL Filtering**: sensitive medical record URLs are denied from being sent to Sentry.
- **Browser Tracing**: uses `tanstackRouterBrowserTracingIntegration` for precise navigation timing.

```tsx
import * as Sentry from "@sentry/tanstackstart-react";

// Inside getRouter()
if (typeof window !== "undefined") {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    tunnel: "/tunnel", // Bypasses ad-blockers
    tracesSampleRate: 1.0,
    sendDefaultPii: true,
    integrations: [
      Sentry.tanstackRouterBrowserTracingIntegration(router),
      Sentry.replayIntegration({
        maskAllText: true,    // Mask sensitive medical text
        blockAllMedia: true,  // Block patient images
        maskAllInputs: true,  // Mask form inputs
      }),
      Sentry.browserProfilingIntegration(),
    ],
    // HIPAA: don't send patient data URLs to Sentry
    denyUrls: [/\/patient\/\d+\/medical-records/, /\/api\/vitals/],
  });
}
```

## 2. Server-Side Instrumentation (`instrument.server.mjs`)

The server-side SDK is initialized via the `--import` flag. 

### Bun Compatibility Warning:
`@sentry/profiling-node` (specifically `nodeProfilingIntegration`) currently crashes **Bun** on Linux due to unsupported libuv functions. We use a conditional check to disable it in Bun environments.

```javascript
import * as Sentry from "@sentry/node";
import { nodeProfilingIntegration } from "@sentry/profiling-node";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  integrations: [
    // Disable profiling in Bun for now due to uv_default_loop crash
    ...(process.versions.bun ? [] : [nodeProfilingIntegration()]),
    Sentry.onUncaughtExceptionIntegration(),
    Sentry.onUnhandledRejectionIntegration(),
  ],
  // Enable Spotlight for local development debugging
  spotlight: process.env.NODE_ENV === "development",
  beforeSend(event) {
    // Sanitize medical PII before sending
    if (event.extra?.patientData) {
      event.extra.patientData = { ...event.extra.patientData, ssn: "[REDACTED]" };
    }
    return event;
  },
});
```

## 3. Global Middleware (`src/start.ts`)

To capture errors from server functions and HTTP requests, Sentry middleware is registered in `createStart`.

```typescript
import {
  sentryGlobalFunctionMiddleware,
  sentryGlobalRequestMiddleware,
} from "@sentry/tanstackstart-react";

export const startInstance = createStart(() => {
  return {
    // Sentry middleware MUST be first
    requestMiddleware: [sentryGlobalRequestMiddleware],
    functionMiddleware: [sentryGlobalFunctionMiddleware],
  };
});
```

## 4. Vite Plugin & Source Maps (`vite.config.ts`)

The `sentryTanstackStart` plugin handles source map uploads and automated instrumentation.

```typescript
import { sentryTanstackStart } from "@sentry/tanstackstart-react/vite";

export default defineConfig({
  plugins: [
    sentryTanstackStart({
      org: "smart-clinic-mz",
      project: "javascript-tanstackstart-react",
      authToken: process.env.SENTRY_AUTH_TOKEN,
    }),
    // ...
  ],
});
```

## 5. Local Debugging with Spotlight

[Sentry Spotlight](https://spotlightjs.com/) is enabled in development. It provides a "Sentry-like" dashboard directly in your browser's dev tools or a sidecar app, allowing you to see errors and traces locally without them being sent to the Sentry cloud.

1. Ensure `spotlight: true` is set in your config.
2. Run `npx spotlight` in a separate terminal.
3. Open your app and look for the Spotlight icon or visit `http://localhost:8969`.
