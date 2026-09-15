import { notFound, redirect } from "next/navigation";
import { displayName, getSessionUser } from "@/lib/auth";
import { HITLIST_MANAGER_ROLES } from "@/lib/constants/hitlists";
import {
  getHitlist,
  listHitlistAssignees,
  userCanManageHitlist,
} from "@/lib/queries/hitlists";
import { listStaffProfiles } from "@/lib/queries/events";
import { HitlistBoard } from "@/components/hitlists/hitlist-board";

export const metadata = { title: "Hitlist" };

export default async function AdminHitlistPage({ params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const hitlist = await getHitlist(params.id);
  if (!hitlist) notFound();

  const canManage = userCanManageHitlist(user, hitlist, HITLIST_MANAGER_ROLES);
  const [assignees, staff] = await Promise.all([
    listHitlistAssignees(hitlist.id),
    canManage ? listStaffProfiles() : Promise.resolve([]),
  ]);

  return (
    <div className="mx-auto max-w-2xl">
      <HitlistBoard
        initial={hitlist}
        assignees={assignees}
        staff={staff}
        me={{
          userId: user.id,
          name: displayName(user),
          employeeId: user.employeeId,
          canManage,
          isAdmin: user.roles.some((r) => r === "super_admin" || r === "admin"),
        }}
        surface="admin"
      />
    </div>
  );
}
