"use client";

import { Card, CardContent } from "@/components/ui/card";
import { PresenceAvatar } from "@/components/ui/presence-avatar";
import { useAdminPresence, type PresenceUser } from "@/lib/presence/use-admin-presence";
import type { TeamMember } from "@/lib/queries/team";

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function memberName(m: { full_name: string | null; preferred_name: string | null }) {
  return m.preferred_name || m.full_name || "Unnamed";
}

export function TeamPresence({
  roster,
  self,
}: {
  roster: TeamMember[];
  self: PresenceUser;
}) {
  const online = useAdminPresence(self);

  return (
    <Card>
      <CardContent className="p-4">
        <h2 className="text-sm font-semibold">Team</h2>
        <p className="text-xs text-muted-foreground">Who&apos;s online right now</p>
        <div className="mt-3 flex flex-wrap gap-4">
          {roster.map((m) => {
            const name = memberName(m);
            return (
              <div key={m.user_id} className="flex flex-col items-center gap-1">
                <PresenceAvatar
                  online={m.user_id === self.user_id || online.has(m.user_id)}
                  name={name}
                  avatarUrl={m.avatar_url}
                  initials={initialsOf(name)}
                  className="h-11 w-11"
                />
                <span className="max-w-[4.5rem] truncate text-center text-xs text-muted-foreground">
                  {name}
                </span>
              </div>
            );
          })}
          {roster.length === 0 && (
            <p className="text-sm text-muted-foreground">No other admins yet.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
