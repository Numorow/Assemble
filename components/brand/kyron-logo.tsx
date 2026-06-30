/* eslint-disable @next/next/no-img-element -- small pre-optimized brand wordmark PNGs */
import { cn } from "@/lib/utils";

/**
 * Kyron Event Solutions wordmark — black on light, white on dark.
 * Assemble is an internal Kyron tool, so this appears as supporting branding.
 */
export function KyronLogo({
  className,
  tone = "auto",
}: {
  className?: string;
  /** "auto" follows the theme; "onDark"/"onLight" force the variant for fixed surfaces (e.g. the always-charcoal sidebar). */
  tone?: "auto" | "onDark" | "onLight";
}) {
  if (tone === "onDark") {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src="/kyron-logo-dark.png"
        alt="Kyron Event Solutions"
        className={cn("w-auto", className)}
      />
    );
  }
  if (tone === "onLight") {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src="/kyron-logo.png"
        alt="Kyron Event Solutions"
        className={cn("w-auto", className)}
      />
    );
  }
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/kyron-logo.png"
        alt="Kyron Event Solutions"
        className={cn("block w-auto dark:hidden", className)}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/kyron-logo-dark.png"
        alt="Kyron Event Solutions"
        className={cn("hidden w-auto dark:block", className)}
      />
    </>
  );
}
