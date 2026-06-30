/**
 * Assemble emblem — crew assembling around a point. Drawn in `currentColor`
 * so it adapts to light/dark and sits on the gold brand badge.
 *
 * NOTE: this is a faithful placeholder. To use the official artwork, drop the
 * provided PNG at `public/assemble-logo.png` and swap this for an <img> in
 * components/brand/logo.tsx.
 */
export function AssembleMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      stroke="currentColor"
      role="img"
      aria-label="Assemble"
    >
      <circle cx="50" cy="50" r="45" strokeWidth="6" />
      <g strokeWidth="6" strokeLinecap="round">
        <path d="M50 27 V40 M50 60 V73 M27 50 H40 M60 50 H73" />
      </g>
      <circle cx="50" cy="50" r="7.5" fill="currentColor" stroke="none" />
      <g fill="currentColor" stroke="none">
        <circle cx="50" cy="15" r="6.5" />
        <circle cx="85" cy="50" r="6.5" />
        <circle cx="50" cy="85" r="6.5" />
        <circle cx="15" cy="50" r="6.5" />
      </g>
    </svg>
  );
}
