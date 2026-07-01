import { cn } from "@/lib/utils";

const SIZES = {
  sm: "h-[45px]",
  md: "h-[64px]",
  lg: "h-[140px]",
} as const;

/** The Assemble hero lockup — icon + wordmark combined, transparent background. */
export function Logo({
  size = "md",
  className,
}: {
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/assemble-logo.png"
      alt="Assemble"
      className={cn("w-auto shrink-0 object-contain", SIZES[size], className)}
    />
  );
}
