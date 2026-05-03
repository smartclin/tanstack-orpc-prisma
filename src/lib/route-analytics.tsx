// lib/route-analytics.ts
import * as Sentry from "@sentry/tanstackstart-react";
import { useEffect } from "react";

export function useRouteAnalytics(routeName: string, patientId?: string) {
  useEffect(() => {
    // Start span for route navigation
    const span = Sentry.startInactiveSpan({
      name: routeName,
      op: "route.navigation"
    });

    Sentry.getCurrentScope().update({
      tags: {
        route: routeName,
        ...(patientId ? { patientId } : {})
      }
    });

    return () => {
      span?.end();
    };
  }, [routeName, patientId]);
}

// Higher Order Component for route analytics
export function withRouteAnalytics<P extends object>(Component: React.ComponentType<P>, routeName: string) {
  return function WithRouteAnalytics(props: P) {
    useRouteAnalytics(routeName);
    return <Component {...props} />;
  };
}
