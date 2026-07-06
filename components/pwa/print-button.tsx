"use client";

import { Printer } from "lucide-react";

/**
 * Screen-only trigger for the browser print dialog (used on the install poster).
 * Hidden from the printed output via `print:hidden`.
 */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="fixed right-4 top-4 z-10 inline-flex items-center gap-2 rounded-lg bg-[#1a1816] px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-black print:hidden"
    >
      <Printer className="h-4 w-4" />
      Print poster
    </button>
  );
}
