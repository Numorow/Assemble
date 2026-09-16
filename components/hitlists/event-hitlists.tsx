import { ListChecks } from "lucide-react";
import type { HitlistSummary } from "@/lib/queries/hitlists-shared";
import { HitlistCard } from "./hitlist-card";
import { CreateHitlistDialog, type EventOption } from "./create-hitlist-dialog";
import type { StaffOption } from "./hitlist-settings-sheet";

/** The Hitlist tab on an admin event page. */
export function EventHitlists({
  hitlists,
  event,
  staff,
  canCreate,
}: {
  hitlists: HitlistSummary[];
  event: EventOption;
  staff: StaffOption[];
  canCreate: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Site task lists for this event. Crew on the roster see them in the app.
        </p>
        {canCreate && (
          <CreateHitlistDialog
            events={[event]}
            staff={staff}
            presetEventId={event.id}
            surface="admin"
            size="sm"
          />
        )}
      </div>
      {hitlists.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-8 text-center">
          <ListChecks className="h-6 w-6 text-muted-foreground" />
          <p className="mt-2 max-w-xs text-sm text-muted-foreground">
            No hitlists for this event yet.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {hitlists.map((h) => (
            <HitlistCard key={h.id} hitlist={h} surface="admin" />
          ))}
        </div>
      )}
    </div>
  );
}
