import type { Metadata } from "next";
import { Card, CardContent } from "@/components/ui/card";
import { Logo } from "@/components/brand/logo";
import { KyronLogo } from "@/components/brand/kyron-logo";
import { InstallGuide } from "@/components/pwa/install-guide";

export const metadata: Metadata = {
  title: "Install the App",
  description:
    "Add Assemble to your phone — your roster, clock-in and team chat, one tap away.",
};

export default function InstallPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-sidebar px-4 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo size="lg" />
        <p className="mt-5 text-sm text-sidebar-foreground/85">
          Get the app on your phone — no app store needed.
        </p>
      </div>

      <Card className="w-full max-w-sm">
        <CardContent className="p-6">
          <InstallGuide />
        </CardContent>
      </Card>

      <div className="mt-8 flex flex-col items-center gap-2">
        <KyronLogo tone="onDark" className="h-6 opacity-90" />
        <p className="text-xs text-sidebar-foreground/70">
          An internal tool by Kyron Events · Internal use only
        </p>
      </div>
    </main>
  );
}
