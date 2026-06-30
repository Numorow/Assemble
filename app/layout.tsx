import type { Metadata, Viewport } from "next";
import { Poppins, Anton } from "next/font/google";
import { cn } from "@/lib/utils";
import { Providers } from "./providers";
import { PWARegister } from "@/components/pwa/pwa-register";
import "./globals.css";

// Kyron brand fonts — Poppins (body/UI) + Anton (display wordmark)
const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const anton = Anton({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Assemble — by Kyron", template: "%s · Assemble" },
  description:
    "Crew. Rosters. Timesheets. Payroll-ready. Kyron's internal workforce platform.",
  applicationName: "Assemble",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Assemble",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#1e1c1a",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={cn(
          poppins.variable,
          anton.variable,
          "font-sans antialiased",
        )}
      >
        <Providers>{children}</Providers>
        <PWARegister />
      </body>
    </html>
  );
}
