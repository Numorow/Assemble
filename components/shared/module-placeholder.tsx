import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function ModulePlaceholder({
  icon: Icon,
  title,
  description,
  phase,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  phase?: string;
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-8 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-xl bg-background shadow-sm">
        <Icon className="h-6 w-6 text-muted-foreground" />
      </div>
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      {phase && (
        <Badge variant="secondary" className="mt-4">
          {phase}
        </Badge>
      )}
    </div>
  );
}
