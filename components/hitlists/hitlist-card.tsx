import Link from "next/link";
import { CalendarRange, ChevronRight, UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { HitlistSummary } from "@/lib/queries/hitlists-shared";
import { formatDate } from "@/lib/format";
import { HitlistProgress } from "./hitlist-progress";
import { hitlistHref, personName } from "./names";

export function HitlistCard({
  hitlist,
  surface,
}: {
  hitlist: HitlistSummary;
  surface: "employee" | "admin";
}) {
  const done = hitlist.total_count - hitlist.open_count;
  const closed = hitlist.status === "closed";
  return (
    <Link
      href={hitlistHref(surface, hitlist.id)}
      className="block overflow-hidden rounded-xl border bg-card transition-colors hover:bg-muted/50"
    >
      <div className="flex items-center gap-3 p-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold">{hitlist.name}</span>
            {closed && <Badge variant="secondary">Closed</Badge>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {hitlist.event ? (
              <span className="inline-flex items-center gap-1">
                <CalendarRange className="h-3.5 w-3.5" />
                {hitlist.event.name}
                {hitlist.event.start_date && ` · ${formatDate(hitlist.event.start_date)}`}
              </span>
            ) : (
              <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-foreground">
                General
              </span>
            )}
            {hitlist.supervisor && (
              <span className="inline-flex items-center gap-1">
                <UserRound className="h-3.5 w-3.5" />
                {personName(hitlist.supervisor)}
              </span>
            )}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <HitlistProgress done={done} total={hitlist.total_count} className="flex-1" />
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {hitlist.total_count === 0
                ? "No tasks"
                : hitlist.open_count === 0
                  ? "All done"
                  : `${done} of ${hitlist.total_count} done`}
            </span>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </div>
    </Link>
  );
}
