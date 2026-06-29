import { listEvents, listStaffProfiles } from "@/lib/queries/events";
import { getSessionUser } from "@/lib/auth";
import { EVENT_MANAGER_ROLES } from "@/lib/constants/events";
import { EventsTable } from "@/components/admin/events/events-table";
import { CreateEventDialog } from "@/components/admin/events/create-event-dialog";

export const metadata = { title: "Events" };

export default async function EventsPage() {
  const [events, staff, user] = await Promise.all([
    listEvents(),
    listStaffProfiles(),
    getSessionUser(),
  ]);
  const canManage = !!user?.roles.some((r) =>
    (EVENT_MANAGER_ROLES as readonly string[]).includes(r),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Events</h1>
          <p className="text-sm text-muted-foreground">
            Job sites, rosters and site chat.
          </p>
        </div>
        {canManage && <CreateEventDialog staff={staff} />}
      </div>

      <EventsTable events={events} />
    </div>
  );
}
