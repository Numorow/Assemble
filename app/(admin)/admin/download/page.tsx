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

// Public binaries-only releases repo (not the private code repo). Must match
// desktop/electron-builder.yml's `publish` block.
const RELEASES_OWNER = "Numorow";
const RELEASES_REPO = "kyronassemble-releases";
const RELEASES_PAGE = `https://github.com/${RELEASES_OWNER}/${RELEASES_REPO}/releases/latest`;

function releaseAssetUrl(filename: string) {
  return `https://github.com/${RELEASES_OWNER}/${RELEASES_REPO}/releases/latest/download/${filename}`;
}

type LatestRelease = { tag: string | null; assets: Set<string> };

/**
 * Which installers are actually published yet. The Mac build publishes first
 * and Windows follows via CI, so a platform's button only goes live once its
 * asset exists — never a dead link. Cached 5 min so admins hitting the page
 * don't hammer the GitHub API. Any error / no release → empty set → the page
 * shows "coming soon" and falls back to the releases page link.
 */
async function fetchLatestRelease(): Promise<LatestRelease> {
  try {
    const res = await fetch(
      `https://api.github.com/repos/${RELEASES_OWNER}/${RELEASES_REPO}/releases/latest`,
      { headers: { Accept: "application/vnd.github+json" }, next: { revalidate: 300 } },
    );
    if (!res.ok) return { tag: null, assets: new Set() };
    const data = (await res.json()) as {
      tag_name?: string;
      assets?: { name: string }[];
    };
    return {
      tag: data.tag_name ?? null,
      assets: new Set((data.assets ?? []).map((a) => a.name)),
    };
  } catch {
    return { tag: null, assets: new Set() };
  }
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
    asset: "Assemble-mac.dmg",
    cta: "Download for Mac (.dmg)",
  },
  {
    id: "windows" as const,
    name: "Windows",
    description: "Windows 10 or later (64-bit).",
    asset: "Assemble-win.exe",
    cta: "Download for Windows (.exe)",
  },
];

export default async function DownloadPage() {
  const userAgent = (await headers()).get("user-agent") ?? "";
  const detected = detectOs(userAgent);
  const { tag, assets } = await fetchLatestRelease();
  const anyAvailable = assets.size > 0;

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

      {!anyAvailable && (
        <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
          The desktop app is being prepared and will be available here shortly.
          Check back soon.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {PLATFORMS.map((p) => {
          const available = assets.has(p.asset);
          return (
            <Card
              key={p.id}
              className={available && p.id === detected ? "border-primary" : undefined}
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Monitor className="h-4 w-4" />
                  {p.name}
                  {available && p.id === detected && (
                    <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                      Recommended
                    </span>
                  )}
                </CardTitle>
                <CardDescription>{p.description}</CardDescription>
              </CardHeader>
              <CardContent>
                {available ? (
                  <Button asChild className="w-full">
                    <a href={releaseAssetUrl(p.asset)}>{p.cta}</a>
                  </Button>
                ) : (
                  <Button disabled className="w-full">
                    Coming soon
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        After installing, sign in the same way you do in the browser. The app
        keeps running in your system tray/menu bar when you close its window —
        use the tray icon&apos;s Quit option to fully exit.
        {" "}
        <a
          href={RELEASES_PAGE}
          className="underline underline-offset-4 hover:text-foreground"
        >
          All releases{tag ? ` (latest: ${tag})` : ""}
        </a>
        .
      </p>
    </div>
  );
}
