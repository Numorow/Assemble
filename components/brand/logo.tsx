import { cn } from "@/lib/utils";

const SIZES = {
  sm: "h-[45px] w-[45px]",
  md: "h-[51px] w-[51px]",
  lg: "h-[90px] w-[90px]",
} as const;

/** The Assemble hero mark — white on transparent, no badge. */
export function Logo({
  size = "md",
  tone = "auto",
  className,
}: {
  size?: keyof typeof SIZES;
  /** "auto" inverts to dark on light surfaces so it stays visible; "onDark" keeps it white for fixed-dark surfaces (e.g. the always-charcoal admin header). */
  tone?: "auto" | "onDark";
  className?: string;
}) {
  return (
    <span
      className={cn("grid shrink-0 place-items-center", SIZES[size], className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assemble-logo.png"
        alt="Assemble"
        className={cn(
          "h-full w-full object-contain",
          tone === "auto" && "invert dark:invert-0",
        )}
      />
    </span>
  );
}
