import { CalendarDays, Clock, MessageSquare } from "lucide-react";
import { getSessionUser, displayName } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Home" };

export default async function EmployeeHomePage() {
  const user = await getSessionUser();
  const name = user ? displayName(user) : "there";

  return (
    <div className="space-y-4 py-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Hi, {name}</h1>
        <p className="text-sm text-muted-foreground">Here&apos;s your day.</p>
      </div>

      {/* Today's shift */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Today&apos;s shift</p>
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="mt-3 rounded-lg bg-muted/50 p-4 text-center text-sm text-muted-foreground">
            No shift scheduled today.
          </div>
          <Button className="mt-3 w-full" size="lg" disabled>
            <Clock className="mr-2 h-4 w-4" />
            Clock in
          </Button>
        </CardContent>
      </Card>

      {/* Upcoming */}
      <Card>
        <CardContent className="p-4">
          <p className="text-sm font-semibold">Upcoming shifts</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Your published shifts will appear here once you&apos;re rostered.
          </p>
        </CardContent>
      </Card>

      {/* Messages */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Messages</p>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            You&apos;re a member of the Kyron Team Chat. Event chats appear when
            you&apos;re assigned to a job.
          </p>
        </CardContent>
      </Card>

      {!user?.employeeId && (
        <p className="px-1 text-xs text-muted-foreground">
          Note: your crew profile isn&apos;t linked yet — an admin will complete
          your onboarding.
        </p>
      )}
    </div>
  );
}
