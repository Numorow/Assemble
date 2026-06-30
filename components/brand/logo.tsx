import { cn } from "@/lib/utils";

const SIZES = {
  sm: "h-7 w-7 rounded-md p-1",
  md: "h-8 w-8 rounded-lg p-1.5",
  lg: "h-14 w-14 rounded-2xl p-2.5",
} as const;

/** The Assemble hero mark in a gold brand badge. Drop-in for the old "A" badges. */
export function Logo({
  size = "md",
  className,
}: {
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center bg-primary",
        SIZES[size],
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assemble-logo.png"
        alt="Assemble"
        className="h-full w-full object-contain"
      />
    </span>
  );
}
