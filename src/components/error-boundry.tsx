import * as Sentry from "@sentry/tanstackstart-react";
import React from "react";

import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  patientId?: string;
  feature: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, { hasError: boolean; error: Error | null }> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Add medical context before capturing
    Sentry.withScope(scope => {
      scope.setTag("feature", this.props.feature);
      scope.setTag("error_boundary", "medical");

      if (this.props.patientId) {
        scope.setContext("patient", {
          id: this.props.patientId,
          timestamp: new Date().toISOString()
        });
      }

      scope.setContext("error_info", {
        componentStack: errorInfo.componentStack,
        feature: this.props.feature
      });

      // Set severity based on error type
      if (error.message.includes("patient data")) {
        scope.setLevel("fatal" as Sentry.SeverityLevel);
      } else if (error.message.includes("validation")) {
        scope.setLevel("warning" as Sentry.SeverityLevel);
      } else {
        scope.setLevel("error" as Sentry.SeverityLevel);
      }

      Sentry.captureException(error);
    });

    // Log to your internal audit system
    console.error(`Medical error in ${this.props.feature}:`, error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Card className='mx-auto mt-20 max-w-md'>
          <CardHeader>
            <CardTitle className='text-red-600'>Medical System Error</CardTitle>
          </CardHeader>
          <CardContent>
            <p className='mb-4 text-stone-600'>
              An error occurred while processing patient data. Our team has been notified. Please refresh the page or
              contact support if the issue persists.
            </p>
            <Button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.reload();
              }}
            >
              Retry
            </Button>
            <Button
              className='ml-2'
              onClick={() => {
                Sentry.showReportDialog({
                  eventId: Sentry.captureException(this.state.error!),
                  title: "Report Medical Error",
                  subtitle: "Please describe what happened",
                  subtitle2: "Patient safety is our priority"
                });
              }}
              variant='outline'
            >
              Report Error
            </Button>
          </CardContent>
        </Card>
      );
    }

    return this.props.children;
  }
}

export const MySentryWrappedErrorBoundary = Sentry.withErrorBoundary(ErrorBoundary, {
  // ... sentry error wrapper options
});
