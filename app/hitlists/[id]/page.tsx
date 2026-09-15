import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { homePathForRole } from "@/lib/constants/roles";

// Neutral deep link used by push notifications and the desktop bridge
// (data.url = /hitlists/{id}) — sends each person to their own shell.
export default async function HitlistDeepLink({ params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) redirect(`/login?redirect=${encodeURIComponent(`/hitlists/${params.id}`)}`);
  redirect(`${homePathForRole(user.role)}/hitlists/${params.id}`);
}
