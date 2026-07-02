import * as Sentry from "@sentry/nextjs";

// Covers middleware.ts, which runs on the Edge runtime. Dormant until
// SENTRY_DSN is set — see sentry.server.config.ts for the same pattern.
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: !!process.env.SENTRY_DSN,
  tracesSampleRate: 0.2,
});
