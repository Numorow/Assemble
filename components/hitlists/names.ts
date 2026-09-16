import type { PersonName } from "@/lib/queries/hitlists-shared";
import { awstDayKey, formatAwstDate, formatAwstTime } from "@/lib/time/awst";

export function personName(p: PersonName | null | undefined, fallback = "Someone"): string {
  return p?.preferred_name?.trim() || p?.full_name?.trim() || fallback;
}

export function personInitials(p: PersonName | null | undefined): string {
  const base = p?.full_name?.trim() || p?.preferred_name?.trim() || "?";
  const parts = base.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** "10:42am" today, otherwise "Tue 15 Sep 10:42am". */
export function formatWhen(iso: string, nowIso = new Date().toISOString()): string {
  const time = formatAwstTime(iso);
  return awstDayKey(iso) === awstDayKey(nowIso) ? time : `${formatAwstDate(iso)} ${time}`;
}

export function hitlistHref(surface: "employee" | "admin", id?: string): string {
  const base = surface === "admin" ? "/admin/hitlists" : "/app/hitlists";
  return id ? `${base}/${id}` : base;
}
