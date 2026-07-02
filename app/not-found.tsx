import Link from "next/link";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-sidebar px-4 py-10 text-center">
      <Logo size="lg" />
      <p className="mt-8 text-5xl font-bold tracking-tight text-white">404</p>
      <h1 className="mt-2 text-lg font-semibold text-white">Page not found</h1>
      <p className="mt-1 max-w-sm text-sm text-sidebar-foreground/80">
        That page doesn&apos;t exist or has moved. Let&apos;s get you back on track.
      </p>
      <Button asChild className="mt-6">
        <Link href="/">Back to Assemble</Link>
      </Button>
    </main>
  );
}
