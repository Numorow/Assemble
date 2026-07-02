import * as Sentry from "@sentry/nextjs";

// Dormant until SENTRY_DSN is set (e.g. once Kyle creates a free Sentry
// project) — with no dsn, the SDK's client no-ops and this has zero effect.
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: !!process.env.SENTRY_DSN,
  tracesSampleRate: 0.2,
});
