"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

// Catches errors thrown by the root layout itself, which app/error.tsx can't
// (that boundary lives inside the layout). Kept minimal and self-contained —
// if the layout is broken, this shouldn't depend on anything that might be.
export default function GlobalError({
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

  return (
    <html lang="en">
      <body
        style={{
          display: "flex",
          minHeight: "100vh",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1rem",
          padding: "2.5rem 1rem",
          textAlign: "center",
          backgroundColor: "#1e1c1a",
          color: "#fff",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <h1 style={{ fontSize: "1.125rem", fontWeight: 600 }}>Assemble hit a problem</h1>
        <p style={{ maxWidth: "24rem", fontSize: "0.875rem", color: "rgba(255,255,255,0.7)" }}>
          Something went wrong loading the app. Try again, and if it keeps happening let
          the Kyron team know.
        </p>
        {error.digest && (
          <p style={{ fontFamily: "monospace", fontSize: "0.75rem", color: "rgba(255,255,255,0.5)" }}>
            Ref: {error.digest}
          </p>
        )}
        <button
          onClick={reset}
          style={{
            marginTop: "0.5rem",
            padding: "0.5rem 1.25rem",
            borderRadius: "0.5rem",
            backgroundColor: "#fcd700",
            color: "#1e1c1a",
            fontWeight: 600,
            border: "none",
            cursor: "pointer",
          }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
