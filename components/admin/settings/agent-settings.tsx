"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { updateAgentSetting } from "@/lib/actions/agent";
import type { AgentSettings } from "@/lib/agent/settings";

const ROWS: {
  key: string;
  label: string;
  description: string;
  field: keyof Pick<AgentSettings, "enabled" | "characterEnabled" | "emailAdminsEnabled">;
}[] = [
  {
    key: "agent_enabled",
    label: "Enable Kyro",
    description:
      "The Kyro assistant for super admins and admins: the floating panel, the /admin/agent page, and @kyro replies in chat rooms it's been added to.",
    field: "enabled",
  },
  {
    key: "agent_character_enabled",
    label: "Show the animated character",
    description:
      "Kyro appears as the little gold character bottom-right. Off = a plain button instead (the assistant still works).",
    field: "characterEnabled",
  },
  {
    key: "agent_email_admins_enabled",
    label: "Kyro may email admins",
    description:
      "Allows the email_admins tool — e.g. confirmation summaries after big actions. Off = the tool always refuses.",
    field: "emailAdminsEnabled",
  },
];

export function AgentSettingsCard({
  initial,
  canManage,
}: {
  initial: AgentSettings;
  canManage: boolean;
}) {
  const [values, setValues] = useState({
    enabled: initial.enabled,
    characterEnabled: initial.characterEnabled,
    emailAdminsEnabled: initial.emailAdminsEnabled,
  });
  const [, start] = useTransition();

  function toggle(key: string, field: (typeof ROWS)[number]["field"], next: boolean) {
    setValues((v) => ({ ...v, [field]: next })); // optimistic
    start(async () => {
      const res = await updateAgentSetting(key, next);
      if (res.error) {
        setValues((v) => ({ ...v, [field]: !next }));
        toast.error(res.error);
      }
    });
  }

  return (
    <div className="divide-y rounded-lg border bg-background">
      {ROWS.map((row) => (
        <div key={row.key} className="flex items-start justify-between gap-4 p-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium">{row.label}</p>
            <p className="text-xs text-muted-foreground">{row.description}</p>
          </div>
          <Switch
            checked={values[row.field]}
            disabled={!canManage}
            onCheckedChange={(next) => toggle(row.key, row.field, next)}
            aria-label={row.label}
          />
        </div>
      ))}
    </div>
  );
}
