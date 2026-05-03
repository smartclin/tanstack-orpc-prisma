import * as Sentry from "@sentry/tanstackstart-react";
import { createRouter as createTanStackRouter } from "@tanstack/react-router";
import { setupRouterSsrQueryIntegration } from "@tanstack/react-router-ssr-query";
import { useEffect } from "react";

import { getContext } from "./integrations/tanstack-query/root-provider";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const context = getContext();

  const router = createTanStackRouter({
    routeTree,
    context,
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    defaultPendingComponent: () => <div>Loading...</div>,
    defaultErrorComponent: ({ error }) => {
      useEffect(() => {
        Sentry.captureException(error);
      }, [error]);

      return <div className='p-4 text-red-500'>An unexpected error occurred.</div>;
    }
  });

  // Single Sentry.init(), client-side only, AFTER router creation
  if (typeof window !== "undefined") {
    Sentry.init({
      dsn:
        import.meta.env.VITE_SENTRY_DSN ??
        "https://ffd6996edd04a4748870656de01a8a8a@o4508922438156288.ingest.us.sentry.io/4511324366569472",
      tracesSampleRate: 1.0,
      sendDefaultPii: true,

      integrations: [
        // ✅ Must be passed here, after router is created
        Sentry.tanstackRouterBrowserTracingIntegration(router),
        Sentry.replayIntegration({
          maskAllText: true, // HIPAA: mask sensitive medical text
          blockAllMedia: true, // HIPAA: block patient images/videos
          maskAllInputs: true // HIPAA: mask form inputs
        }),
        Sentry.browserProfilingIntegration()
      ],

      initialScope: {
        tags: {
          app: "smart-clinic",
          version: import.meta.env.VITE_APP_VERSION
        }
      },

      // HIPAA: don't send patient data URLs to Sentry
      denyUrls: [/\/patient\/\d+\/medical-records/, /\/api\/vitals/, /\/api\/patients/],

      ignoreErrors: [
        "ResizeObserver loop limit exceeded",
        "Non-Error promise rejection captured",
        "NetworkError",
        "AbortError"
      ]
    });
  }

  setupRouterSsrQueryIntegration({ router, queryClient: context.queryClient });

  return router;
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
