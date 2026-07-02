import { cn } from "@/lib/utils";

const SIZES = {
  sm: { mark: "h-[30px]", text: "text-[12px] tracking-[0.26em]" },
  // wordmark yields to nav items on narrow desktop headers
  md: { mark: "h-[38px]", text: "hidden text-[15px] tracking-[0.3em] lg:inline" },
  lg: { mark: "h-[112px]", text: "text-[22px] tracking-[0.42em] -mr-[0.42em]" },
} as const;

/**
 * The Assemble lockup — white "A" mark + wordmark. Built for the app's dark
 * chrome (charcoal headers and auth screens); the mark is white-on-transparent.
 * `lg` stacks the wordmark under the mark (auth heroes); `sm`/`md` run inline.
 */
export function Logo({
  size = "md",
  className,
}: {
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const s = SIZES[size];
  const stacked = size === "lg";
  return (
    <span
      className={cn(
        "flex shrink-0 items-center",
        stacked ? "flex-col gap-3.5" : "flex-row gap-2.5",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/assemble-mark.png"
        alt="Assemble"
        className={cn("w-auto shrink-0 object-contain", s.mark)}
      />
      <span
        aria-hidden
        className={cn(
          "select-none font-semibold uppercase leading-none text-white",
          s.text,
        )}
      >
        Assemble
      </span>
    </span>
  );
}
