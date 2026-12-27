"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import RouteError from "@/components/ui/RouteError";

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    Sentry.captureException(error);
  }, [error]);
  return <RouteError error={error} reset={reset} />;
}
