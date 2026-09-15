import { ListChecks } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { HITLIST_CREATOR_ROLES } from "@/lib/constants/hitlists";
import { listHitlists, listHitlistEventOptions } from "@/lib/queries/hitlists";
import { listStaffProfiles } from "@/lib/queries/events";
import { HitlistCard } from "@/components/hitlists/hitlist-card";
import { CreateHitlistDialog } from "@/components/hitlists/create-hitlist-dialog";

export const metadata = { title: "Hitlist" };

export default async function EmployeeHitlistsPage() {
  const user = await getSessionUser();
  const canCreate = !!user?.roles.some((r) =>
    (HITLIST_CREATOR_ROLES as readonly string[]).includes(r),
  );
  const [hitlists, events, staff] = await Promise.all([
    listHitlists(),
    canCreate ? listHitlistEventOptions() : Promise.resolve([]),
    canCreate ? listStaffProfiles() : Promise.resolve([]),
  ]);
  const open = hitlists.filter((h) => h.status === "open");
  const closed = hitlists.filter((h) => h.status === "closed");

  return (
    <div className="space-y-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Hitlist</h1>
          <p className="text-sm text-muted-foreground">
            Jobs to get done on site. Tick them off as you go.
          </p>
        </div>
        {canCreate && (
          <CreateHitlistDialog events={events} staff={staff} surface="employee" size="sm" />
        )}
      </div>

      {open.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-8 text-center">
          <ListChecks className="h-6 w-6 text-muted-foreground" />
          <p className="mt-2 max-w-xs text-sm text-muted-foreground">
            No open hitlists for your jobs. Your supervisor sets one up for each event.
          </p>
        </div>
      ) : (
        <section className="space-y-2">
          {open.map((h) => (
            <HitlistCard key={h.id} hitlist={h} surface="employee" />
          ))}
        </section>
      )}

      {closed.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Closed ({closed.length})
          </h2>
          {closed.map((h) => (
            <HitlistCard key={h.id} hitlist={h} surface="employee" />
          ))}
        </section>
      )}
    </div>
  );
}
