import { headers } from "next/headers";
import { Monitor } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Desktop app" };

// Must match desktop/electron-builder.yml's `publish` block. This is the
// public binaries-only releases repo, not the private code repo — see the
// comment there for why they're split.
const RELEASES_OWNER = "Numorow";
const RELEASES_REPO = "kyronassemble-releases";

function releaseUrl(filename: string) {
  return `https://github.com/${RELEASES_OWNER}/${RELEASES_REPO}/releases/latest/download/${filename}`;
}

function detectOs(userAgent: string): "mac" | "windows" | "other" {
  const ua = userAgent.toLowerCase();
  if (ua.includes("mac os") || ua.includes("macintosh")) return "mac";
  if (ua.includes("windows")) return "windows";
  return "other";
}

const PLATFORMS = [
  {
    id: "mac" as const,
    name: "Mac",
    description: "macOS 12 or later. Universal build (Apple Silicon + Intel).",
    href: releaseUrl("Assemble-mac.dmg"),
    cta: "Download for Mac (.dmg)",
  },
  {
    id: "windows" as const,
    name: "Windows",
    description: "Windows 10 or later (64-bit).",
    href: releaseUrl("Assemble-win.exe"),
    cta: "Download for Windows (.exe)",
  },
];

export default async function DownloadPage() {
  const userAgent = (await headers()).get("user-agent") ?? "";
  const detected = detectOs(userAgent);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Desktop app</h1>
        <p className="text-sm text-muted-foreground">
          A persistent desktop app for admins — it stays signed in and
          connected in the background, so live presence, notifications, and
          chat keep working without a browser tab open.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {PLATFORMS.map((p) => (
          <Card key={p.id} className={p.id === detected ? "border-primary" : undefined}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Monitor className="h-4 w-4" />
                {p.name}
                {p.id === detected && (
                  <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    Recommended
                  </span>
                )}
              </CardTitle>
              <CardDescription>{p.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild className="w-full">
                <a href={p.href}>{p.cta}</a>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        After installing, sign in the same way you do in the browser. The app
        keeps running in your system tray/menu bar when you close its window
        — use the tray icon&apos;s Quit option to fully exit.
      </p>
    </div>
  );
}
