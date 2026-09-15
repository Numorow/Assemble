import { ListChecks } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { HITLIST_CREATOR_ROLES } from "@/lib/constants/hitlists";
import { listHitlists, listHitlistEventOptions } from "@/lib/queries/hitlists";
import { listStaffProfiles } from "@/lib/queries/events";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HitlistCard } from "@/components/hitlists/hitlist-card";
import { CreateHitlistDialog } from "@/components/hitlists/create-hitlist-dialog";

export const metadata = { title: "Hitlists" };

export default async function AdminHitlistsPage() {
  const [hitlists, events, staff, user] = await Promise.all([
    listHitlists(),
    listHitlistEventOptions(),
    listStaffProfiles(),
    getSessionUser(),
  ]);
  const canCreate = !!user?.roles.some((r) =>
    (HITLIST_CREATOR_ROLES as readonly string[]).includes(r),
  );
  const open = hitlists.filter((h) => h.status === "open");
  const closed = hitlists.filter((h) => h.status === "closed");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Hitlists</h1>
          <p className="text-sm text-muted-foreground">
            Site task lists. Crew tick jobs off in the app; you and the supervisor are told each time.
          </p>
        </div>
        {canCreate && <CreateHitlistDialog events={events} staff={staff} surface="admin" />}
      </div>

      <Tabs defaultValue="open">
        <TabsList>
          <TabsTrigger value="open">Open ({open.length})</TabsTrigger>
          <TabsTrigger value="closed">Closed ({closed.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="open" className="mt-4">
          {open.length === 0 ? (
            <Empty text="No open hitlists. Create one for an event and the crew on it will see it straight away." />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {open.map((h) => (
                <HitlistCard key={h.id} hitlist={h} surface="admin" />
              ))}
            </div>
          )}
        </TabsContent>
        <TabsContent value="closed" className="mt-4">
          {closed.length === 0 ? (
            <Empty text="No closed hitlists yet." />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {closed.map((h) => (
                <HitlistCard key={h.id} hitlist={h} surface="admin" />
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-xl border border-dashed bg-muted/30 p-8 text-center">
      <ListChecks className="h-7 w-7 text-muted-foreground" />
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">{text}</p>
    </div>
  );
}
