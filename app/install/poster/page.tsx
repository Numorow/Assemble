import type { Metadata } from "next";
import { PrintButton } from "@/components/pwa/print-button";

export const metadata: Metadata = {
  title: "Install Poster",
  description:
    "Printable A4 poster — scan the QR code to get the Assemble crew app on your phone.",
};

const CHARCOAL = "#1a1816";
const GOLD = "#fcd700";

const STEPS: [string, string][] = [
  ["1", "Point your phone camera at the code"],
  ["2", "Tap the link that pops up"],
  ["3", "Choose “Add to Home Screen”"],
];

/**
 * Print-ready A4 poster for the office / event check-in table. Public route
 * (middleware only gates /admin and /app). Reuses the app icon tile, the
 * committed install QR, and the Kyron wordmark — no new assets or deps.
 * Open it and use the browser's Print → Save as PDF for a clean vector output.
 */
export default function InstallPosterPage() {
  return (
    <main className="flex min-h-screen justify-center bg-neutral-100 py-8 print:block print:bg-white print:py-0">
      {/* Scoped print rules — only apply while this page is what's being printed. */}
      <style
        dangerouslySetInnerHTML={{
          __html: `@page { size: A4; margin: 0; } @media print { html, body { background: #fff; } }`,
        }}
      />
      <PrintButton />

      <div
        className="flex h-[297mm] w-[210mm] flex-col items-center bg-white px-[18mm] py-[18mm] text-center shadow-xl [-webkit-print-color-adjust:exact] [print-color-adjust:exact] print:shadow-none"
        style={{ color: CHARCOAL }}
      >
        {/* Brand lockup — the real app "A" mark (white, on a charcoal chip so it
            reads on white) — matches the app logo + home-screen icon. */}
        <div className="flex flex-col items-center gap-4">
          <div className="grid h-[120px] w-[120px] place-items-center rounded-[26px] bg-[#1e1c1a]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assemble-mark.png" alt="" width={78} height={80} className="h-20 w-auto" />
          </div>
          <div className="text-2xl font-bold uppercase tracking-[0.4em]">Assemble</div>
        </div>

        {/* Headline */}
        <div className="mt-12">
          <h1 className="text-[44px] font-extrabold leading-[1.05]">
            Get the Assemble app
          </h1>
          <p className="mt-3 text-xl text-neutral-500">
            Your roster, clock-in and team chat — on your phone.
          </p>
        </div>

        {/* QR */}
        <div
          className="mt-10 rounded-2xl border-[3px] p-5"
          style={{ borderColor: CHARCOAL }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/install-qr.svg"
            alt="QR code linking to kyronassemble.app/install"
            width={300}
            height={300}
            className="h-[300px] w-[300px]"
          />
        </div>

        {/* Scan prompt + URL */}
        <p className="mt-7 text-2xl font-semibold">Scan to install — no app store needed</p>
        <p className="mt-2 text-lg font-medium">
          or visit{" "}
          <span
            className="font-bold"
            style={{ boxShadow: `inset 0 -0.35em 0 ${GOLD}` }}
          >
            kyronassemble.app/install
          </span>
        </p>

        {/* Steps */}
        <div className="mt-11 flex w-full items-start justify-center gap-10">
          {STEPS.map(([n, text]) => (
            <div key={n} className="flex max-w-[48mm] flex-col items-center gap-2.5">
              <span
                className="grid h-10 w-10 place-items-center rounded-full text-lg font-bold"
                style={{ backgroundColor: GOLD, color: CHARCOAL }}
              >
                {n}
              </span>
              <span className="text-sm leading-snug text-neutral-600">{text}</span>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="mt-auto flex flex-col items-center gap-2 pt-12">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/kyron-logo.png"
            alt="Kyron Events"
            width={150}
            height={46}
            className="h-8 w-auto opacity-90"
          />
          <p className="text-[11px] uppercase tracking-[0.25em] text-neutral-400">
            Kyron Events · Crew app
          </p>
        </div>
      </div>
    </main>
  );
}
