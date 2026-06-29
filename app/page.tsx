import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { homePathForRole } from "@/lib/constants/roles";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  redirect(homePathForRole(user.role));
}
