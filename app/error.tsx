"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface to the browser console; wire to a reporter (e.g. Sentry) later.
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-sidebar px-4 py-10 text-center">
      <Logo size="lg" />
      <h1 className="mt-8 text-lg font-semibold text-white">Something went wrong</h1>
      <p className="mt-1 max-w-sm text-sm text-sidebar-foreground/80">
        An unexpected error occurred. Try again, and if it keeps happening let the
        Kyron team know.
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-xs text-sidebar-foreground/50">
          Ref: {error.digest}
        </p>
      )}
      <Button onClick={reset} className="mt-6">
        Try again
      </Button>
    </main>
  );
}
