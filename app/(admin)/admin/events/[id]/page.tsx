import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  getEvent,
  getEventCrew,
  listStaffProfiles,
} from "@/lib/queries/events";
import { listClassifications } from "@/lib/queries/employees";
import {
  listEventRosterShifts,
  listScheduleEmployees,
} from "@/lib/queries/schedule";
import { listMessages } from "@/lib/queries/chat";
import { getSessionUser } from "@/lib/auth";
import { EVENT_MANAGER_ROLES } from "@/lib/constants/events";
import { UNLOCK_ROLES } from "@/lib/constants/shifts";
import { formatDate, formatDateTime } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EventStatusBadge } from "@/components/admin/events/event-status-badge";
import { EventStatusSelect } from "@/components/admin/events/event-status-select";
import { EditEventForm } from "@/components/admin/events/edit-event-form";
import { JoinChatButton } from "@/components/admin/events/join-chat-button";
import { ChatRoom } from "@/components/chat/chat-room";
import { EventRoster } from "@/components/admin/schedule/event-roster";
import { getEventLabour } from "@/lib/queries/timesheets";
import { EventLabourSummary } from "@/components/admin/events/event-labour";
import { EventHitlists } from "@/components/hitlists/event-hitlists";
import { listEventHitlists } from "@/lib/queries/hitlists";
import { HITLIST_CREATOR_ROLES } from "@/lib/constants/hitlists";
import { scheduledMinutes } from "@/lib/time/duration";

export const metadata = { title: "Event" };

export default async function EventDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const event = await getEvent(params.id);
  if (!event) notFound();

  const [staff, user, crew, messages, rosterShifts, scheduleEmployees, classifications, labour, hitlists] =
    await Promise.all([
      listStaffProfiles(),
      getSessionUser(),
      event.chatRoomId ? getEventCrew(event.chatRoomId) : Promise.resolve([]),
      event.chatRoomId ? listMessages(event.chatRoomId) : Promise.resolve([]),
      listEventRosterShifts(event.id),
      listScheduleEmployees(),
      listClassifications(),
      getEventLabour(event.id),
      listEventHitlists(event.id),
    ]);

  const scheduledTotal = rosterShifts.reduce(
    (s, sh) => s + scheduledMinutes(sh.start_at, sh.end_at, sh.break_minutes),
    0,
  );

  const canManage = !!user?.roles.some((r) =>
    (EVENT_MANAGER_ROLES as readonly string[]).includes(r),
  );
  const canUnlock = !!user?.roles.some((r) =>
    (UNLOCK_ROLES as readonly string[]).includes(r),
  );
  const isAdmin = !!user?.roles.some(
    (r) => r === "super_admin" || r === "admin",
  );
  const isMember = !!user && crew.some((c) => c.user_id === user.id);
  const canCreateHitlist = !!user?.roles.some((r) =>
    (HITLIST_CREATOR_ROLES as readonly string[]).includes(r),
  );
  const sub = [event.client_name, event.venue_name].filter(Boolean).join(" · ");

  return (
    <div className="space-y-6">
      <Link
        href="/admin/events"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Events
      </Link>

      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{event.name}</h1>
            {sub && <p className="text-sm text-muted-foreground">{sub}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {(event.start_date || event.end_date) && (
                <span>
                  {formatDate(event.start_date)}
                  {event.end_date ? ` – ${formatDate(event.end_date)}` : ""}
                </span>
              )}
              {event.job_number && <Badge variant="secondary">#{event.job_number}</Badge>}
            </div>
          </div>
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <span className="text-xs text-muted-foreground">Status</span>
            {canManage ? (
              <EventStatusSelect eventId={event.id} status={event.status} />
            ) : (
              <EventStatusBadge status={event.status} />
            )}
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="roster">Roster ({rosterShifts.length})</TabsTrigger>
          <TabsTrigger value="crew">Crew ({crew.length})</TabsTrigger>
          <TabsTrigger value="labour">Labour</TabsTrigger>
          <TabsTrigger value="hitlist">Hitlist ({hitlists.length})</TabsTrigger>
          <TabsTrigger value="chat">Site chat</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardContent className="p-5">
                <EditEventForm event={event} staff={staff} canManage={canManage} />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="space-y-3 p-5 text-sm">
                <h2 className="font-semibold">Schedule</h2>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Bump-in</span>
                  <span className="text-right font-medium">
                    {formatDateTime(event.bump_in_at)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Bump-out</span>
                  <span className="text-right font-medium">
                    {formatDateTime(event.bump_out_at)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Project manager</span>
                  <span className="text-right font-medium">
                    {event.project_manager?.full_name ?? "—"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Site lead</span>
                  <span className="text-right font-medium">
                    {event.site_lead?.full_name ?? "—"}
                  </span>
                </div>
                {event.address && (
                  <div className="pt-1 text-muted-foreground">{event.address}</div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="roster" className="mt-4">
          <EventRoster
            eventId={event.id}
            eventName={event.name}
            shifts={rosterShifts}
            employees={scheduleEmployees}
            classifications={classifications}
            canManage={canManage}
            canUnlock={canUnlock}
          />
        </TabsContent>

        <TabsContent value="crew" className="mt-4">
          <Card>
            <CardContent className="p-5">
              {crew.length ? (
                <ul className="divide-y">
                  {crew.map((c) => {
                    const name = c.profile?.full_name ?? "Member";
                    const initials = name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase())
                      .join("");
                    return (
                      <li
                        key={c.user_id}
                        className="flex items-center gap-3 py-2.5"
                      >
                        <Avatar className="h-8 w-8">
                          {c.profile?.avatar_url && (
                            <AvatarImage src={c.profile.avatar_url} alt={name} />
                          )}
                          <AvatarFallback className="text-xs">
                            {initials || "M"}
                          </AvatarFallback>
                        </Avatar>
                        <span className="flex-1 text-sm font-medium">{name}</span>
                        <Badge variant="outline" className="capitalize">
                          {c.member_role}
                        </Badge>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No crew yet. Crew are added automatically when assigned to shifts
                  on this event.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="labour" className="mt-4">
          <EventLabourSummary scheduledMinutes={scheduledTotal} labour={labour} />
        </TabsContent>

        <TabsContent value="hitlist" className="mt-4">
          <EventHitlists
            hitlists={hitlists}
            event={{ id: event.id, name: event.name, site_lead_id: event.site_lead_id }}
            staff={staff}
            canCreate={canCreateHitlist}
          />
        </TabsContent>

        <TabsContent value="chat" className="mt-4">
          {!event.chatRoomId ? (
            <Card>
              <CardContent className="p-6 text-sm text-muted-foreground">
                This event has no site chat.
              </CardContent>
            </Card>
          ) : isMember ? (
            <div className="h-[60vh] overflow-hidden rounded-lg border bg-card">
              <ChatRoom
                roomId={event.chatRoomId}
                initialMessages={messages}
                canPost={!event.chatRoomArchived}
              />
            </div>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-start gap-3 p-6">
                <p className="text-sm text-muted-foreground">
                  You&apos;re not a member of this site chat yet.
                  {!isAdmin && " Ask an admin to add you."}
                </p>
                {isAdmin && <JoinChatButton roomId={event.chatRoomId} />}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
