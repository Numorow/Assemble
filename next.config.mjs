import { withSentryConfig } from "@sentry/nextjs";

/** @type {import('next').NextConfig} */
const SUPABASE_ORIGIN = "https://llflmhsvlbvehwetmcpc.supabase.co";
// Only true once Kyle sets a DSN — keeps the CSP unchanged until then, and
// self-activates the moment Sentry is turned on (same redeploy, no 2nd edit).
const SENTRY_CONFIGURED = !!(process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN);
const SENTRY_ORIGINS = "https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io";

// Next.js dev mode's Fast Refresh runtime evaluates code via eval(), which a
// strict script-src blocks — that's fine in production (this only affects
// `next dev`), but in dev it crashes the client bundle before it can
// hydrate. Allow 'unsafe-eval' outside production so local dev still works;
// the deployed app (production build) never gets this relaxation.
const isDev = process.env.NODE_ENV !== "production";

const csp = [
  `default-src 'self'`,
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' data: blob: ${SUPABASE_ORIGIN}`,
  `font-src 'self' data:`,
  `connect-src 'self' ${SUPABASE_ORIGIN} wss://llflmhsvlbvehwetmcpc.supabase.co${SENTRY_CONFIGURED ? ` ${SENTRY_ORIGINS}` : ""}`,
  `frame-ancestors 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  `object-src 'none'`,
].join("; ");

const nextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "geolocation=(self), camera=(), microphone=(), payment=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

// No-ops (skips source-map upload, returns nextConfig unmodified) when
// SENTRY_ORG/SENTRY_PROJECT/SENTRY_AUTH_TOKEN aren't set — Kyle's current
// state. Set them alongside the DSN vars to enable readable stack traces.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  webpack: { treeshake: { removeDebugLogging: true } },
});
